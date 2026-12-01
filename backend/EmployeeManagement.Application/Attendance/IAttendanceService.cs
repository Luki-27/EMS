using EmployeeManagement.Application.Common.Models;
using EmployeeManagement.Domain.Common;

namespace EmployeeManagement.Application.Attendance;

public interface IAttendanceService
{
    Task<Result<AttendanceDto>> CheckInAsync(Guid employeeId, CancellationToken ct);
    Task<Result<AttendanceDto>> CheckOutAsync(Guid employeeId, CancellationToken ct);
    Task<TodayAttendanceDto> TodayAsync(Guid employeeId, CancellationToken ct);
    Task<PagedResult<AttendanceDto>> HistoryAsync(AttendanceQuery query, CancellationToken ct);
    Task<MyWeekDto> MyWeekAsync(Guid employeeId, DateOnly? weekOf, CancellationToken ct);
    Task<WeeklySummaryDto> WeeklySummaryAsync(DateOnly? weekOf, Guid? employeeId, CancellationToken ct);
    Task<DashboardDto> DashboardAsync(CancellationToken ct);
    Task<string> ExportCsvAsync(AttendanceQuery query, CancellationToken ct);
}
