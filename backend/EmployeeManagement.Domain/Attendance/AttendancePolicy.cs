namespace EmployeeManagement.Domain.Attendance;

/// <summary>Business rules for the daily check-in window. Both bounds are inclusive.</summary>
public sealed record AttendancePolicy(TimeOnly WindowStart, TimeOnly WindowEnd, TimeOnly LateAfter)
{
    public static AttendancePolicy Default { get; } = new(new TimeOnly(7, 30), new TimeOnly(9, 0), new TimeOnly(8, 30));
}
