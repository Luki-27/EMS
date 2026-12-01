namespace EmployeeManagement.Domain.Employees;

public static class NationalIdMask
{
    /// <summary>Masks everything but the last four characters (all of it when shorter).</summary>
    public static string Mask(string nationalId) =>
        nationalId.Length <= 4
            ? new string('*', nationalId.Length)
            : new string('*', nationalId.Length - 4) + nationalId[^4..];
}
