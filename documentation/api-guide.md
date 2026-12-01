# API guide

Interactive docs: run the API in Development and open **`/docs`** (Scalar UI) or **`/openapi/v1.json`**. Set `OpenApi:Enabled=true` to expose them elsewhere.

Authentication: `POST /api/auth/login` returns `{ accessToken, expiresAtUtc, user, businessTimeZone }` and sets an HttpOnly `refresh_token` cookie (path `/api/auth`). Send `Authorization: Bearer <accessToken>` on every other call. Errors use RFC 9457 problem details (`400` validation with an `errors` map, `401`, `403`, `404`, `409`, `429`).

| Method & path | Role | Notes |
|---|---|---|
| `POST /api/auth/login` | public | rate-limited; account locks after 5 failures for 15 min |
| `POST /api/auth/refresh-token` | cookie | rotates the refresh token; replaying an old one revokes all sessions |
| `POST /api/auth/logout` | public | revokes refresh token |
| `POST /api/auth/change-password` | any | signs out other sessions |
| `GET /api/employees` | Admin | `search, isActive, sortBy(employeeNumber\|firstName\|lastName\|dateOfBirth\|isActive), descending, page, pageSize` |
| `GET/POST/PUT/DELETE /api/employees[/{id}]` | Admin | PUT takes `rowVersion` for optimistic concurrency |
| `PATCH /api/employees/{id}/status` | Admin | `{ "isActive": bool }` |
| `POST /api/employees/{id}/reset-password` | Admin | `{ "newPassword" }` |
| `POST/GET /api/employees/{id}/signature` | Admin | multipart field `file` (PNG/JPEG ≤ 512 KB) |
| `GET /api/me/profile` | any | masked National ID, calculated age |
| `GET /api/me/attendance?weekOf=` | any | current (or given) week + total minutes |
| `POST/GET /api/me/signature` | any | employee id comes from the JWT only |
| `POST /api/attendance/check-in` / `check-out` | any | server time, business zone; rate-limited |
| `GET /api/attendance/today` | any | today's record, server time, window |
| `GET /api/attendance/history` | any | `from,to,employeeId,status,page,pageSize`; employees are always scoped to themselves |
| `GET /api/attendance/weekly-summary?weekOf=` | any | admin: all employees; employee: own row |
| `GET /api/attendance/export` | Admin | CSV (formula-injection safe) |
| `GET /api/dashboard` | Admin | active, checked-in, not checked-in, late, week records, avg weekly hours |
| `GET /api/audit-logs` | Admin | paged, newest first |
| `GET /health` | public | liveness |

Status filter values for history/export: `Present`, `Late`, `MissingCheckOut`.

Check-in messages (exact): "You have already checked in today." (409) · "Check-in is allowed only between 7:30 AM and 9:00 AM." (400) · "Your account is inactive. Please contact the administrator." (403).
