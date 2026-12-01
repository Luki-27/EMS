using System.Globalization;
using System.Text;
using EmployeeManagement.Application.Common.Interfaces;
using EmployeeManagement.Application.Common.Models;
using EmployeeManagement.Domain.Attendance;
using EmployeeManagement.Domain.Common;
using Microsoft.EntityFrameworkCore;

namespace EmployeeManagement.Application.Attendance;

internal sealed class AttendanceService(IAppDbContext db, BusinessClock clock) : IAttendanceService
{
    private const int ExportLimit = 50_000;

    public async Task<Result<AttendanceDto>> CheckInAsync(Guid employeeId, CancellationToken ct)
    {
        var employee = await db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == employeeId, ct);
        if (employee is null) return Error.NotFound("Employee not found.");

        var created = AttendanceRecord.CheckIn(employee, clock.UtcNow, clock.Zone, clock.Policy);
        if (created.IsFailure) return Result.Failure<AttendanceDto>(created.Error);
        var record = created.Value;

        if (await db.AttendanceRecords.AnyAsync(a => a.EmployeeId == employeeId && a.AttendanceDate == record.AttendanceDate, ct))
            return AttendanceErrors.AlreadyCheckedIn;

        db.AttendanceRecords.Add(record);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException)
        {
            // The unique (EmployeeId, AttendanceDate) index is the final defence against concurrent duplicates.
            return AttendanceErrors.AlreadyCheckedIn;
        }
        return Result.Success(ToDto(record, employee.FullName));
    }

    public async Task<Result<AttendanceDto>> CheckOutAsync(Guid employeeId, CancellationToken ct)
    {
        var today = clock.Today;
        var record = await db.AttendanceRecords.FirstOrDefaultAsync(a => a.EmployeeId == employeeId && a.AttendanceDate == today, ct);
        if (record is null) return AttendanceErrors.NotCheckedIn;

        var result = record.CheckOut(clock.UtcNow);
        if (result.IsFailure) return Result.Failure<AttendanceDto>(result.Error);

        await db.SaveChangesAsync(ct);
        var name = await db.Employees.Where(e => e.Id == employeeId).Select(e => e.FirstName + " " + e.LastName).FirstAsync(ct);
        return Result.Success(ToDto(record, name));
    }

    public async Task<TodayAttendanceDto> TodayAsync(Guid employeeId, CancellationToken ct)
    {
        var today = clock.Today;
        var record = await Dtos(db.AttendanceRecords.AsNoTracking().Where(a => a.EmployeeId == employeeId && a.AttendanceDate == today))
            .FirstOrDefaultAsync(ct);
        var p = clock.Policy;
        return new TodayAttendanceDto(record, today, TimeOnly.FromDateTime(clock.LocalNow).ToString("HH:mm:ss"),
            p.WindowStart.ToString("HH:mm"), p.WindowEnd.ToString("HH:mm"), clock.Zone.Id);
    }

    public async Task<PagedResult<AttendanceDto>> HistoryAsync(AttendanceQuery query, CancellationToken ct)
    {
        var page = Math.Max(1, query.Page);
        var size = Math.Clamp(query.PageSize, 1, 100);

        var filtered = Filter(query);
        var total = await filtered.CountAsync(ct);
        var items = await Dtos(filtered.OrderByDescending(a => a.AttendanceDate).ThenBy(a => a.Id))
            .Skip((page - 1) * size).Take(size).ToListAsync(ct);
        return new PagedResult<AttendanceDto>(items, page, size, total);
    }

    public async Task<MyWeekDto> MyWeekAsync(Guid employeeId, DateOnly? weekOf, CancellationToken ct)
    {
        var (start, end) = clock.WeekOf(weekOf ?? clock.Today);
        var days = await Dtos(db.AttendanceRecords.AsNoTracking()
                .Where(a => a.EmployeeId == employeeId && a.AttendanceDate >= start && a.AttendanceDate <= end)
                .OrderBy(a => a.AttendanceDate))
            .ToListAsync(ct);
        return new MyWeekDto(start, end, days.Sum(d => d.WorkedMinutes ?? 0), days);
    }

    public async Task<WeeklySummaryDto> WeeklySummaryAsync(DateOnly? weekOf, Guid? employeeId, CancellationToken ct)
    {
        var (start, end) = clock.WeekOf(weekOf ?? clock.Today);
        var today = clock.Today;
        var records = db.AttendanceRecords.AsNoTracking().Where(a => a.AttendanceDate >= start && a.AttendanceDate <= end);
        if (employeeId is { } id) records = records.Where(a => a.EmployeeId == id);

        var rows = await records.GroupBy(a => a.EmployeeId).Select(g => new
        {
            EmployeeId = g.Key,
            Days = g.Count(),
            Late = g.Count(a => a.Status == AttendanceStatus.Late),
            Missing = g.Count(a => a.CheckOutAtUtc == null && a.AttendanceDate < today),
            Minutes = g.Sum(a => a.WorkedMinutes ?? 0)
        }).ToListAsync(ct);

        var ids = rows.Select(r => r.EmployeeId).ToList();
        var names = await db.Employees.AsNoTracking().Where(e => ids.Contains(e.Id))
            .Select(e => new { e.Id, Name = e.FirstName + " " + e.LastName }).ToDictionaryAsync(e => e.Id, e => e.Name, ct);

        var result = rows.Select(r => new WeeklyRow(r.EmployeeId, names.GetValueOrDefault(r.EmployeeId, "Unknown"), r.Days, r.Late, r.Missing, r.Minutes))
            .OrderBy(r => r.EmployeeName).ToList();
        return new WeeklySummaryDto(start, end, result);
    }

    public async Task<DashboardDto> DashboardAsync(CancellationToken ct)
    {
        var today = clock.Today;
        var (start, end) = clock.WeekOf(today);

        var active = await db.Employees.CountAsync(e => e.IsActive, ct);
        var todays = db.AttendanceRecords.Where(a => a.AttendanceDate == today && a.Employee.IsActive);
        var checkedIn = await todays.CountAsync(ct);
        var late = await todays.CountAsync(a => a.Status == AttendanceStatus.Late, ct);

        var week = db.AttendanceRecords.Where(a => a.AttendanceDate >= start && a.AttendanceDate <= end);
        var weekRecords = await week.CountAsync(ct);
        var perEmployee = await week.GroupBy(a => a.EmployeeId).Select(g => g.Sum(a => a.WorkedMinutes ?? 0)).ToListAsync(ct);
        var avgHours = perEmployee.Count == 0 ? 0 : Math.Round(perEmployee.Average() / 60.0, 1);

        return new DashboardDto(active, checkedIn, Math.Max(0, active - checkedIn), late, weekRecords, avgHours);
    }

    public async Task<string> ExportCsvAsync(AttendanceQuery query, CancellationToken ct)
    {
        var rows = await Dtos(Filter(query).OrderBy(a => a.AttendanceDate).ThenBy(a => a.Employee.LastName)).Take(ExportLimit).ToListAsync(ct);

        var sb = new StringBuilder("Date,Employee,Check-in (local),Check-out (local),Worked minutes,Status\r\n");
        foreach (var r in rows)
        {
            sb.AppendJoin(',',
                r.AttendanceDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                Csv(r.EmployeeName),
                clock.ToLocal(r.CheckInAtUtc).ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture),
                r.CheckOutAtUtc is null ? "" : clock.ToLocal(r.CheckOutAtUtc.Value).ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture),
                r.WorkedMinutes?.ToString(CultureInfo.InvariantCulture) ?? "",
                r.IsMissingCheckOut ? AttendanceFilter.MissingCheckOut : r.Status).Append("\r\n");
        }
        return sb.ToString();
    }

    private IQueryable<AttendanceRecord> Filter(AttendanceQuery q)
    {
        var records = db.AttendanceRecords.AsNoTracking().AsQueryable();
        if (q.EmployeeId is { } id) records = records.Where(a => a.EmployeeId == id);
        if (q.From is { } from) records = records.Where(a => a.AttendanceDate >= from);
        if (q.To is { } to) records = records.Where(a => a.AttendanceDate <= to);

        var today = clock.Today;
        if (string.Equals(q.Status, AttendanceFilter.MissingCheckOut, StringComparison.OrdinalIgnoreCase))
            records = records.Where(a => a.CheckOutAtUtc == null && a.AttendanceDate < today);
        else if (Enum.TryParse<AttendanceStatus>(q.Status, true, out var status))
            records = records.Where(a => a.Status == status);
        return records;
    }

    private IQueryable<AttendanceDto> Dtos(IQueryable<AttendanceRecord> q)
    {
        var today = clock.Today;
        return q.Select(a => new AttendanceDto(a.Id, a.EmployeeId, a.Employee.FirstName + " " + a.Employee.LastName,
            a.AttendanceDate, a.CheckInAtUtc, a.CheckOutAtUtc, a.WorkedMinutes, a.Status.ToString(),
            a.CheckOutAtUtc == null && a.AttendanceDate < today));
    }

    private AttendanceDto ToDto(AttendanceRecord a, string employeeName) =>
        new(a.Id, a.EmployeeId, employeeName, a.AttendanceDate, a.CheckInAtUtc, a.CheckOutAtUtc, a.WorkedMinutes,
            a.Status.ToString(), a.CheckOutAtUtc is null && a.AttendanceDate < clock.Today);

    // Quote fields and neutralise spreadsheet formula injection (=, +, -, @ at the start of a cell).
    private static string Csv(string value)
    {
        if (value.Length > 0 && "=+-@".Contains(value[0])) value = "'" + value;
        return value.Contains(',') || value.Contains('"') ? $"\"{value.Replace("\"", "\"\"")}\"" : value;
    }
}
