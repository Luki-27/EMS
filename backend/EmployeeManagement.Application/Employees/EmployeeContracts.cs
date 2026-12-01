namespace EmployeeManagement.Application.Employees;

public static class Roles
{
    public const string Admin = "Admin";
    public const string Employee = "Employee";
    public static readonly string[] All = [Admin, Employee];
}

public sealed record CreateEmployeeRequest(string FirstName, string LastName, string PhoneNumber, string NationalId,
    DateOnly DateOfBirth, string Email, string Password, string Role);

/// <param name="RowVersion">Base64 token from the last read; a mismatch means someone else edited the record.</param>
public sealed record UpdateEmployeeRequest(string FirstName, string LastName, string PhoneNumber, string NationalId,
    DateOnly DateOfBirth, string Email, string Role, string? RowVersion);

public sealed record SetStatusRequest(bool IsActive);
public sealed record ResetPasswordRequest(string NewPassword);

public sealed record EmployeeQuery(string? Search = null, bool? IsActive = null, string? SortBy = null,
    bool Descending = false, int Page = 1, int PageSize = 10);

public sealed record EmployeeListItem(Guid Id, string EmployeeNumber, string FirstName, string LastName, string PhoneNumber,
    string MaskedNationalId, int Age, bool IsActive, string? Email, string? Role, bool HasSignature);

public sealed record EmployeeDetails(Guid Id, string EmployeeNumber, string FirstName, string LastName, string PhoneNumber,
    string NationalId, DateOnly DateOfBirth, int Age, bool IsActive, string? Email, string? Role, bool HasSignature,
    DateTime CreatedAtUtc, DateTime? UpdatedAtUtc, string RowVersion);

/// <summary>Self-service view: the National ID is always masked.</summary>
public sealed record EmployeeProfile(Guid Id, string EmployeeNumber, string FullName, string PhoneNumber,
    string MaskedNationalId, int Age, string? Email, string? Role, bool HasSignature);

public sealed record SignatureFile(byte[] Content, string ContentType);
