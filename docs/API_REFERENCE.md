# MATCH/INTEL — REST API Reference (v1)

Tactical Intelligence for Esports — Single-Organization Release API Specification.

## Base URL
```
http://localhost:8000/api/v1
```
(When running behind Next.js reverse proxy: `http://localhost:3000/api/v1`)

## Authentication & Security
- **Authentication:** Server-side cryptographic session token in `matchintel_session` HTTP-Only cookie.
- **CSRF Protection:** Double-submit cookie with `matchintel_csrf` cookie and matching `X-CSRF-Token` HTTP header on all state-mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Standard Envelopes:**
  - Success responses return `{ "data": ..., "meta": { "data_origin": "...", "refreshed_at": "...", "request_id": "..." } }`.
  - Error responses return `{ "error": { "code": "...", "message": "...", "request_id": "..." } }`.

---

## 1. Authentication Endpoints

### `POST /auth/login`
Authenticates a user principal and establishes session cookies.
- **Body:** `{ "username": "admin_demo", "password": "DemoSecurePass2026!" }`
- **Response (200):** User profile object. Sets `matchintel_session` and `matchintel_csrf` cookies.

### `POST /auth/logout`
Revokes the caller's active session token in `app.session`.
- **Headers:** `X-CSRF-Token: <token>`
- **Response (200):** Clears session cookies.

### `GET /auth/me`
Retrieves the authenticated principal's session identity.
- **Response (200):** `{ "user_id": "...", "username": "...", "role": "admin|reviewer|analyst|viewer" }`

---

## 2. Analytics Endpoints

### `GET /overview`
Returns high-level conformed warehouse KPIs.
- **Parameters:** `game_id` (optional), `from` (optional), `to` (optional).
- **Response (200):** Total matches, duration hours, player counts, open alerts, top winning team.

### `GET /leaderboard`
Returns paginated, ranked player performance from materialized view `mv_leaderboard`.
- **Parameters:** `game_id`, `role`, `tier`, `min_matches` (default 1), `sort` (default `rank_points`), `page` (default 1), `page_size` (1-100).
- **Response (200):** Paginated player leaderboard entries with K/D, headshot rates, and rank points.

### `GET /players/{id}`
Returns career statistics and dimension metadata for a given player key.
- **Response (200):** Player handle, country, primary role, tier, points, career K/D/A.

### `GET /players/{id}/rank-as-of`
Point-in-time temporal rank lookup from `player_rank_history`.
- **Parameters:** `at=YYYY-MM-DD`
- **Response (200):** `{ "as_of": "2025-06-01", "rank_tier": "Gold", "rank_points": 1420 }`

### `GET /players/{id}/rating-trend`
Calculates chronological moving average rating form.
- **Parameters:** `window=10` (default 10)
- **Response (200):** Array of `{ "match_id": 101, "match_rating": 1.25, "moving_avg_rating": 1.18 }`.

### `GET /teams/compare`
Head-to-head comparison between two teams.
- **Parameters:** `team_a=1`, `team_b=2`.
- **Response (200):** Summary of H2H matches, win counts, and map win rate distributions.

### `GET /tournaments/{id}/stages`
Drill-down into tournament stages (Group Stage, Playoffs, Finals).
- **Response (200):** List of stages with match volumes and timestamps.

### `GET /time-analysis`
Temporal volume and performance aggregation.
- **Parameters:** `bucket=day|week|month|quarter|year`.
- **Response (200):** Time buckets with match count, win rate, and average rating.

---

## 3. Operational & Integrity Endpoints

### `GET /alerts`
Lists anti-cheat integrity anomalies from `suspicious_activity_log`.
- **Permissions:** Reviewer or Admin.
- **Response (200):** Alert items with reason codes, headshot ratios, and review status.

### `PATCH /alerts/{id}`
Reviews and annotates an anomaly detection alert.
- **Permissions:** Reviewer or Admin.
- **Body:** `{ "status": "REVIEWED", "note": "False positive verified via demo VOD" }`
- **Headers:** `X-CSRF-Token`

### `GET /exports/{domain}`
Streams authorized CSV data (`players`, `teams`, `matches`).
- **Permissions:** Analyst, Reviewer, or Admin. Viewer forbidden.
- **Defense:** Automatically prefixes formula injection characters (`=`, `+`, `-`, `@`) with `'`.

### `GET /health/live` & `GET /health/ready`
Operational health probes for load balancers and orchestrators.
- **Response (200):** `{ "status": "ok" }` and `{ "status": "ready", "database": "connected" }`.
