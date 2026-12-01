# Security summary

| Control | Implementation |
|---|---|
| Passwords | ASP.NET Core Identity hasher; policy ≥ 8 chars with upper/lower/digit/symbol |
| Sessions | 15-min JWT in memory (never localStorage) + 7-day refresh token in an HttpOnly, SameSite=Strict cookie scoped to `/api/auth`; stored hashed, rotated on use, reuse revokes all sessions |
| Lockout | 5 failed attempts → 15 min |
| Authorization | Fallback policy requires authentication everywhere; `[Authorize(Roles="Admin")]` on admin controllers; self-service takes the employee id from the JWT; attendance history is forced to the caller for non-admins |
| Rate limiting | Login/refresh and check-in/out: 10 requests/min (per IP / per user) |
| Transport | HSTS + HTTPS redirect in production; CORS restricted to configured origins |
| Input | FluentValidation server-side + Angular validators; EF Core parameterised queries |
| Uploads | extension + size + magic-byte check, random server file names, stored outside web root, served only through authenticated endpoints, path-traversal guard |
| Data protection | National ID masked in lists/profile/audit data; secrets from env vars / user-secrets; no credentials in source |
| Integrity | unique indexes, `RowVersion` concurrency, check constraint, restrictive FKs |
| Audit | employee create/update/status/delete, signature, password reset |
| CSV export | cells beginning with `= + - @` are neutralised |

# Known limitations
- **Not verified:** Docker Compose build/run. The UI was checked in a desktop browser, with phone layouts in a 390 px viewport, not on physical devices.
- The [demo recording](recording/demo.webm) has on-screen captions and no voice-over. Its successful and duplicate check-ins use a temporary all-day window, which the captions state.
- Attendance *corrections* by admin are not implemented (spec lists them only as an audit example).
- Export is CSV only (no .xlsx). "Trends" are covered by the weekly summary, there are no charts.
- Employees cannot edit their own profile; only an admin replaces an existing signature.
- Public account recovery ("forgot password") does not exist; an admin resets passwords.
- Signature files live on local disk/volume; use shared storage if the API is scaled out.
- Rate limiting is in-memory per instance.
- Business time zone is one global setting; no per-employee schedules, holidays or weekends.
- Deleting an employee runs account deletion and employee deletion as separate steps (not one transaction).
