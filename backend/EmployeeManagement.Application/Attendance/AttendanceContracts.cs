namespace EmployeeManagement.Application.Attendance;

public static class AttendanceFilter
{
    public const string MissingCheckOut = "MissingCheckOut";
}

public sealed record AttendanceDto(Guid Id, Guid EmployeeId, string EmployeeName, DateOnly AttendanceDate,
    DateTime CheckInAtUtc, DateTime? CheckOutAtUtc, int? WorkedMinutes, string Status, bool IsMissingCheckOut);

/// <param name="Status">Present, Late or MissingCheckOut.</param>
public sealed record AttendanceQuery(DateOnly? From = null, DateOnly? To = null, Guid? EmployeeId = null,
    string? Status = null, int Page = 1, int PageSize = 20);

public sealed record TodayAttendanceDto(AttendanceDto? Record, DateOnly BusinessDate, string ServerTime,
    string WindowStart, string WindowEnd, string TimeZone);

public sealed record WeeklyRow(Guid EmployeeId, string EmployeeName, int DaysAttended, int LateDays,
    int MissingCheckOuts, int TotalMinutes);

public sealed record WeeklySummaryDto(DateOnly WeekStart, DateOnly WeekEnd, IReadOnlyList<WeeklyRow> Rows);

public sealed record MyWeekDto(DateOnly WeekStart, DateOnly WeekEnd, int TotalMinutes, IReadOnlyList<AttendanceDto> Days);

public sealed record DashboardDto(int ActiveEmployees, int CheckedInToday, int NotCheckedIn, int LateToday,
    int RecordsThisWeek, double AverageWeeklyHours);
