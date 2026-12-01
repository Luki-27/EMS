using System.Text.Encodings.Web;
using System.Text.Json;
using EmployeeManagement.Application.Common.Interfaces;
using EmployeeManagement.Application.Common.Models;
using EmployeeManagement.Domain.Auditing;

namespace EmployeeManagement.Application.Audit;

public interface IAuditLogger
{
    /// <summary>Stages an audit entry; it is persisted by the caller's next SaveChanges so both commit atomically.</summary>
    void Log(string action, string entityName, Guid entityId, object? oldValues = null, object? newValues = null);
}

internal sealed class AuditLogger(IAppDbContext db, ICurrentUser user, BusinessClock clock) : IAuditLogger
{
    // Keep "+" and non-Latin names readable; the values are only ever rendered as escaped text, never as raw HTML.
    private static readonly JsonSerializerOptions Json = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    public void Log(string action, string entityName, Guid entityId, object? oldValues = null, object? newValues = null) =>
        db.AuditLogs.Add(AuditLog.Create(user.UserId, action, entityName, entityId.ToString(),
            oldValues is null ? null : JsonSerializer.Serialize(oldValues, Json),
            newValues is null ? null : JsonSerializer.Serialize(newValues, Json),
            user.IpAddress, clock.UtcNow));
}
