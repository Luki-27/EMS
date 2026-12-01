using EmployeeManagement.Api.Infrastructure;
using EmployeeManagement.Application.Attendance;
using EmployeeManagement.Application.Audit;
using EmployeeManagement.Application.Common.Interfaces;
using EmployeeManagement.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.Text;

namespace EmployeeManagement.Api.Controllers;

[Route("api/attendance")]
public sealed class AttendanceController(IAttendanceService attendance, ICurrentUser currentUser) : ApiControllerBase
{
    private static readonly Error NoEmployee = Error.Forbidden("Your account is not linked to an employee record.");

    [HttpPost("check-in"), EnableRateLimiting(Policies.CheckInRateLimit)]
    public async Task<IActionResult> CheckIn(CancellationToken ct) =>
        currentUser.EmployeeId is { } id ? ToResult(await attendance.CheckInAsync(id, ct)) : Problem(NoEmployee);

    [HttpPost("check-out"), EnableRateLimiting(Policies.CheckInRateLimit)]
    public async Task<IActionResult> CheckOut(CancellationToken ct) =>
        currentUser.EmployeeId is { } id ? ToResult(await attendance.CheckOutAsync(id, ct)) : Problem(NoEmployee);

    [HttpGet("today")]
    public async Task<IActionResult> Today(CancellationToken ct) =>
        currentUser.EmployeeId is { } id ? Ok(await attendance.TodayAsync(id, ct)) : Problem(NoEmployee);

    /// <summary>Admins see everyone (optionally filtered); employees are always scoped to themselves.</summary>
    [HttpGet("history")]
    public async Task<IActionResult> History([FromQuery] AttendanceQuery query, CancellationToken ct)
    {
        var scoped = Scope(query);
        return scoped is null ? Problem(NoEmployee) : Ok(await attendance.HistoryAsync(scoped, ct));
    }

    [HttpGet("weekly-summary")]
    public async Task<IActionResult> WeeklySummary([FromQuery] DateOnly? weekOf, [FromQuery] Guid? employeeId, CancellationToken ct)
    {
        var scoped = Scope(new AttendanceQuery(EmployeeId: employeeId));
        return scoped is null ? Problem(NoEmployee) : Ok(await attendance.WeeklySummaryAsync(weekOf, scoped.EmployeeId, ct));
    }

    [HttpGet("export"), Authorize(Roles = Policies.Admin)]
    public async Task<IActionResult> Export([FromQuery] AttendanceQuery query, CancellationToken ct)
    {
        var csv = await attendance.ExportCsvAsync(query, ct);
        return File(Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(csv)).ToArray(), "text/csv", $"attendance-{DateTime.UtcNow:yyyyMMdd}.csv");
    }

    private AttendanceQuery? Scope(AttendanceQuery query)
    {
        if (currentUser.IsAdmin) return query;
        return currentUser.EmployeeId is { } id ? query with { EmployeeId = id } : null;
    }
}

[Route("api/dashboard")]
[Authorize(Roles = Policies.Admin)]
public sealed class DashboardController(IAttendanceService attendance) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct) => Ok(await attendance.DashboardAsync(ct));
}

[Route("api/audit-logs")]
[Authorize(Roles = Policies.Admin)]
public sealed class AuditLogsController(IAuditLogService logs) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] AuditLogQuery query, CancellationToken ct) => Ok(await logs.ListAsync(query, ct));
}
