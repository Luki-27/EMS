# Seed data

Seeding is code-driven (`backend/EmployeeManagement.Infrastructure/Persistence/DatabaseSeeder.cs`) and idempotent.

| What | When | Source |
|---|---|---|
| Roles `Admin`, `Employee` | always (with `Database:MigrateOnStartup=true`) | code |
| First admin account | only if `Seed:AdminEmail` and `Seed:AdminPassword` are set | configuration / environment variables |
| 3 demo employees | only if `Seed:DemoData=true` | `appsettings.Development.json` |

Production: set `Seed__AdminEmail` / `Seed__AdminPassword` once for the first start, log in, change the password, then remove the variables.
