using EmployeeManagement.Application.Common.Interfaces;
using EmployeeManagement.Application.Common.Models;
using Microsoft.EntityFrameworkCore;

namespace EmployeeManagement.Application.Audit;

public sealed record AuditLogDto(Guid Id, Guid? UserId, string Action, string EntityName, string? EntityId,
    string? OldValues, string? NewValues, string? IpAddress, DateTime CreatedAtUtc);

public sealed record AuditLogQuery(string? EntityName = null, string? Action = null, int Page = 1, int PageSize = 20);

public interface IAuditLogService
{
    Task<PagedResult<AuditLogDto>> ListAsync(AuditLogQuery query, CancellationToken ct);
}

internal sealed class AuditLogService(IAppDbContext db) : IAuditLogService
{
    public async Task<PagedResult<AuditLogDto>> ListAsync(AuditLogQuery query, CancellationToken ct)
    {
        var page = Math.Max(1, query.Page);
        var size = Math.Clamp(query.PageSize, 1, 100);

        var logs = db.AuditLogs.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(query.EntityName)) logs = logs.Where(l => l.EntityName == query.EntityName);
        if (!string.IsNullOrWhiteSpace(query.Action)) logs = logs.Where(l => l.Action == query.Action);

        var total = await logs.CountAsync(ct);
        var items = await logs.OrderByDescending(l => l.CreatedAtUtc).ThenBy(l => l.Id)
            .Skip((page - 1) * size).Take(size)
            .Select(l => new AuditLogDto(l.Id, l.UserId, l.Action, l.EntityName, l.EntityId, l.OldValues, l.NewValues, l.IpAddress, l.CreatedAtUtc))
            .ToListAsync(ct);
        return new PagedResult<AuditLogDto>(items, page, size, total);
    }
}
