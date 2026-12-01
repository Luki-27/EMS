# Installation, configuration & deployment

## Prerequisites
.NET 10 SDK · Node 20+/22 · SQL Server 2019+ (or Express/LocalDB, or the Docker image) · Chrome (for UI tests).

## Local development
1. **Database** – default connection string is `Server=localhost;Database=EmployeeManagement;Trusted_Connection=True;TrustServerCertificate=True`.
   Override via user-secrets or env var `ConnectionStrings__DefaultConnection` (SQL auth example: `Server=localhost;Database=EmployeeManagement;User Id=sa;Password=...;TrustServerCertificate=True`).
2. **API** – `cd backend/EmployeeManagement.Api && dotnet run --launch-profile http`. In Development `Database:MigrateOnStartup=true`, so migrations are applied and the seed data created automatically.
3. **UI** – `cd frontend/employee-management-ui && npm install && npm start` (`proxy.conf.json` forwards `/api` to `http://localhost:5264`).

### Migrations / seed data
```bash
# add a migration (from repo root)
dotnet tool restore
dotnet tool run dotnet-ef migrations add <Name> --project backend/EmployeeManagement.Infrastructure --startup-project backend/EmployeeManagement.Api --output-dir Persistence/Migrations
# apply manually
dotnet tool run dotnet-ef database update --project backend/EmployeeManagement.Infrastructure --startup-project backend/EmployeeManagement.Api
# or generate SQL for a DBA
dotnet tool run dotnet-ef migrations script --idempotent --project backend/EmployeeManagement.Infrastructure --startup-project backend/EmployeeManagement.Api --output database/migrations/001_initial_schema.sql
```
Seeding (`DatabaseSeeder`) creates roles and, **only when configured**, the first admin from `Seed:AdminEmail` / `Seed:AdminPassword` (no default password exists in code). Demo employees appear only if `Seed:DemoData=true` (Development). See `database/seed-data/README.md`.

## Configuration reference
| Key (env var form `A__B`) | Purpose | Default |
|---|---|---|
| `ConnectionStrings:DefaultConnection` | SQL Server | localhost, Windows auth |
| `Jwt:Key` | signing key, **≥ 32 chars, required** (app refuses to start otherwise) | – |
| `Jwt:AccessTokenMinutes` / `RefreshTokenDays` | token lifetimes | 15 / 7 |
| `Attendance:BusinessTimeZone` | IANA/Windows zone id | `Africa/Cairo` |
| `Attendance:WindowStart/WindowEnd/LateAfter/WeekStartsOn` | business rules | 07:30 / 09:00 / 08:30 / Monday |
| `Cors:AllowedOrigins` | array of allowed SPA origins (not needed behind the nginx proxy) | none |
| `Security:RequireHttps` | HSTS + HTTPS redirect | true (false in Development) |
| `Storage:SignaturesPath` | signature folder (keep outside web root, persist the volume) | `uploads/signatures` |
| `RateLimiting:PermitPerMinute` | login / check-in limiter | 10 |
| `Database:MigrateOnStartup` | apply migrations + seed at startup | false |
| `Seed:AdminEmail/AdminPassword` | first admin | – |

## Docker Compose
```bash
cp .env.example .env     # set real SA_PASSWORD, JWT_KEY, ADMIN_EMAIL, ADMIN_PASSWORD
docker compose up --build
# UI + API on http://localhost:8080
```
Compose files were written for this repo but **not executed on the author's machine (Docker was unavailable)** — run once and report problems.

## IIS / VM
`dotnet publish backend/EmployeeManagement.Api -c Release`, host with the ASP.NET Core Hosting Bundle (.NET 10), set the env vars above, and serve `ng build` output (`dist/employee-management-ui/browser`) from IIS with a rewrite rule sending unknown paths to `index.html` and `/api` reverse-proxied to the API (same origin keeps the SameSite=Strict refresh cookie working). Terminate TLS in IIS.
