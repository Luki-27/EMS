namespace EmployeeManagement.Infrastructure.Identity;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";
    public string Issuer { get; set; } = "EmployeeManagement";
    public string Audience { get; set; } = "EmployeeManagement.Client";
    /// <summary>Signing key, at least 32 characters. Supply via environment variable / secret store in production.</summary>
    public string Key { get; set; } = "";
    public int AccessTokenMinutes { get; set; } = 15;
    public int RefreshTokenDays { get; set; } = 7;
}
