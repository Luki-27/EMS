using EmployeeManagement.Api.Infrastructure;
using EmployeeManagement.Application.Attendance;
using EmployeeManagement.Application.Common.Interfaces;
using EmployeeManagement.Application.Employees;
using EmployeeManagement.Domain.Common;
using Microsoft.AspNetCore.Mvc;

namespace EmployeeManagement.Api.Controllers;

/// <summary>Self-service. The employee id always comes from the JWT, never from the request.</summary>
[Route("api/me")]
public sealed class MeController(IEmployeeService employees, IAttendanceService attendance, ICurrentUser currentUser) : ApiControllerBase
{
    private static readonly Error NoEmployee = Error.Forbidden("Your account is not linked to an employee record.");

    [HttpGet("profile")]
    public async Task<IActionResult> Profile(CancellationToken ct) =>
        currentUser.EmployeeId is { } id ? ToResult(await employees.GetProfileAsync(id, ct)) : Problem(NoEmployee);

    [HttpGet("attendance")]
    public async Task<IActionResult> Attendance([FromQuery] DateOnly? weekOf, CancellationToken ct) =>
        currentUser.EmployeeId is { } id ? Ok(await attendance.MyWeekAsync(id, weekOf, ct)) : Problem(NoEmployee);

    [HttpPost("signature")]
    [RequestSizeLimit(1_048_576)]
    public async Task<IActionResult> UploadSignature(IFormFile file, CancellationToken ct)
    {
        if (currentUser.EmployeeId is not { } id) return Problem(NoEmployee);
        var bytes = await SignatureUpload.ReadAsync(file, ct);
        return bytes.IsFailure ? Problem(bytes.Error) : ToResult(await employees.UploadSignatureAsync(id, file.FileName, bytes.Value, false, ct));
    }

    [HttpGet("signature")]
    public async Task<IActionResult> GetSignature(CancellationToken ct)
    {
        if (currentUser.EmployeeId is not { } id) return Problem(NoEmployee);
        var result = await employees.GetSignatureAsync(id, ct);
        return result.IsSuccess ? File(result.Value.Content, result.Value.ContentType) : Problem(result.Error);
    }
}
