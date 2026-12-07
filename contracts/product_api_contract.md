# Versioned HTTP API contract — implement fully and generate actual OpenAPI

## Global contract
Base `/api/v1`; HTTPS in public deployment. Single-org service. Cookie-backed opaque server sessions protected by CSRF. All authenticated calls include request ID; success envelope `{ "data": ..., "meta": { "data_origin": "SYNTHETIC_DEMO|CUSTOMER_IMPORT", "refreshed_at": "...", "request_id": "..." } }`; error envelope `{ "error": { "code": "VALIDATION_ERROR|UNAUTHORIZED|FORBIDDEN|NOT_FOUND|CONFLICT|RATE_LIMITED|SERVICE_UNAVAILABLE|INTERNAL_ERROR", "message": "safe user-facing text", "request_id": "..." } }`. No raw exception/SQL. Every documented path and pagination is implemented and independently tested with real DB and authorization.

## Session/auth (all auth paths rate limited)
- POST `/auth/login` `{username,password}` -> session cookie; role and minimal principal object. Uniform failure, no user enumeration.
- POST `/auth/logout` -> invalidate session and clear cookie.
- GET `/auth/me` -> current id/role/session expiry, 401 otherwise.
- POST `/auth/change-password` -> current password, new password, new-session rotation.
- POST `/admin/users` admin -> create role-bound user; no default global signup.
- GET `/admin/users?page=&page_size=` admin -> bounded users, no password hash.
- PATCH `/admin/users/{id}` admin -> activate/deactivate/change role; invalidates sessions on sensitive change.
- POST `/admin/users/{id}/reset-credential` admin -> safe one-time credential reset process; redact secret from logs.

## Health (only liveness is anonymous; readiness details sanitized)
GET `/health/live` public no secrets, GET `/health/ready` public simple status; GET `/admin/health/details` admin-only DB/worker/MV/backup age (no secrets). GET `/admin/metrics` authenticated admin-only or private network.

## Analytics (viewer+ unless stated)
- GET `/overview?game_id=&from=&to=` -> distinct matches/players/teams/tournaments/open alerts with metric contract.
- GET `/games`, `/maps?game_id=`, `/teams?game_id=`, `/tournaments?game_id=`, `/players?search=&game_id=&page=&page_size=` -> allowed entities.
- GET `/leaderboard?game_id=&role=&tier=&region=&from=&to=&min_matches=&sort=&page=&page_size=` -> accurately filtered results with rank and denominator.
- GET `/players/{player_id}?game_id=` -> profile aggregates and teams; 404 non-existent.
- GET `/players/{player_id}/matches?game_id=&from=&to=&page=&page_size=` -> ordered history.
- GET `/players/{player_id}/rating-trend?game_id=&from=&to=&window=10` -> chronological match ratings/form; deterministic tie-break.
- GET `/players/{player_id}/rank-as-of?game_id=&at=` -> rank tier/points with interval, NOT_FOUND before history.
- GET `/teams/compare?game_id=&team_a=&team_b=&from=&to=` -> validated distinct, game-match teams, sample sizes.
- GET `/teams/{team_id}/map-winrates?game_id=&from=&to=` -> match-grain per map.
- GET `/tournaments/{id}/stages`, `/tournaments/{id}/matches?stage=&page=&page_size=`, `/matches/{id}` -> stage/match detail, exactly correct participants.
- GET `/time-analysis?game_id=&from=&to=&bucket=day|week|month|quarter|year` -> roll-up semantics explicit.
- GET `/alerts?status=&game_id=&page=&page_size=` -> safe statistical alerts, never cheat convictions.
- GET `/alerts/{id}` -> signals and review audit.
- POST `/alerts/{id}/review` reviewer+ `{decision,note}` -> audit ID; idempotency key accepted, double-submit safe.
- GET `/exports/{domain}?filters...` analyst+ -> bounded, audited streaming CSV, formula injection protected, no freeform SQL.

## Admin data/import and ops
- POST `/admin/import-jobs` admin, streamed multipart, size/schema/license check -> job ID pending/ready.
- GET `/admin/import-jobs?page=&page_size=`, GET `/admin/import-jobs/{id}`, GET `/admin/import-jobs/{id}/errors` admin.
- POST `/admin/import-jobs/{id}/validate` -> preview without writes; POST `/admin/import-jobs/{id}/commit` -> idempotent async job; POST `/admin/import-jobs/{id}/cancel` -> safe cancel if allowed.
- POST `/admin/views/refresh` admin -> enqueue controlled refresh job; GET `/admin/views/status` -> actual refresh time and status.
- GET `/admin/audit?page=&page_size=` admin, immutable audit log with redacted metadata.

## Pagination/data validation
Default 25, max 100 rows (configurable bounded). API returns `page`, `page_size`, `total` and stable deterministic sort. Use ISO-8601 explicit offset UTC; if date-only is supported, document inclusive start/exclusive end. 400/422 invalid filter, 401 missing auth, 403 permission denied, 404 missing entity, 409 duplicate/unsafe state, 413 upload too big, 429 rate limited, 500 masked internal. Generate actual `openapi.json` and `docs/API_REFERENCE.md` from running app. Write contract tests for each path and representative edge case; no TODO endpoints in release.
