namespace EmployeeManagement.Api.Infrastructure;

public static class Policies
{
    public const string Admin = "Admin";
    public const string LoginRateLimit = "login";
    public const string CheckInRateLimit = "check-in";
}
