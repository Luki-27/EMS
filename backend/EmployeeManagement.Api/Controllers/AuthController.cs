using EmployeeManagement.Api.Infrastructure;
using EmployeeManagement.Application.Auth;
using EmployeeManagement.Application.Common.Interfaces;
using EmployeeManagement.Application.Common.Models;
using EmployeeManagement.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace EmployeeManagement.Api.Controllers;

public sealed record AuthResponse(string AccessToken, DateTime ExpiresAtUtc, AuthenticatedUser User, string BusinessTimeZone);

[Route("api/auth")]
public sealed class AuthController(IAuthService auth, ICurrentUser currentUser, BusinessClock clock) : ApiControllerBase
{
    private const string RefreshCookie = "refresh_token";

    [HttpPost("login"), AllowAnonymous, EnableRateLimiting(Policies.LoginRateLimit)]
    public async Task<IActionResult> Login(LoginRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrEmpty(request.Password))
            return Problem(Error.Validation("Email and password are required."));
        return Respond(await auth.LoginAsync(request, ct));
    }

    [HttpPost("refresh-token"), AllowAnonymous, EnableRateLimiting(Policies.LoginRateLimit)]
    public async Task<IActionResult> Refresh(CancellationToken ct)
    {
        var token = Request.Cookies[RefreshCookie];
        if (string.IsNullOrEmpty(token)) return Problem(Error.Unauthorized("No refresh token."));
        var result = await auth.RefreshAsync(token, ct);
        if (result.IsFailure) ClearCookie();
        return Respond(result);
    }

    [HttpPost("logout"), AllowAnonymous]
    public async Task<IActionResult> Logout(CancellationToken ct)
    {
        await auth.LogoutAsync(Request.Cookies[RefreshCookie], ct);
        ClearCookie();
        return NoContent();
    }

    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request, CancellationToken ct)
    {
        if (currentUser.UserId is not { } userId) return Problem(Error.Unauthorized("Not authenticated."));
        var result = await auth.ChangePasswordAsync(userId, request, ct);
        if (result.IsSuccess) ClearCookie();
        return ToResult(result);
    }

    private IActionResult Respond(Result<AuthTokens> result)
    {
        if (result.IsFailure) return Problem(result.Error);

        var t = result.Value;
        Response.Cookies.Append(RefreshCookie, t.RefreshToken, new CookieOptions
        {
            HttpOnly = true, Secure = Request.IsHttps, SameSite = SameSiteMode.Strict,
            Expires = t.RefreshTokenExpiresAtUtc, Path = "/api/auth"
        });
        return Ok(new AuthResponse(t.AccessToken, t.AccessTokenExpiresAtUtc, t.User, clock.Zone.Id));
    }

    private void ClearCookie() => Response.Cookies.Delete(RefreshCookie, new CookieOptions { Path = "/api/auth" });
}
