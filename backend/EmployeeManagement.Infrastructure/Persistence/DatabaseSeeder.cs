using EmployeeManagement.Application.Common.Interfaces;
using EmployeeManagement.Domain.Employees;
using EmployeeManagement.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace EmployeeManagement.Infrastructure.Persistence;

public static class DatabaseSeeder
{
    /// <summary>
    /// Applies migrations, ensures roles exist and seeds the first admin from configuration (Seed:AdminEmail / Seed:AdminPassword).
    /// No password is hard-coded; when the settings are absent no admin is created. Demo employees are seeded only when Seed:DemoData is true.
    /// </summary>
    public static async Task InitializeAsync(IServiceProvider services, CancellationToken ct = default)
    {
        using var scope = services.CreateScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        var config = sp.GetRequiredService<IConfiguration>();
        var logger = sp.GetRequiredService<ILoggerFactory>().CreateLogger("DatabaseSeeder");

        if (db.Database.IsRelational())
            await db.Database.MigrateAsync(ct);

        var roles = sp.GetRequiredService<RoleManager<ApplicationRole>>();
        foreach (var role in new[] { "Admin", "Employee" })
            if (!await roles.RoleExistsAsync(role))
                await roles.CreateAsync(new ApplicationRole(role));

        var identity = sp.GetRequiredService<IIdentityService>();
        var time = sp.GetRequiredService<TimeProvider>();
        var users = sp.GetRequiredService<UserManager<ApplicationUser>>();

        var adminEmail = config["Seed:AdminEmail"];
        var adminPassword = config["Seed:AdminPassword"];
        if (!string.IsNullOrWhiteSpace(adminEmail) && !string.IsNullOrWhiteSpace(adminPassword)
            && await users.FindByEmailAsync(adminEmail) is null)
        {
            var admin = await CreateEmployeeWithAccountAsync(db, identity, time, "System", "Admin", "+10000000000", "ADMIN00001",
                new DateOnly(1985, 1, 1), adminEmail, adminPassword, "Admin", ct);
            logger.LogInformation("Seeded admin account {Email} ({Result})", adminEmail, admin ? "ok" : "failed");
        }

        if (config.GetValue<bool>("Seed:DemoData") && !await db.Employees.AnyAsync(e => e.NationalId == "DEMO000001", ct))
        {
            var demoPassword = config["Seed:DemoPassword"] ?? adminPassword;
            if (string.IsNullOrWhiteSpace(demoPassword)) return;
            await CreateEmployeeWithAccountAsync(db, identity, time, "Sara", "Hassan", "+201000000001", "DEMO000001", new DateOnly(1992, 4, 12), "sara.hassan@example.com", demoPassword, "Employee", ct);
            await CreateEmployeeWithAccountAsync(db, identity, time, "Omar", "Khaled", "+201000000002", "DEMO000002", new DateOnly(1988, 9, 3), "omar.khaled@example.com", demoPassword, "Employee", ct);
            await CreateEmployeeWithAccountAsync(db, identity, time, "Laila", "Mansour", "+201000000003", "DEMO000003", new DateOnly(1995, 11, 21), "laila.mansour@example.com", demoPassword, "Employee", ct);
        }
    }

    private static async Task<bool> CreateEmployeeWithAccountAsync(AppDbContext db, IIdentityService identity, TimeProvider time,
        string first, string last, string phone, string nationalId, DateOnly dob, string email, string password, string role, CancellationToken ct)
    {
        var count = await db.Employees.CountAsync(ct);
        var employee = Employee.Create($"EMP-{count + 1:D5}", first, last, phone, nationalId, dob, null, time.GetUtcNow().UtcDateTime);
        db.Employees.Add(employee);
        await db.SaveChangesAsync(ct);

        var account = await identity.CreateAccountAsync(employee.Id, email, password, role, ct);
        if (account.IsSuccess) return true;

        db.Employees.Remove(employee);
        await db.SaveChangesAsync(ct);
        return false;
    }
}
