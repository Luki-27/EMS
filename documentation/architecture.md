# Architecture

Clean Architecture; dependencies point inward and are enforced by project references.

```mermaid
flowchart LR
  UI[Angular SPA] -->|HTTPS + Bearer JWT| API
  subgraph Backend
    API[Api<br/>controllers, auth, rate limiting] --> APP[Application<br/>use-case services, validators, DTOs]
    API --> INF
    INF[Infrastructure<br/>EF Core, Identity, JWT, file storage] --> APP
    APP --> DOM[Domain<br/>entities, rules, Result]
  end
  INF --> DB[(SQL Server)]
  INF --> FS[(Signature files)]
```

| Project | Responsibility |
|---|---|
| `Domain` | `Employee`, `AttendanceRecord` (check-in window, late, checkout, worked minutes), `AuditLog`, `Result/Error`. No dependencies. |
| `Application` | `EmployeeService`, `AttendanceService`, `AuditLogService`, FluentValidation validators, `SignatureFileValidator`, `BusinessClock` (server time → business zone). Talks to the DB through `IAppDbContext`, to Identity through `IIdentityService`. |
| `Infrastructure` | `AppDbContext` (+ Identity tables), migrations, `AuthService` (JWT/refresh rotation), `IdentityService`, `SignatureStorage`, seeding. |
| `Api` | Thin controllers → services; `Result` → RFC 9457 problem details; JWT, CORS, rate limiting, Serilog, OpenAPI. |

Key design choices
- **No MediatR / generic repositories**: a service per feature area over `IAppDbContext` keeps the code small.
- **Rules live in the domain** (`AttendanceRecord.CheckIn`) so they are unit-testable without a database or clock.
- **One clock**: `TimeProvider` is used for issuing/validating tokens and for check-in; tests substitute it.
- **Duplicate check-ins** are prevented twice: an application check and the unique index `UX_Attendance_Employee_Date` (the index wins races).
- **Optimistic concurrency** via `RowVersion` on employees (the edit form sends the version it loaded).
- **Audit entries are staged in the same `SaveChanges`** as the change they describe, so they commit atomically.
