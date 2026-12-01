using EmployeeManagement.Application.Common.Models;
using EmployeeManagement.Domain.Common;

namespace EmployeeManagement.Application.Employees;

public interface IEmployeeService
{
    Task<PagedResult<EmployeeListItem>> ListAsync(EmployeeQuery query, CancellationToken ct);
    Task<Result<EmployeeDetails>> GetAsync(Guid id, CancellationToken ct);
    Task<Result<EmployeeProfile>> GetProfileAsync(Guid employeeId, CancellationToken ct);
    Task<Result<EmployeeDetails>> CreateAsync(CreateEmployeeRequest request, CancellationToken ct);
    Task<Result<EmployeeDetails>> UpdateAsync(Guid id, UpdateEmployeeRequest request, CancellationToken ct);
    Task<Result> SetStatusAsync(Guid id, bool isActive, CancellationToken ct);
    Task<Result> DeleteAsync(Guid id, CancellationToken ct);
    Task<Result> ResetPasswordAsync(Guid id, ResetPasswordRequest request, CancellationToken ct);
    Task<Result> UploadSignatureAsync(Guid employeeId, string fileName, byte[] content, bool isAdminUpload, CancellationToken ct);
    Task<Result<SignatureFile>> GetSignatureAsync(Guid employeeId, CancellationToken ct);
}
