using EmployeeManagement.Domain.Common;
using FluentValidation;

namespace EmployeeManagement.Application.Common.Models;

public static class ValidationExtensions
{
    /// <summary>Returns a validation error for the request, or null when it is valid.</summary>
    public static async Task<Error?> CheckAsync<T>(this IValidator<T> validator, T request, CancellationToken ct)
    {
        var result = await validator.ValidateAsync(request, ct);
        if (result.IsValid) return null;

        var details = result.Errors
            .GroupBy(e => e.PropertyName)
            .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage).ToArray());
        return Error.Validation("One or more validation errors occurred.", details);
    }
}
