using EmployeeManagement.Application.Audit;
using EmployeeManagement.Application.Common.Interfaces;
using EmployeeManagement.Application.Common.Models;
using EmployeeManagement.Domain.Common;
using EmployeeManagement.Domain.Employees;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace EmployeeManagement.Application.Employees;

internal sealed class EmployeeService(
    IAppDbContext db,
    IIdentityService identity,
    ISignatureStorage signatures,
    IAuditLogger audit,
    ICurrentUser currentUser,
    BusinessClock clock,
    IValidator<CreateEmployeeRequest> createValidator,
    IValidator<UpdateEmployeeRequest> updateValidator,
    IValidator<ResetPasswordRequest> resetValidator,
    ILogger<EmployeeService> logger) : IEmployeeService
{
    private const string NationalIdTaken = "An employee with this National ID already exists.";
    private static readonly Error NotFound = Error.NotFound("Employee not found.");

    public async Task<PagedResult<EmployeeListItem>> ListAsync(EmployeeQuery query, CancellationToken ct)
    {
        var page = Math.Max(1, query.Page);
        var size = Math.Clamp(query.PageSize, 1, 100);

        var employees = db.Employees.AsNoTracking().AsQueryable();
        if (query.IsActive is { } active)
            employees = employees.Where(e => e.IsActive == active);
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            employees = employees.Where(e => e.FirstName.Contains(term) || e.LastName.Contains(term) ||
                e.EmployeeNumber.Contains(term) || e.PhoneNumber.Contains(term) || e.NationalId.Contains(term));
        }

        employees = Sort(employees, query.SortBy, query.Descending);
        var total = await employees.CountAsync(ct);
        var rows = await employees.Skip((page - 1) * size).Take(size).ToListAsync(ct);

        var accounts = await identity.GetAccountsAsync(rows.Select(e => e.Id).ToList(), ct);
        var today = clock.Today;
        var items = rows.Select(e =>
        {
            accounts.TryGetValue(e.Id, out var account);
            return new EmployeeListItem(e.Id, e.EmployeeNumber, e.FirstName, e.LastName, e.PhoneNumber,
                NationalIdMask.Mask(e.NationalId), e.AgeOn(today), e.IsActive, account?.Email, account?.Role, e.SignaturePath is not null);
        }).ToList();
        return new PagedResult<EmployeeListItem>(items, page, size, total);
    }

    // Always ends with Id so paging is stable when the sort column has ties.
    private static IQueryable<Employee> Sort(IQueryable<Employee> q, string? sortBy, bool desc) =>
        (sortBy?.ToLowerInvariant(), desc) switch
        {
            ("firstname", false) => q.OrderBy(e => e.FirstName).ThenBy(e => e.Id),
            ("firstname", true) => q.OrderByDescending(e => e.FirstName).ThenBy(e => e.Id),
            ("lastname", false) => q.OrderBy(e => e.LastName).ThenBy(e => e.Id),
            ("lastname", true) => q.OrderByDescending(e => e.LastName).ThenBy(e => e.Id),
            ("dateofbirth", false) or ("age", true) => q.OrderBy(e => e.DateOfBirth).ThenBy(e => e.Id),
            ("dateofbirth", true) or ("age", false) => q.OrderByDescending(e => e.DateOfBirth).ThenBy(e => e.Id),
            ("isactive", false) => q.OrderBy(e => e.IsActive).ThenBy(e => e.Id),
            ("isactive", true) => q.OrderByDescending(e => e.IsActive).ThenBy(e => e.Id),
            ("employeenumber", true) => q.OrderByDescending(e => e.EmployeeNumber).ThenBy(e => e.Id),
            _ => q.OrderBy(e => e.EmployeeNumber).ThenBy(e => e.Id)
        };

    public async Task<Result<EmployeeDetails>> GetAsync(Guid id, CancellationToken ct)
    {
        var employee = await db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == id, ct);
        return employee is null ? NotFound : await ToDetailsAsync(employee, ct);
    }

    public async Task<Result<EmployeeProfile>> GetProfileAsync(Guid employeeId, CancellationToken ct)
    {
        var employee = await db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == employeeId, ct);
        if (employee is null) return NotFound;

        var account = (await identity.GetAccountsAsync([employeeId], ct)).GetValueOrDefault(employeeId);
        return Result.Success(new EmployeeProfile(employee.Id, employee.EmployeeNumber, employee.FullName, employee.PhoneNumber,
            NationalIdMask.Mask(employee.NationalId), employee.AgeOn(clock.Today), account?.Email, account?.Role, employee.SignaturePath is not null));
    }

    public async Task<Result<EmployeeDetails>> CreateAsync(CreateEmployeeRequest request, CancellationToken ct)
    {
        if (await createValidator.CheckAsync(request, ct) is { } invalid) return invalid;

        var nationalId = request.NationalId.Trim().ToUpperInvariant();
        if (await db.Employees.AnyAsync(e => e.NationalId == nationalId, ct))
            return Error.Conflict(NationalIdTaken);

        var employee = Employee.Create(await NextEmployeeNumberAsync(ct), request.FirstName.Trim(), request.LastName.Trim(),
            PhoneNumber.Normalize(request.PhoneNumber), nationalId, request.DateOfBirth, currentUser.UserId, clock.UtcNow);
        db.Employees.Add(employee);
        audit.Log("EmployeeCreated", nameof(Employee), employee.Id, newValues: Snapshot(employee, request.Email, request.Role));

        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException) { return Error.Conflict(NationalIdTaken); }

        var account = await identity.CreateAccountAsync(employee.Id, request.Email.Trim(), request.Password, request.Role, ct);
        if (account.IsFailure)
        {
            // Compensate so we never leave an employee without the login that was requested.
            db.Employees.Remove(employee);
            await db.SaveChangesAsync(ct);
            return Result.Failure<EmployeeDetails>(account.Error);
        }

        return await ToDetailsAsync(employee, ct);
    }

    public async Task<Result<EmployeeDetails>> UpdateAsync(Guid id, UpdateEmployeeRequest request, CancellationToken ct)
    {
        if (await updateValidator.CheckAsync(request, ct) is { } invalid) return invalid;

        var employee = await db.Employees.FirstOrDefaultAsync(e => e.Id == id, ct);
        if (employee is null) return NotFound;

        var nationalId = request.NationalId.Trim().ToUpperInvariant();
        if (await db.Employees.AnyAsync(e => e.NationalId == nationalId && e.Id != id, ct))
            return Error.Conflict(NationalIdTaken);

        var before = Snapshot(employee, null, null);
        var accountResult = await identity.UpdateAccountAsync(id, request.Email.Trim(), request.Role, ct);
        if (accountResult.IsFailure) return Result.Failure<EmployeeDetails>(accountResult.Error);

        employee.UpdateDetails(request.FirstName.Trim(), request.LastName.Trim(), PhoneNumber.Normalize(request.PhoneNumber),
            nationalId, request.DateOfBirth, currentUser.UserId, clock.UtcNow);
        if (request.RowVersion is not null)
            db.Entry(employee).Property(e => e.RowVersion).OriginalValue = Convert.FromBase64String(request.RowVersion);
        audit.Log("EmployeeUpdated", nameof(Employee), id, before, Snapshot(employee, request.Email, request.Role));

        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException)
        {
            return Error.Conflict("This employee was modified by someone else. Reload and try again.");
        }
        catch (DbUpdateException) { return Error.Conflict(NationalIdTaken); }

        return await ToDetailsAsync(employee, ct);
    }

    public async Task<Result> SetStatusAsync(Guid id, bool isActive, CancellationToken ct)
    {
        var employee = await db.Employees.FirstOrDefaultAsync(e => e.Id == id, ct);
        if (employee is null) return Result.Failure(NotFound);
        if (!isActive && currentUser.EmployeeId == id)
            return Result.Failure(Error.Validation("You cannot deactivate your own account."));

        var was = employee.IsActive;
        if (isActive) employee.Activate(currentUser.UserId, clock.UtcNow);
        else employee.Deactivate(currentUser.UserId, clock.UtcNow);

        await identity.SetActiveAsync(id, isActive, ct);
        audit.Log(isActive ? "EmployeeActivated" : "EmployeeDeactivated", nameof(Employee), id, new { IsActive = was }, new { IsActive = isActive });
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result> DeleteAsync(Guid id, CancellationToken ct)
    {
        var employee = await db.Employees.FirstOrDefaultAsync(e => e.Id == id, ct);
        if (employee is null) return Result.Failure(NotFound);
        if (currentUser.EmployeeId == id)
            return Result.Failure(Error.Validation("You cannot delete your own account."));

        // Policy: attendance history is a business record, so only employees without any can be deleted; others are deactivated.
        if (await db.AttendanceRecords.AnyAsync(a => a.EmployeeId == id, ct))
            return Result.Failure(Error.Conflict("This employee has attendance history and cannot be deleted. Deactivate the employee instead."));

        audit.Log("EmployeeDeleted", nameof(Employee), id, Snapshot(employee, null, null));
        await identity.DeleteAccountAsync(id, ct); // the account references the employee, so it goes first
        db.Employees.Remove(employee);
        await db.SaveChangesAsync(ct);
        if (employee.SignaturePath is not null) signatures.Delete(employee.SignaturePath);
        return Result.Success();
    }

    public async Task<Result> ResetPasswordAsync(Guid id, ResetPasswordRequest request, CancellationToken ct)
    {
        if (await resetValidator.CheckAsync(request, ct) is { } invalid) return Result.Failure(invalid);
        if (!await db.Employees.AnyAsync(e => e.Id == id, ct)) return Result.Failure(NotFound);

        var result = await identity.ResetPasswordAsync(id, request.NewPassword, ct);
        if (result.IsFailure) return result;

        audit.Log("PasswordReset", nameof(Employee), id);
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result> UploadSignatureAsync(Guid employeeId, string fileName, byte[] content, bool isAdminUpload, CancellationToken ct)
    {
        var employee = await db.Employees.FirstOrDefaultAsync(e => e.Id == employeeId, ct);
        if (employee is null) return Result.Failure(NotFound);

        // Employees may only supply a signature when none has been provided yet.
        if (!isAdminUpload && employee.SignaturePath is not null)
            return Result.Failure(Error.Forbidden("A signature is already on file. Please contact the administrator to change it."));

        var extension = SignatureFileValidator.Validate(fileName, content);
        if (extension.IsFailure) return Result.Failure(extension.Error);

        var previous = employee.SignaturePath;
        var stored = await signatures.SaveAsync(content, extension.Value, ct);
        employee.SetSignature(stored, currentUser.UserId, clock.UtcNow);
        audit.Log(previous is null ? "SignatureAdded" : "SignatureChanged", nameof(Employee), employeeId,
            new { HasSignature = previous is not null }, new { HasSignature = true });

        try { await db.SaveChangesAsync(ct); }
        catch
        {
            signatures.Delete(stored); // don't leave an orphan file behind
            throw;
        }
        if (previous is not null) signatures.Delete(previous);
        logger.LogInformation("Signature updated for employee {EmployeeId}", employeeId);
        return Result.Success();
    }

    public async Task<Result<SignatureFile>> GetSignatureAsync(Guid employeeId, CancellationToken ct)
    {
        var path = await db.Employees.AsNoTracking().Where(e => e.Id == employeeId).Select(e => e.SignaturePath).FirstOrDefaultAsync(ct);
        if (path is null) return Error.NotFound("No signature on file.");

        var content = await signatures.ReadAsync(path, ct);
        if (content is null) return Error.NotFound("No signature on file.");
        return Result.Success(new SignatureFile(content, path.EndsWith(".png", StringComparison.OrdinalIgnoreCase) ? "image/png" : "image/jpeg"));
    }

    private async Task<string> NextEmployeeNumberAsync(CancellationToken ct)
    {
        var last = await db.Employees.Where(e => e.EmployeeNumber.StartsWith("EMP-"))
            .OrderByDescending(e => e.EmployeeNumber).Select(e => e.EmployeeNumber).FirstOrDefaultAsync(ct);
        var next = last is not null && int.TryParse(last.AsSpan(4), out var n) ? n + 1 : 1;
        return $"EMP-{next:D5}";
    }

    private async Task<Result<EmployeeDetails>> ToDetailsAsync(Employee e, CancellationToken ct)
    {
        var account = (await identity.GetAccountsAsync([e.Id], ct)).GetValueOrDefault(e.Id);
        return Result.Success(new EmployeeDetails(e.Id, e.EmployeeNumber, e.FirstName, e.LastName, e.PhoneNumber, e.NationalId, e.DateOfBirth,
            e.AgeOn(clock.Today), e.IsActive, account?.Email, account?.Role, e.SignaturePath is not null,
            e.CreatedAtUtc, e.UpdatedAtUtc, Convert.ToBase64String(e.RowVersion)));
    }

    // National IDs are masked in audit data too (spec: mask in the UI and in logs).
    private static object Snapshot(Employee e, string? email, string? role) => new
    {
        e.EmployeeNumber, e.FirstName, e.LastName, e.PhoneNumber,
        NationalId = NationalIdMask.Mask(e.NationalId), e.DateOfBirth, e.IsActive, Email = email, Role = role
    };
}
