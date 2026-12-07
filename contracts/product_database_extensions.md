# Operational PostgreSQL contract — product-only schema in addition to academic DWH

All tables live in schema `app` unless explicitly documented. Generate real versioned SQL migrations (upgrades preserve data). For every object below specify primary key, FK, indexes, constraints, retention and RBAC privileges. Never directly mutate the academic fact schema for user accounts.

- `app.user_account`: UUID PK, normalized unique username/email (where collected), argon2id password hash, role enum viewer/analyst/reviewer/admin, active boolean, password_changed_at, created_at; no plain password, no default seed login.
- `app.session`: opaque random session *hash* PK, user FK, created_at, expires_at, last_seen_at, revoked_at, metadata minimal; purge expired sessions.
- `app.audit_log`: append-only UUID ID, created_utc, user id, action, object domain/id, result, request ID, sanitized metadata; prevent application role update/delete.
- `app.import_job`: UUID PK, requested_by, origin, state enum, file_digest, schema_version, file name sanitized, submitted_utc, updated_utc, allowed size/max rows, counts, error summary.
- `app.import_error`: import job FK, row number, field, rule, safe snippet, severity.
- `app.source_catalog`: immutable source ID, type SYNTHETIC_DEMO/CUSTOMER_IMPORT, license assertion, importer, created, date coverage, status and data isolation reference.
- `app.refresh_run`: view name, attempt time, completed time, status, error sanitized, input batch ID, number rows; freshness displayed from this table, not wall-clock NOW().
- `app.job_lock`: optional advisory transactional lock/checkpoint mechanism to serialize conflicting import/refresh operations.
- `app.app_settings`: validated flags and retention settings, do not store plaintext secrets.
- `app.password_reset_credential` or equivalent time-limited one-time server-side challenge if credential reset needs user-facing flow; no email dependency mandatory.

**Migrations:** require unique constraints for invariant fields, FK cascade/deletion rules that preserve security audit, access indexes, transactions and migration rollback/restore procedures. Secure audit log against accidental mutation; consider database role and trigger. `app_user` read-only metadata except authorized write functions, separate `app_migrate` role; no public DB grants. Password secrets never appear in SQL sample docs/tests. Integrity tests include cascade, concurrency, invalid state transitions, session expiration, account deactivation, and permissions.
