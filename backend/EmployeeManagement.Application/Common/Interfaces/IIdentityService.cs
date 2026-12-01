using EmployeeManagement.Domain.Common;

namespace EmployeeManagement.Application.Common.Interfaces;

public sealed record UserAccount(Guid UserId, string Email, string Role, bool IsActive);

/// <summary>Account management backed by ASP.NET Core Identity (implemented in Infrastructure).</summary>
public interface IIdentityService
{
    Task<Result<Guid>> CreateAccountAsync(Guid employeeId, string email, string password, string role, CancellationToken ct);
    Task<Result> UpdateAccountAsync(Guid employeeId, string email, string role, CancellationToken ct);
    Task<Result> SetActiveAsync(Guid employeeId, bool isActive, CancellationToken ct);
    Task<Result> ResetPasswordAsync(Guid employeeId, string newPassword, CancellationToken ct);
    Task DeleteAccountAsync(Guid employeeId, CancellationToken ct);
    Task<IReadOnlyDictionary<Guid, UserAccount>> GetAccountsAsync(IReadOnlyCollection<Guid> employeeIds, CancellationToken ct);
}
