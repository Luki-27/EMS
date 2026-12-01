# Employee Management & Attendance System

Role-based web app (Admin / Employee) for employee administration, daily check-in/check-out, weekly hours and signature management.

| Layer | Technology |
|---|---|
| Frontend | Angular 19, Angular Material (standalone components, signals, lazy routes) |
| Backend | ASP.NET Core **.NET 10** Web API, Clean Architecture |
| Database | SQL Server, EF Core 10 (migrations) |
| Auth | ASP.NET Core Identity, JWT access token + rotating refresh token (HttpOnly cookie) |
| Validation / Logging / Docs | FluentValidation, Serilog, built-in OpenAPI + Scalar UI |
| Tests | xUnit + FluentAssertions (real SQL Server for integration tests), Jasmine/Karma |

## Quick start (development)

Prerequisites: .NET 10 SDK, Node 20/22 + npm, SQL Server (default instance `localhost`, Windows auth) — see [installation guide](documentation/installation-guide.md) for other servers.

```bash
# 1. API  (creates/migrates the DB and seeds data on first run)
cd backend/EmployeeManagement.Api
dotnet run --launch-profile http          # http://localhost:5264, API docs at /docs

# 2. UI   (proxies /api to the API)
cd frontend/employee-management-ui
npm install
npm start                                 # http://localhost:4200
```

Development seed accounts (from `appsettings.Development.json` only — never used in production):

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin@12345` |
| Employee | `sara.hassan@example.com` (and 2 more) | `Employee@12345` |

Check-in only works between **07:30 and 09:00** business time (default zone `Africa/Cairo`). To demo outside that window, change `Attendance:WindowStart/WindowEnd` in `appsettings.Development.json`.

## Tests

```bash
cd backend && dotnet test        # 35 tests; integration tests use database EmployeeManagement_Tests
cd frontend/employee-management-ui && npm test
```
Integration tests need SQL Server; override with the `TEST_SQL_CONNECTION` environment variable.

## Documentation

- [Architecture](documentation/architecture.md) · [Database schema](documentation/database-schema.md) · [API guide](documentation/api-guide.md)
- [Installation & deployment](documentation/installation-guide.md) · [User guide](documentation/user-guide.md)
- [Security summary & known limitations](documentation/security-and-limitations.md) · [Screenshots](documentation/screenshots/README.md) · [Demo recording](documentation/recording/demo.webm) (5½ min, WebM; download to play)

## Business decisions (spec left these open)

| Topic | Decision |
|---|---|
| Working hours | Real check-in **and** check-out; `WorkedMinutes = checkout − checkin`. A day without check-out counts 0 minutes and is flagged "Missing check-out". |
| 9:00:00 AM boundary | **Inclusive** (09:00:00 accepted, 09:00:01 rejected). Configurable. |
| "Late" | Check-in after 08:30 (configurable `Attendance:LateAfter`). |
| Week | Monday–Sunday (configurable `Attendance:WeekStartsOn`). |
| Delete policy | Employees with attendance history cannot be deleted (409) — deactivate them instead. Others are deleted with their login. All audited. |
| Inactive employee | Cannot sign in and cannot check in. |
| Employee signature | An employee may supply a signature only if none is on file; only an admin can replace it. |
| National ID | Unique, stored as entered (upper-cased), masked everywhere except the admin edit screen; masked in audit data. |
