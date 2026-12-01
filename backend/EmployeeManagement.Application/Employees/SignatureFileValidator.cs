using EmployeeManagement.Domain.Common;

namespace EmployeeManagement.Application.Employees;

/// <summary>Validates an uploaded signature by extension, size and magic bytes; never trusts the client content type.</summary>
public static class SignatureFileValidator
{
    public const int MaxBytes = 512 * 1024;
    private static readonly string[] AllowedExtensions = [".png", ".jpg", ".jpeg"];

    /// <returns>The canonical extension (".png" or ".jpg") derived from the file content.</returns>
    public static Result<string> Validate(string fileName, ReadOnlySpan<byte> content)
    {
        if (content.Length == 0)
            return Error.Validation("The signature file is empty.");
        if (content.Length > MaxBytes)
            return Error.Validation($"The signature file must be {MaxBytes / 1024} KB or smaller.");

        var extension = Path.GetExtension(fileName).ToLowerInvariant();
        if (!AllowedExtensions.Contains(extension))
            return Error.Validation("Only PNG or JPEG signature files are allowed.");

        if (content.StartsWith<byte>([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))
            return Result.Success(".png");
        if (content.StartsWith<byte>([0xFF, 0xD8, 0xFF]))
            return Result.Success(".jpg");

        return Error.Validation("The file content is not a valid PNG or JPEG image.");
    }
}
