# Database schema

```mermaid
erDiagram
  Users ||--o{ UserRoles : has
  Roles ||--o{ UserRoles : has
  Users }o--o| Employees : "EmployeeId (unique)"
  Employees ||--o{ AttendanceRecords : has
  Users ||--o{ RefreshTokens : owns
  Users ||--o{ AuditLogs : performs
  Employees {
    guid EmployeeId PK
    string EmployeeNumber UK
    string FirstName
    string LastName
    string PhoneNumber
    string NationalId UK
    date DateOfBirth
    string SignaturePath
    bool IsActive
    datetime2 CreatedAtUtc
    guid CreatedByUserId
    datetime2 UpdatedAtUtc
    guid UpdatedByUserId
    rowversion RowVersion
  }
  AttendanceRecords {
    guid AttendanceId PK
    guid EmployeeId FK
    date AttendanceDate
    datetime2 CheckInAtUtc
    datetime2 CheckOutAtUtc
    int WorkedMinutes
    string Status
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    rowversion RowVersion
  }
  Users { guid UserId PK  string UserName  string Email  string PasswordHash  guid EmployeeId FK  bool IsActive  datetime2 CreatedAtUtc  datetime2 LastLoginAtUtc }
  Roles { guid RoleId PK  string RoleName }
  UserRoles { guid UserId FK  guid RoleId FK }
  RefreshTokens { guid Id PK  guid UserId FK  string TokenHash UK  datetime2 ExpiresAtUtc  datetime2 RevokedAtUtc }
  AuditLogs { guid AuditLogId PK  guid UserId  string Action  string EntityName  string EntityId  string OldValues  string NewValues  string IpAddress  datetime2 CreatedAtUtc }
```

Constraints worth knowing
- `UX_Attendance_Employee_Date` — unique `(EmployeeId, AttendanceDate)`; final defence against concurrent duplicate check-ins.
- Unique `Employees.NationalId` and `Employees.EmployeeNumber`; check `DateOfBirth >= 1900-01-01`.
- Unique filtered index on `Users.EmployeeId`; FKs to `Employees` are `RESTRICT`, so history cannot be orphaned.
- Age is **not stored**; it is calculated from `DateOfBirth`.
- Refresh tokens are stored as SHA-256 hashes.

Migrations: `backend/EmployeeManagement.Infrastructure/Persistence/Migrations`. An idempotent SQL script is in `database/migrations/001_initial_schema.sql`
(regenerate with `dotnet tool run dotnet-ef migrations script --idempotent ...`, see the installation guide).
