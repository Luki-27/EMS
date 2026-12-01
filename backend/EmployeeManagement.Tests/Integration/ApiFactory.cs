using System.Net.Http.Headers;
using System.Net.Http.Json;
using EmployeeManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace EmployeeManagement.Tests.Integration;

/// <summary>
/// Boots the real API against a dedicated SQL Server database (EmployeeManagement_Tests) with a controllable clock.
/// Override the server with the TEST_SQL_CONNECTION environment variable.
/// </summary>
public sealed class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    public const string AdminEmail = "admin@test.local";
    public const string AdminPassword = "Admin@12345";
    public const string EmployeePassword = "Employee@12345";

    public SettableTimeProvider Time { get; } = new(new DateTimeOffset(2026, 3, 2, 8, 0, 0, TimeSpan.Zero)); // Monday 08:00 (UTC business zone)

    private static string ConnectionString =>
        Environment.GetEnvironmentVariable("TEST_SQL_CONNECTION")
        ?? "Server=localhost;Database=EmployeeManagement_Tests;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=true";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        // UseSetting (not ConfigureAppConfiguration) so values are visible to Program's eager config reads.
        var settings = new Dictionary<string, string>
        {
            ["ConnectionStrings:DefaultConnection"] = ConnectionString,
            ["Jwt:AccessTokenMinutes"] = "1440", // fake clock jumps within a day; keep issued tokens valid
            ["Jwt:Key"] = "integration-tests-signing-key-0123456789abcdef",
            ["Attendance:BusinessTimeZone"] = "UTC",
            ["Seed:AdminEmail"] = AdminEmail,
            ["Seed:AdminPassword"] = AdminPassword,
            ["Database:MigrateOnStartup"] = "true",
            ["Security:RequireHttps"] = "false",
            ["RateLimiting:PermitPerMinute"] = "1000",
            ["Storage:SignaturesPath"] = Path.Combine(Path.GetTempPath(), "emp-tests-signatures"),
            ["Serilog:WriteTo:0:Name"] = "Console",
            ["Serilog:WriteTo:1:Name"] = "Console"
        };
        foreach (var (key, value) in settings) builder.UseSetting(key, value);
        builder.ConfigureServices(s => s.Replace(ServiceDescriptor.Singleton<TimeProvider>(Time)));
    }

    public async Task InitializeAsync()
    {
        // Start from an empty schema so the migrations themselves are exercised.
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(ConnectionString).Options;
        await using (var db = new AppDbContext(options))
            await db.Database.EnsureDeletedAsync();
        _ = Services; // forces host start -> migrate + seed
    }

    Task IAsyncLifetime.DisposeAsync() => base.DisposeAsync().AsTask();

    public void SetLocalTime(int hour, int minute, int second = 0) =>
        Time.SetUtcNow(new DateTimeOffset(2026, 3, 2, hour, minute, second, TimeSpan.Zero));

    public async Task<HttpClient> LoginAsync(string email, string password)
    {
        var client = CreateClient();
        var response = await client.PostAsJsonAsync("/api/auth/login", new { email, password });
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadFromJsonAsync<LoginBody>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", body!.AccessToken);
        return client;
    }

    public Task<HttpClient> AdminAsync() => LoginAsync(AdminEmail, AdminPassword);

    /// <summary>Creates an employee through the admin API and returns its id with an authenticated client for that employee.</summary>
    public async Task<(Guid Id, string Email, HttpClient Client)> CreateEmployeeAsync(HttpClient admin, string? nationalId = null)
    {
        var unique = Guid.NewGuid().ToString("N")[..10].ToUpperInvariant();
        var email = $"emp.{unique}@test.local";
        var response = await admin.PostAsJsonAsync("/api/employees", new
        {
            firstName = "Test", lastName = $"User{unique[..4]}", phoneNumber = "+201001234567",
            nationalId = nationalId ?? $"NID{unique}", dateOfBirth = "1992-05-10",
            email, password = EmployeePassword, role = "Employee"
        });
        response.EnsureSuccessStatusCode();
        var created = await response.Content.ReadFromJsonAsync<IdBody>();
        return (created!.Id, email, await LoginAsync(email, EmployeePassword));
    }

    private sealed record LoginBody(string AccessToken);
    private sealed record IdBody(Guid Id);
}

[CollectionDefinition(Name)]
public sealed class ApiCollection : ICollectionFixture<ApiFactory>
{
    public const string Name = "api";
}

internal static class HttpClientExtensions
{
    public static Task<HttpResponseMessage> PatchAsJsonAsync<T>(this HttpClient client, string uri, T value) =>
        client.PatchAsync(uri, JsonContent.Create(value));
}

/// <summary>A clock tests can move freely, forwards or backwards.</summary>
public sealed class SettableTimeProvider(DateTimeOffset start) : TimeProvider
{
    private DateTimeOffset _now = start;
    public void SetUtcNow(DateTimeOffset value) => _now = value;
    public override DateTimeOffset GetUtcNow() => _now;
}
