namespace EmployeeManagement.Application.Common.Interfaces;

public interface ICurrentUser
{
    Guid? UserId { get; }
    Guid? EmployeeId { get; }
    bool IsAdmin { get; }
    string? IpAddress { get; }
}
