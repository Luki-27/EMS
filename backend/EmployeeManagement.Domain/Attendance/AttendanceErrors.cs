using EmployeeManagement.Domain.Common;

namespace EmployeeManagement.Domain.Attendance;

public static class AttendanceErrors
{
    public static readonly Error OutsideWindow = Error.Validation("Check-in is allowed only between 7:30 AM and 9:00 AM.");
    public static readonly Error AlreadyCheckedIn = Error.Conflict("You have already checked in today.");
    public static readonly Error AccountInactive = Error.Forbidden("Your account is inactive. Please contact the administrator.");
    public static readonly Error AlreadyCheckedOut = Error.Conflict("You have already checked out today.");
    public static readonly Error NotCheckedIn = Error.Validation("You have not checked in today.");
}
