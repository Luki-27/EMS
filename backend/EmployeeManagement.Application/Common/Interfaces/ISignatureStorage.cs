namespace EmployeeManagement.Application.Common.Interfaces;

public interface ISignatureStorage
{
    /// <summary>Stores the bytes under a random server-generated name and returns the stored file name.</summary>
    Task<string> SaveAsync(byte[] content, string extension, CancellationToken cancellationToken);
    Task<byte[]?> ReadAsync(string fileName, CancellationToken cancellationToken);
    void Delete(string fileName);
}
