using EmployeeManagement.Domain.Attendance;
using Microsoft.Extensions.Options;

namespace EmployeeManagement.Application.Common.Models;

public sealed class AttendanceOptions
{
    public const string SectionName = "Attendance";
    public string BusinessTimeZone { get; set; } = "Africa/Cairo";
    public string WindowStart { get; set; } = "07:30";
    public string WindowEnd { get; set; } = "09:00";
    public string LateAfter { get; set; } = "08:30";
    public DayOfWeek WeekStartsOn { get; set; } = DayOfWeek.Monday;
}

/// <summary>Server time in the configured business time zone. The browser clock is never used.</summary>
public sealed class BusinessClock
{
    private readonly TimeProvider _time;
    private readonly DayOfWeek _weekStart;

    public BusinessClock(TimeProvider time, IOptions<AttendanceOptions> options)
    {
        var o = options.Value;
        _time = time;
        _weekStart = o.WeekStartsOn;
        Zone = TimeZoneInfo.FindSystemTimeZoneById(o.BusinessTimeZone);
        Policy = new AttendancePolicy(TimeOnly.Parse(o.WindowStart), TimeOnly.Parse(o.WindowEnd), TimeOnly.Parse(o.LateAfter));
    }

    public TimeZoneInfo Zone { get; }
    public AttendancePolicy Policy { get; }
    public DateTime UtcNow => _time.GetUtcNow().UtcDateTime;
    public DateTime LocalNow => TimeZoneInfo.ConvertTimeFromUtc(UtcNow, Zone);
    public DateOnly Today => DateOnly.FromDateTime(LocalNow);

    public DateTime ToLocal(DateTime utc) => TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), Zone);

    public (DateOnly Start, DateOnly End) WeekOf(DateOnly date)
    {
        var offset = ((int)date.DayOfWeek - (int)_weekStart + 7) % 7;
        var start = date.AddDays(-offset);
        return (start, start.AddDays(6));
    }
}
