using EmployeeManagement.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EmployeeManagement.Api.Infrastructure;

[ApiController]
[Authorize]
[Produces("application/json")]
public abstract class ApiControllerBase : ControllerBase
{
    /// <summary>Maps a failed Result to an RFC 9457 problem response.</summary>
    protected IActionResult Problem(Error error) => error.Type switch
    {
        ErrorType.Validation when error.Details is not null =>
            ValidationProblem(new ValidationProblemDetails(error.Details.ToDictionary(k => k.Key, k => k.Value)) { Title = error.Message, Status = 400 }),
        ErrorType.Validation => Problem(error.Message, statusCode: 400, title: "Validation failed"),
        ErrorType.NotFound => Problem(error.Message, statusCode: 404, title: "Not found"),
        ErrorType.Conflict => Problem(error.Message, statusCode: 409, title: "Conflict"),
        ErrorType.Forbidden => Problem(error.Message, statusCode: 403, title: "Forbidden"),
        _ => Problem(error.Message, statusCode: 401, title: "Unauthorized")
    };

    protected IActionResult ToResult(Result result, Func<IActionResult>? onSuccess = null) =>
        result.IsSuccess ? onSuccess?.Invoke() ?? NoContent() : Problem(result.Error);

    protected IActionResult ToResult<T>(Result<T> result) =>
        result.IsSuccess ? Ok(result.Value) : Problem(result.Error);
}
