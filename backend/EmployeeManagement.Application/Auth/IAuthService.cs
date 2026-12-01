using EmployeeManagement.Domain.Common;

namespace EmployeeManagement.Application.Auth;

public sealed record LoginRequest(string Email, string Password);
public sealed record ChangePasswordRequest(string CurrentPassword, string NewPassword);
public sealed record AuthenticatedUser(Guid UserId, Guid? EmployeeId, string Email, string FullName, string Role);

/// <summary>The refresh token is returned raw once; only its hash is stored. The API delivers it in an HttpOnly cookie.</summary>
public sealed record AuthTokens(string AccessToken, DateTime AccessTokenExpiresAtUtc, string RefreshToken,
    DateTime RefreshTokenExpiresAtUtc, AuthenticatedUser User);

public interface IAuthService
{
    Task<Result<AuthTokens>> LoginAsync(LoginRequest request, CancellationToken ct);
    Task<Result<AuthTokens>> RefreshAsync(string refreshToken, CancellationToken ct);
    Task LogoutAsync(string? refreshToken, CancellationToken ct);
    Task<Result> ChangePasswordAsync(Guid userId, ChangePasswordRequest request, CancellationToken ct);
}
