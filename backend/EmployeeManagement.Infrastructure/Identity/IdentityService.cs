using EmployeeManagement.Application.Common.Interfaces;
using EmployeeManagement.Domain.Common;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace EmployeeManagement.Infrastructure.Identity;

internal sealed class IdentityService(UserManager<ApplicationUser> users, TimeProvider time) : IIdentityService
{
    public async Task<Result<Guid>> CreateAccountAsync(Guid employeeId, string email, string password, string role, CancellationToken ct)
    {
        var user = new ApplicationUser
        {
            Id = Guid.CreateVersion7(), UserName = email, Email = email, EmployeeId = employeeId,
            IsActive = true, CreatedAtUtc = time.GetUtcNow().UtcDateTime, EmailConfirmed = true, LockoutEnabled = true
        };
        var created = await users.CreateAsync(user, password);
        if (!created.Succeeded) return Fail<Guid>(created);

        var added = await users.AddToRoleAsync(user, role);
        if (!added.Succeeded)
        {
            await users.DeleteAsync(user);
            return Fail<Guid>(added);
        }
        return Result.Success(user.Id);
    }

    public async Task<Result> UpdateAccountAsync(Guid employeeId, string email, string role, CancellationToken ct)
    {
        var user = await Find(employeeId, ct);
        if (user is null) return Result.Success(); // legacy employee without login: nothing to update

        if (!string.Equals(user.Email, email, StringComparison.OrdinalIgnoreCase))
        {
            var name = await users.SetUserNameAsync(user, email);
            if (!name.Succeeded) return Fail(name);
            var mail = await users.SetEmailAsync(user, email);
            if (!mail.Succeeded) return Fail(mail);
        }

        if (!await users.IsInRoleAsync(user, role))
        {
            await users.RemoveFromRolesAsync(user, await users.GetRolesAsync(user));
            var added = await users.AddToRoleAsync(user, role);
            if (!added.Succeeded) return Fail(added);
        }
        return Result.Success();
    }

    public async Task<Result> SetActiveAsync(Guid employeeId, bool isActive, CancellationToken ct)
    {
        var user = await Find(employeeId, ct);
        if (user is null) return Result.Success();
        user.IsActive = isActive;
        var updated = await users.UpdateAsync(user);
        if (isActive) await users.SetLockoutEndDateAsync(user, null);
        return updated.Succeeded ? Result.Success() : Fail(updated);
    }

    public async Task<Result> ResetPasswordAsync(Guid employeeId, string newPassword, CancellationToken ct)
    {
        var user = await Find(employeeId, ct);
        if (user is null) return Result.Failure(Error.NotFound("This employee has no user account."));

        var token = await users.GeneratePasswordResetTokenAsync(user);
        var result = await users.ResetPasswordAsync(user, token, newPassword);
        if (!result.Succeeded) return Fail(result);

        await users.ResetAccessFailedCountAsync(user);
        await users.SetLockoutEndDateAsync(user, null);
        return Result.Success();
    }

    public async Task DeleteAccountAsync(Guid employeeId, CancellationToken ct)
    {
        var user = await Find(employeeId, ct);
        if (user is not null) await users.DeleteAsync(user);
    }

    public async Task<IReadOnlyDictionary<Guid, UserAccount>> GetAccountsAsync(IReadOnlyCollection<Guid> employeeIds, CancellationToken ct)
    {
        var list = await users.Users.AsNoTracking().Where(u => u.EmployeeId != null && employeeIds.Contains(u.EmployeeId.Value)).ToListAsync(ct);
        var result = new Dictionary<Guid, UserAccount>();
        foreach (var u in list)
        {
            var roles = await users.GetRolesAsync(u);
            result[u.EmployeeId!.Value] = new UserAccount(u.Id, u.Email!, roles.FirstOrDefault() ?? "", u.IsActive);
        }
        return result;
    }

    private Task<ApplicationUser?> Find(Guid employeeId, CancellationToken ct) =>
        users.Users.FirstOrDefaultAsync(u => u.EmployeeId == employeeId, ct);

    private static Result Fail(IdentityResult r) => Result.Failure(ToError(r));
    private static Result<T> Fail<T>(IdentityResult r) => Result.Failure<T>(ToError(r));

    private static Error ToError(IdentityResult r)
    {
        var duplicate = r.Errors.Any(e => e.Code is "DuplicateUserName" or "DuplicateEmail");
        if (duplicate) return Error.Conflict("A user with this email already exists.");
        var details = new Dictionary<string, string[]> { ["Password"] = r.Errors.Select(e => e.Description).ToArray() };
        return Error.Validation("The account could not be saved.", details);
    }
}
