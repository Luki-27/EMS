using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using EmployeeManagement.Application.Auth;
using EmployeeManagement.Application.Common.Interfaces;
using EmployeeManagement.Domain.Common;
using EmployeeManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace EmployeeManagement.Infrastructure.Identity;

internal sealed class AuthService(
    UserManager<ApplicationUser> users,
    AppDbContext db,
    IOptions<JwtOptions> jwtOptions,
    TimeProvider time,
    ILogger<AuthService> logger) : IAuthService
{
    public const string EmployeeIdClaim = "employee_id";
    private readonly JwtOptions _jwt = jwtOptions.Value;
    private static readonly Error InvalidCredentials = Error.Unauthorized("Invalid email or password.");

    public async Task<Result<AuthTokens>> LoginAsync(LoginRequest request, CancellationToken ct)
    {
        var user = await users.FindByEmailAsync(request.Email.Trim());
        if (user is null)
            return InvalidCredentials;

        if (await users.IsLockedOutAsync(user))
            return Error.Forbidden("Account temporarily locked after repeated failed attempts. Try again later.");

        if (!await users.CheckPasswordAsync(user, request.Password))
        {
            await users.AccessFailedAsync(user); // counts toward lockout
            return InvalidCredentials;
        }

        if (!user.IsActive)
            return Error.Forbidden("Your account is inactive. Please contact the administrator.");

        await users.ResetAccessFailedCountAsync(user);
        user.LastLoginAtUtc = time.GetUtcNow().UtcDateTime;
        await users.UpdateAsync(user);
        logger.LogInformation("User {UserId} logged in", user.Id);
        return await IssueAsync(user, ct);
    }

    public async Task<Result<AuthTokens>> RefreshAsync(string refreshToken, CancellationToken ct)
    {
        var hash = Hash(refreshToken);
        var stored = await db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash, ct);
        var now = time.GetUtcNow().UtcDateTime;
        if (stored is null) return Error.Unauthorized("Invalid refresh token.");

        if (stored.RevokedAtUtc is not null)
        {
            // A rotated token was presented again: assume theft and kill every session of this user.
            logger.LogWarning("Refresh token reuse detected for user {UserId}", stored.UserId);
            await RevokeAllAsync(stored.UserId, now, ct);
            return Error.Unauthorized("Invalid refresh token.");
        }
        if (stored.ExpiresAtUtc <= now) return Error.Unauthorized("Refresh token expired.");

        var user = await users.FindByIdAsync(stored.UserId.ToString());
        if (user is null || !user.IsActive) return Error.Unauthorized("Account is not available.");

        stored.RevokedAtUtc = now; // rotation: one use only
        return await IssueAsync(user, ct);
    }

    public async Task LogoutAsync(string? refreshToken, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(refreshToken)) return;
        var hash = Hash(refreshToken);
        var stored = await db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash && t.RevokedAtUtc == null, ct);
        if (stored is null) return;
        stored.RevokedAtUtc = time.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync(ct);
    }

    public async Task<Result> ChangePasswordAsync(Guid userId, ChangePasswordRequest request, CancellationToken ct)
    {
        var user = await users.FindByIdAsync(userId.ToString());
        if (user is null) return Result.Failure(Error.NotFound("User not found."));

        var result = await users.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
        {
            var details = new Dictionary<string, string[]> { ["NewPassword"] = result.Errors.Select(e => e.Description).ToArray() };
            return Result.Failure(Error.Validation("Password could not be changed.", details));
        }
        await RevokeAllAsync(userId, time.GetUtcNow().UtcDateTime, ct); // sign out other sessions
        return Result.Success();
    }

    private async Task<Result<AuthTokens>> IssueAsync(ApplicationUser user, CancellationToken ct)
    {
        var now = time.GetUtcNow().UtcDateTime;
        var role = (await users.GetRolesAsync(user)).FirstOrDefault() ?? "";
        var fullName = user.EmployeeId is { } employeeId
            ? await db.Employees.AsNoTracking().Where(e => e.Id == employeeId).Select(e => e.FirstName + " " + e.LastName).FirstOrDefaultAsync(ct) ?? user.Email!
            : user.Email!;

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Email, user.Email!),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            new("role", role),
            new("name", fullName)
        };
        if (user.EmployeeId is not null) claims.Add(new Claim(EmployeeIdClaim, user.EmployeeId.Value.ToString()));

        var expires = now.AddMinutes(_jwt.AccessTokenMinutes);
        var token = new JwtSecurityToken(_jwt.Issuer, _jwt.Audience, claims, notBefore: null, expires,
            new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwt.Key)), SecurityAlgorithms.HmacSha256));

        var raw = Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));
        var refreshExpires = now.AddDays(_jwt.RefreshTokenDays);
        db.RefreshTokens.Add(new RefreshToken { UserId = user.Id, TokenHash = Hash(raw), CreatedAtUtc = now, ExpiresAtUtc = refreshExpires });
        await db.SaveChangesAsync(ct);

        return Result.Success(new AuthTokens(new JwtSecurityTokenHandler().WriteToken(token), expires, raw, refreshExpires,
            new AuthenticatedUser(user.Id, user.EmployeeId, user.Email!, fullName, role)));
    }

    private async Task RevokeAllAsync(Guid userId, DateTime now, CancellationToken ct) =>
        await db.RefreshTokens.Where(t => t.UserId == userId && t.RevokedAtUtc == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAtUtc, now), ct);

    private static string Hash(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
