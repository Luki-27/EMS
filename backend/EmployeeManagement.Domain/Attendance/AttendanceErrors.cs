using System.Globalization;
using EmployeeManagement.Domain.Common;

namespace EmployeeManagement.Domain.Attendance;

public static class AttendanceErrors
{
    public static Error OutsideWindow(AttendancePolicy policy) => Error.Validation(
        string.Create(CultureInfo.InvariantCulture, $"Check-in is allowed only between {policy.WindowStart:h:mm tt} and {policy.WindowEnd:h:mm tt}."));
    public static readonly Error AlreadyCheckedIn = Error.Conflict("You have already checked in today.");
    public static readonly Error AccountInactive = Error.Forbidden("Your account is inactive. Please contact the administrator.");
    public static readonly Error AlreadyCheckedOut = Error.Conflict("You have already checked out today.");
    public static readonly Error NotCheckedIn = Error.Validation("You have not checked in today.");
}
