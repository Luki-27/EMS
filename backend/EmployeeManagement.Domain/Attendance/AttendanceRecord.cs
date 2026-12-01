using EmployeeManagement.Domain.Common;
using EmployeeManagement.Domain.Employees;

namespace EmployeeManagement.Domain.Attendance;

public class AttendanceRecord : Entity
{
    private AttendanceRecord() { } // EF Core

    public Guid EmployeeId { get; private set; }
    public Employee Employee { get; private set; } = null!;
    public DateOnly AttendanceDate { get; private set; }
    public DateTime CheckInAtUtc { get; private set; }
    public DateTime? CheckOutAtUtc { get; private set; }
    public int? WorkedMinutes { get; private set; }
    public AttendanceStatus Status { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }
    public byte[] RowVersion { get; private set; } = [];

    public static Result<AttendanceRecord> CheckIn(Employee employee, DateTime utcNow, TimeZoneInfo businessZone, AttendancePolicy policy)
    {
        if (!employee.IsActive)
            return AttendanceErrors.AccountInactive;

        var local = TimeZoneInfo.ConvertTimeFromUtc(utcNow, businessZone);
        var time = TimeOnly.FromDateTime(local);
        if (time < policy.WindowStart || time > policy.WindowEnd)
            return AttendanceErrors.OutsideWindow(policy);

        return Result.Success(new AttendanceRecord
        {
            EmployeeId = employee.Id,
            AttendanceDate = DateOnly.FromDateTime(local),
            CheckInAtUtc = utcNow,
            Status = time > policy.LateAfter ? AttendanceStatus.Late : AttendanceStatus.Present,
            CreatedAtUtc = utcNow
        });
    }

    public Result CheckOut(DateTime utcNow)
    {
        if (CheckOutAtUtc is not null)
            return Result.Failure(AttendanceErrors.AlreadyCheckedOut);

        CheckOutAtUtc = utcNow;
        WorkedMinutes = (int)Math.Max(0, (utcNow - CheckInAtUtc).TotalMinutes);
        UpdatedAtUtc = utcNow;
        return Result.Success();
    }
}
