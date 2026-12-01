using EmployeeManagement.Domain.Common;

namespace EmployeeManagement.Domain.Auditing;

public class AuditLog : Entity
{
    private AuditLog() { } // EF Core

    public Guid? UserId { get; private set; }
    public string Action { get; private set; } = null!;
    public string EntityName { get; private set; } = null!;
    public string? EntityId { get; private set; }
    public string? OldValues { get; private set; }
    public string? NewValues { get; private set; }
    public string? IpAddress { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }

    public static AuditLog Create(Guid? userId, string action, string entityName, string? entityId,
        string? oldValues, string? newValues, string? ipAddress, DateTime nowUtc) => new()
    {
        UserId = userId, Action = action, EntityName = entityName, EntityId = entityId,
        OldValues = oldValues, NewValues = newValues, IpAddress = ipAddress, CreatedAtUtc = nowUtc
    };
}
