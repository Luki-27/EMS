using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EmployeeManagement.Infrastructure.Persistence;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace EmployeeManagement.Tests.Integration;

[Collection(ApiCollection.Name)]
public class ApiTests(ApiFactory factory)
{
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3, 4];

    private static async Task<string> DetailAsync(HttpResponseMessage r) =>
        (await r.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("detail").GetString()!;

    // ---------- authentication & authorisation ----------

    [Fact]
    public async Task Login_returns_access_token_and_http_only_refresh_cookie()
    {
        var response = await factory.CreateClient().PostAsJsonAsync("/api/auth/login",
            new { email = ApiFactory.AdminEmail, password = ApiFactory.AdminPassword });

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString().Should().NotBeNullOrEmpty();
        response.Headers.GetValues("Set-Cookie").Should().ContainSingle(c => c.StartsWith("refresh_token=") && c.Contains("httponly", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task Login_with_wrong_password_is_unauthorized()
    {
        var response = await factory.CreateClient().PostAsJsonAsync("/api/auth/login",
            new { email = ApiFactory.AdminEmail, password = "wrong" });

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Anonymous_request_to_protected_endpoint_is_unauthorized()
    {
        (await factory.CreateClient().GetAsync("/api/employees")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Employee_role_cannot_call_admin_endpoints()
    {
        var admin = await factory.AdminAsync();
        var (_, _, employee) = await factory.CreateEmployeeAsync(admin);

        (await employee.GetAsync("/api/employees")).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await employee.GetAsync("/api/dashboard")).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await employee.GetAsync("/api/audit-logs")).StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Refresh_token_rotates_and_old_token_is_rejected()
    {
        var client = factory.CreateClient(new() { HandleCookies = false });
        var login = await client.PostAsJsonAsync("/api/auth/login", new { email = ApiFactory.AdminEmail, password = ApiFactory.AdminPassword });
        var cookie = login.Headers.GetValues("Set-Cookie").Single().Split(';')[0];

        HttpRequestMessage Refresh() { var r = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh-token"); r.Headers.Add("Cookie", cookie); return r; }

        (await client.SendAsync(Refresh())).StatusCode.Should().Be(HttpStatusCode.OK);
        (await client.SendAsync(Refresh())).StatusCode.Should().Be(HttpStatusCode.Unauthorized); // replay
    }

    // ---------- employees ----------

    [Fact]
    public async Task Admin_creates_employee_and_duplicate_national_id_is_rejected()
    {
        var admin = await factory.AdminAsync();
        var nationalId = $"DUP{Guid.NewGuid():N}"[..14];
        await factory.CreateEmployeeAsync(admin, nationalId);

        var duplicate = await admin.PostAsJsonAsync("/api/employees", new
        {
            firstName = "Other", lastName = "Person", phoneNumber = "+201001234568", nationalId,
            dateOfBirth = "1990-01-01", email = $"other.{Guid.NewGuid():N}@test.local", password = ApiFactory.EmployeePassword, role = "Employee"
        });

        duplicate.StatusCode.Should().Be(HttpStatusCode.Conflict);
        (await DetailAsync(duplicate)).Should().Contain("National ID");
    }

    [Fact]
    public async Task Create_employee_with_invalid_data_returns_field_errors()
    {
        var admin = await factory.AdminAsync();

        var response = await admin.PostAsJsonAsync("/api/employees", new
        {
            firstName = "A", lastName = "", phoneNumber = "abc", nationalId = "1", dateOfBirth = "2030-01-01",
            email = "nope", password = "weak", role = "Boss"
        });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("errors");
        foreach (var field in new[] { "FirstName", "LastName", "PhoneNumber", "NationalId", "DateOfBirth", "Email", "Password", "Role" })
            errors.TryGetProperty(field, out _).Should().BeTrue($"{field} should be reported");
    }

    [Fact]
    public async Task Employee_list_paging_and_sorting_are_stable_and_complete()
    {
        var admin = await factory.AdminAsync();
        for (var i = 0; i < 5; i++) await factory.CreateEmployeeAsync(admin); // identical first names -> ties on sort column

        var seen = new List<Guid>();
        var total = 0;
        for (var page = 1; ; page++)
        {
            var body = await admin.GetFromJsonAsync<JsonElement>($"/api/employees?sortBy=firstName&page={page}&pageSize=2");
            total = body.GetProperty("totalCount").GetInt32();
            var items = body.GetProperty("items").EnumerateArray().Select(e => e.GetProperty("id").GetGuid()).ToList();
            if (items.Count == 0) break;
            seen.AddRange(items);
        }

        total.Should().BeGreaterThanOrEqualTo(6);
        seen.Should().HaveCount(total).And.OnlyHaveUniqueItems();
    }

    [Fact]
    public async Task Deleting_employee_without_history_is_audited_and_with_history_is_refused()
    {
        var admin = await factory.AdminAsync();
        var (withHistory, _, historyClient) = await factory.CreateEmployeeAsync(admin);
        var (disposable, _, _) = await factory.CreateEmployeeAsync(admin);
        factory.SetLocalTime(8, 0);
        (await historyClient.PostAsync("/api/attendance/check-in", null)).StatusCode.Should().Be(HttpStatusCode.OK);

        (await admin.DeleteAsync($"/api/employees/{withHistory}")).StatusCode.Should().Be(HttpStatusCode.Conflict);
        (await admin.DeleteAsync($"/api/employees/{disposable}")).StatusCode.Should().Be(HttpStatusCode.NoContent);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        (await db.AuditLogs.AnyAsync(a => a.Action == "EmployeeDeleted" && a.EntityId == disposable.ToString())).Should().BeTrue();
    }

    // ---------- check-in ----------

    [Fact]
    public async Task Check_in_inside_window_succeeds_then_duplicate_and_late_attempts_are_rejected()
    {
        var admin = await factory.AdminAsync();
        var (_, _, employee) = await factory.CreateEmployeeAsync(admin);

        factory.SetLocalTime(8, 0);
        (await employee.PostAsync("/api/attendance/check-in", null)).StatusCode.Should().Be(HttpStatusCode.OK);

        var duplicate = await employee.PostAsync("/api/attendance/check-in", null);
        duplicate.StatusCode.Should().Be(HttpStatusCode.Conflict);
        (await DetailAsync(duplicate)).Should().Be("You have already checked in today.");

        var (_, _, another) = await factory.CreateEmployeeAsync(admin);
        factory.SetLocalTime(9, 15);
        var late = await another.PostAsync("/api/attendance/check-in", null);
        late.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await DetailAsync(late)).Should().Be("Check-in is allowed only between 7:30 AM and 9:00 AM.");
    }

    [Fact]
    public async Task Inactive_employee_cannot_log_in_or_check_in()
    {
        var admin = await factory.AdminAsync();
        var (id, email, employee) = await factory.CreateEmployeeAsync(admin);
        factory.SetLocalTime(8, 0);

        (await admin.PatchAsJsonAsync($"/api/employees/{id}/status", new { isActive = false })).StatusCode.Should().Be(HttpStatusCode.NoContent);

        // An already-issued token must still be blocked from checking in.
        var check = await employee.PostAsync("/api/attendance/check-in", null);
        check.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await DetailAsync(check)).Should().Be("Your account is inactive. Please contact the administrator.");

        var login = await factory.CreateClient().PostAsJsonAsync("/api/auth/login", new { email, password = ApiFactory.EmployeePassword });
        login.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Concurrent_check_ins_create_exactly_one_record()
    {
        var admin = await factory.AdminAsync();
        var (id, _, employee) = await factory.CreateEmployeeAsync(admin);
        factory.SetLocalTime(8, 0);

        var responses = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => employee.PostAsync("/api/attendance/check-in", null)));

        responses.Count(r => r.StatusCode == HttpStatusCode.OK).Should().Be(1);
        responses.Count(r => r.StatusCode == HttpStatusCode.Conflict).Should().Be(7);
        using var scope = factory.Services.CreateScope();
        (await scope.ServiceProvider.GetRequiredService<AppDbContext>().AttendanceRecords.CountAsync(a => a.EmployeeId == id)).Should().Be(1);
    }

    [Fact]
    public async Task Database_unique_index_blocks_duplicates_even_when_application_check_is_bypassed()
    {
        var admin = await factory.AdminAsync();
        var (id, _, employee) = await factory.CreateEmployeeAsync(admin);
        factory.SetLocalTime(8, 0);
        await employee.PostAsync("/api/attendance/check-in", null);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var existing = await db.AttendanceRecords.AsNoTracking().SingleAsync(a => a.EmployeeId == id);
        var duplicate = EmployeeManagement.Domain.Attendance.AttendanceRecord.CheckIn(
            await db.Employees.SingleAsync(e => e.Id == id), existing.CheckInAtUtc, TimeZoneInfo.Utc,
            EmployeeManagement.Domain.Attendance.AttendancePolicy.Default).Value;
        db.AttendanceRecords.Add(duplicate);

        await db.Invoking(d => d.SaveChangesAsync()).Should().ThrowAsync<DbUpdateException>();
    }

    // ---------- attendance data ----------

    [Fact]
    public async Task Weekly_totals_use_check_in_and_check_out_minutes()
    {
        var admin = await factory.AdminAsync();
        var (_, _, employee) = await factory.CreateEmployeeAsync(admin);
        factory.SetLocalTime(8, 0);
        await employee.PostAsync("/api/attendance/check-in", null);
        factory.SetLocalTime(16, 30);
        (await employee.PostAsync("/api/attendance/check-out", null)).StatusCode.Should().Be(HttpStatusCode.OK);

        var week = await employee.GetFromJsonAsync<JsonElement>("/api/me/attendance");

        week.GetProperty("totalMinutes").GetInt32().Should().Be(510);
        week.GetProperty("days").GetArrayLength().Should().Be(1);
    }

    [Fact]
    public async Task Employee_history_is_always_scoped_to_the_caller()
    {
        var admin = await factory.AdminAsync();
        var (otherId, _, other) = await factory.CreateEmployeeAsync(admin);
        var (myId, _, me) = await factory.CreateEmployeeAsync(admin);
        factory.SetLocalTime(8, 0);
        await other.PostAsync("/api/attendance/check-in", null);
        await me.PostAsync("/api/attendance/check-in", null);

        // Asking for someone else's data via the query string must not leak it.
        var body = await me.GetFromJsonAsync<JsonElement>($"/api/attendance/history?employeeId={otherId}");

        body.GetProperty("items").EnumerateArray().Select(i => i.GetProperty("employeeId").GetGuid()).Should().OnlyContain(id => id == myId);
    }

    // ---------- signatures ----------

    [Fact]
    public async Task Invalid_signature_is_rejected_and_valid_png_is_stored_and_served()
    {
        var admin = await factory.AdminAsync();
        var (_, _, employee) = await factory.CreateEmployeeAsync(admin);

        MultipartFormDataContent Form(byte[] bytes, string name)
        {
            var content = new ByteArrayContent(bytes);
            content.Headers.ContentType = new("image/png");
            return new MultipartFormDataContent { { content, "file", name } };
        }

        (await employee.PostAsync("/api/me/signature", Form([0x4D, 0x5A, 0x90, 0, 0, 0, 0, 0], "evil.png"))).StatusCode
            .Should().Be(HttpStatusCode.BadRequest);
        (await employee.PostAsync("/api/me/signature", Form(Png, "sig.png"))).StatusCode.Should().Be(HttpStatusCode.NoContent);

        var served = await employee.GetAsync("/api/me/signature");
        served.StatusCode.Should().Be(HttpStatusCode.OK);
        served.Content.Headers.ContentType!.MediaType.Should().Be("image/png");

        // Employees cannot overwrite an existing signature; only an admin can.
        (await employee.PostAsync("/api/me/signature", Form(Png, "again.png"))).StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Profile_masks_national_id()
    {
        var admin = await factory.AdminAsync();
        var (_, _, employee) = await factory.CreateEmployeeAsync(admin, "ABCDEFGH1234");

        var profile = await employee.GetFromJsonAsync<JsonElement>("/api/me/profile");

        profile.GetProperty("maskedNationalId").GetString().Should().Be("********1234");
    }
}
