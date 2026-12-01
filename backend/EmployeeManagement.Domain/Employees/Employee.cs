using EmployeeManagement.Domain.Common;

namespace EmployeeManagement.Domain.Employees;

public class Employee : Entity
{
    private Employee() { } // EF Core

    public string EmployeeNumber { get; private set; } = null!;
    public string FirstName { get; private set; } = null!;
    public string LastName { get; private set; } = null!;
    public string PhoneNumber { get; private set; } = null!;
    public string NationalId { get; private set; } = null!;
    public DateOnly DateOfBirth { get; private set; }
    public string? SignaturePath { get; private set; }
    public bool IsActive { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public Guid? CreatedByUserId { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }
    public Guid? UpdatedByUserId { get; private set; }
    public byte[] RowVersion { get; private set; } = [];

    public string FullName => $"{FirstName} {LastName}";

    public static Employee Create(string employeeNumber, string firstName, string lastName, string phoneNumber,
        string nationalId, DateOnly dateOfBirth, Guid? createdByUserId, DateTime nowUtc) => new()
    {
        EmployeeNumber = employeeNumber,
        FirstName = firstName,
        LastName = lastName,
        PhoneNumber = phoneNumber,
        NationalId = nationalId,
        DateOfBirth = dateOfBirth,
        IsActive = true,
        CreatedAtUtc = nowUtc,
        CreatedByUserId = createdByUserId
    };

    public void UpdateDetails(string firstName, string lastName, string phoneNumber, string nationalId,
        DateOnly dateOfBirth, Guid? updatedByUserId, DateTime nowUtc)
    {
        FirstName = firstName;
        LastName = lastName;
        PhoneNumber = phoneNumber;
        NationalId = nationalId;
        DateOfBirth = dateOfBirth;
        Touch(updatedByUserId, nowUtc);
    }

    public void Activate(Guid? updatedByUserId, DateTime nowUtc) { IsActive = true; Touch(updatedByUserId, nowUtc); }
    public void Deactivate(Guid? updatedByUserId, DateTime nowUtc) { IsActive = false; Touch(updatedByUserId, nowUtc); }

    public void SetSignature(string? path, Guid? updatedByUserId, DateTime nowUtc) { SignaturePath = path; Touch(updatedByUserId, nowUtc); }

    /// <summary>Age is derived, never stored, so it cannot go stale.</summary>
    public int AgeOn(DateOnly today)
    {
        var age = today.Year - DateOfBirth.Year;
        if (DateOfBirth > today.AddYears(-age)) age--;
        return age;
    }

    private void Touch(Guid? userId, DateTime nowUtc) { UpdatedAtUtc = nowUtc; UpdatedByUserId = userId; }
}
