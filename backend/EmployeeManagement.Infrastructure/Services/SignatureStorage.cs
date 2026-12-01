using EmployeeManagement.Application.Common.Interfaces;
using Microsoft.Extensions.Options;

namespace EmployeeManagement.Infrastructure.Services;

public sealed class StorageOptions
{
    public const string SectionName = "Storage";
    public string SignaturesPath { get; set; } = "uploads/signatures";
}

internal sealed class SignatureStorage : ISignatureStorage
{
    private readonly string _root;

    public SignatureStorage(IOptions<StorageOptions> options)
    {
        _root = Path.GetFullPath(options.Value.SignaturesPath);
        Directory.CreateDirectory(_root);
    }

    public async Task<string> SaveAsync(byte[] content, string extension, CancellationToken ct)
    {
        // Name is random and extension comes from validated content: no client-controlled path segments.
        var name = $"{Guid.NewGuid():N}{extension}";
        await File.WriteAllBytesAsync(Path.Combine(_root, name), content, ct);
        return name;
    }

    public async Task<byte[]?> ReadAsync(string fileName, CancellationToken ct)
    {
        var path = Resolve(fileName);
        return path is not null && File.Exists(path) ? await File.ReadAllBytesAsync(path, ct) : null;
    }

    public void Delete(string fileName)
    {
        var path = Resolve(fileName);
        if (path is not null && File.Exists(path)) File.Delete(path);
    }

    // Defence in depth against path traversal even though names are server-generated.
    private string? Resolve(string fileName) =>
        fileName == Path.GetFileName(fileName) ? Path.Combine(_root, fileName) : null;
}
