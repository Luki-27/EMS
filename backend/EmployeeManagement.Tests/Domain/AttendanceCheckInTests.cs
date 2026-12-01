using EmployeeManagement.Domain.Attendance;
using EmployeeManagement.Domain.Employees;
using FluentAssertions;

namespace EmployeeManagement.Tests.Domain;

public class AttendanceCheckInTests
{
    // Business zone fixed offset (UTC+2, no DST) keeps the tests deterministic.
    private static readonly TimeZoneInfo Zone =
        TimeZoneInfo.CreateCustomTimeZone("Test+2", TimeSpan.FromHours(2), "Test+2", "Test+2");
    private static readonly AttendancePolicy Policy = AttendancePolicy.Default;

    private static Employee ActiveEmployee() => Employee.Create(
        "EMP-001", "Sara", "Ali", "+201001234567", "29001011234567",
        new DateOnly(1990, 1, 1), createdByUserId: null, nowUtc: DateTime.UtcNow);

    // Local business time -> UTC instant
    private static DateTime Utc(int hour, int minute, int second = 0) =>
        DateTime.SpecifyKind(new DateTime(2026, 3, 2, hour, minute, second).AddHours(-2), DateTimeKind.Utc);

    [Fact]
    public void CheckIn_before_window_is_rejected()
    {
        var result = AttendanceRecord.CheckIn(ActiveEmployee(), Utc(7, 29, 59), Zone, Policy);

        result.IsFailure.Should().BeTrue();
        result.Error.Message.Should().Be("Check-in is allowed only between 7:30 AM and 9:00 AM.");
    }

    [Fact]
    public void CheckIn_at_window_start_is_accepted()
    {
        var result = AttendanceRecord.CheckIn(ActiveEmployee(), Utc(7, 30), Zone, Policy);

        result.IsSuccess.Should().BeTrue();
        result.Value.Status.Should().Be(AttendanceStatus.Present);
        result.Value.AttendanceDate.Should().Be(new DateOnly(2026, 3, 2));
    }

    [Fact]
    public void CheckIn_at_exactly_nine_is_accepted_window_end_is_inclusive()
    {
        AttendanceRecord.CheckIn(ActiveEmployee(), Utc(9, 0, 0), Zone, Policy).IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void CheckIn_after_window_is_rejected()
    {
        var result = AttendanceRecord.CheckIn(ActiveEmployee(), Utc(9, 0, 1), Zone, Policy);

        result.IsFailure.Should().BeTrue();
        result.Error.Message.Should().Be("Check-in is allowed only between 7:30 AM and 9:00 AM.");
    }

    [Fact]
    public void Rejection_message_reflects_the_configured_window()
    {
        var policy = new AttendancePolicy(new TimeOnly(8, 0), new TimeOnly(10, 15), new TimeOnly(9, 0));

        var result = AttendanceRecord.CheckIn(ActiveEmployee(), Utc(10, 30), Zone, policy);

        result.Error.Message.Should().Be("Check-in is allowed only between 8:00 AM and 10:15 AM.");
    }

    [Fact]
    public void CheckIn_after_late_threshold_is_marked_late()
    {
        var result = AttendanceRecord.CheckIn(ActiveEmployee(), Utc(8, 31), Zone, Policy);

        result.Value.Status.Should().Be(AttendanceStatus.Late);
    }

    [Fact]
    public void CheckIn_for_inactive_employee_is_rejected()
    {
        var employee = ActiveEmployee();
        employee.Deactivate(null, DateTime.UtcNow);

        var result = AttendanceRecord.CheckIn(employee, Utc(8, 0), Zone, Policy);

        result.IsFailure.Should().BeTrue();
        result.Error.Message.Should().Be("Your account is inactive. Please contact the administrator.");
    }

    [Fact]
    public void CheckOut_records_worked_minutes()
    {
        var record = AttendanceRecord.CheckIn(ActiveEmployee(), Utc(8, 0), Zone, Policy).Value;

        var result = record.CheckOut(Utc(16, 30));

        result.IsSuccess.Should().BeTrue();
        record.WorkedMinutes.Should().Be(510);
    }

    [Fact]
    public void CheckOut_twice_is_rejected()
    {
        var record = AttendanceRecord.CheckIn(ActiveEmployee(), Utc(8, 0), Zone, Policy).Value;
        record.CheckOut(Utc(16, 0));

        var result = record.CheckOut(Utc(17, 0));

        result.IsFailure.Should().BeTrue();
        result.Error.Message.Should().Be("You have already checked out today.");
        record.WorkedMinutes.Should().Be(480);
    }
}

public class EmployeeTests
{
    [Fact]
    public void Age_is_calculated_from_date_of_birth()
    {
        var employee = Employee.Create("E1", "Sara", "Ali", "+201001234567", "1",
            new DateOnly(1990, 6, 15), null, DateTime.UtcNow);

        employee.AgeOn(new DateOnly(2026, 6, 14)).Should().Be(35);
        employee.AgeOn(new DateOnly(2026, 6, 15)).Should().Be(36);
    }

    [Theory]
    [InlineData("29001011234567", "**********4567")]
    [InlineData("123", "***")]
    public void National_id_is_masked_except_last_four(string id, string expected)
    {
        NationalIdMask.Mask(id).Should().Be(expected);
    }
}
