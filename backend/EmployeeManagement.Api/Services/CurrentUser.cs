using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using EmployeeManagement.Application.Common.Interfaces;

namespace EmployeeManagement.Api.Services;

internal sealed class CurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    public Guid? UserId => ParseGuid(Principal?.FindFirstValue(JwtRegisteredClaimNames.Sub));
    public Guid? EmployeeId => ParseGuid(Principal?.FindFirstValue("employee_id"));
    public bool IsAdmin => Principal?.IsInRole("Admin") ?? false;
    public string? IpAddress => accessor.HttpContext?.Connection.RemoteIpAddress?.ToString();

    private static Guid? ParseGuid(string? value) => Guid.TryParse(value, out var id) ? id : null;
}
