using EmployeeManagement.Api.Infrastructure;
using EmployeeManagement.Application.Employees;
using EmployeeManagement.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EmployeeManagement.Api.Controllers;

[Route("api/employees")]
[Authorize(Roles = Policies.Admin)]
public sealed class EmployeesController(IEmployeeService employees) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] EmployeeQuery query, CancellationToken ct) =>
        Ok(await employees.ListAsync(query, ct));

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct) => ToResult(await employees.GetAsync(id, ct));

    [HttpPost]
    public async Task<IActionResult> Create(CreateEmployeeRequest request, CancellationToken ct)
    {
        var result = await employees.CreateAsync(request, ct);
        return result.IsSuccess ? CreatedAtAction(nameof(Get), new { id = result.Value.Id }, result.Value) : Problem(result.Error);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, UpdateEmployeeRequest request, CancellationToken ct) =>
        ToResult(await employees.UpdateAsync(id, request, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) => ToResult(await employees.DeleteAsync(id, ct));

    [HttpPatch("{id:guid}/status")]
    public async Task<IActionResult> SetStatus(Guid id, SetStatusRequest request, CancellationToken ct) =>
        ToResult(await employees.SetStatusAsync(id, request.IsActive, ct));

    [HttpPost("{id:guid}/reset-password")]
    public async Task<IActionResult> ResetPassword(Guid id, ResetPasswordRequest request, CancellationToken ct) =>
        ToResult(await employees.ResetPasswordAsync(id, request, ct));

    [HttpPost("{id:guid}/signature")]
    [RequestSizeLimit(1_048_576)]
    public async Task<IActionResult> UploadSignature(Guid id, IFormFile file, CancellationToken ct)
    {
        var bytes = await SignatureUpload.ReadAsync(file, ct);
        return bytes.IsFailure ? Problem(bytes.Error) : ToResult(await employees.UploadSignatureAsync(id, file.FileName, bytes.Value, true, ct));
    }

    [HttpGet("{id:guid}/signature")]
    public async Task<IActionResult> GetSignature(Guid id, CancellationToken ct)
    {
        var result = await employees.GetSignatureAsync(id, ct);
        return result.IsSuccess ? File(result.Value.Content, result.Value.ContentType) : Problem(result.Error);
    }
}

internal static class SignatureUpload
{
    /// <summary>Rejects oversized uploads before buffering them.</summary>
    public static async Task<Result<byte[]>> ReadAsync(IFormFile? file, CancellationToken ct)
    {
        if (file is null || file.Length == 0) return Error.Validation("A signature file is required.");
        if (file.Length > SignatureFileValidator.MaxBytes)
            return Error.Validation($"The signature file must be {SignatureFileValidator.MaxBytes / 1024} KB or smaller.");

        await using var stream = file.OpenReadStream();
        using var buffer = new MemoryStream((int)file.Length);
        await stream.CopyToAsync(buffer, ct);
        return Result.Success(buffer.ToArray());
    }
}
