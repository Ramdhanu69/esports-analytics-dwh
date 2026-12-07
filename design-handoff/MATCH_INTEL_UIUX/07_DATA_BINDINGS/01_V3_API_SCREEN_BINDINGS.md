# Real API wiring — V3 compatibility and data provenance

This is an integration design contract, not proof that endpoints already exist. Read V3 `contracts/product_api_contract.md`, inspect actual FastAPI routes and OpenAPI, and adapt to the running implementation. Never invent a backend response. Use authenticated HTTP with CSRF where required. Central versioned client with typed validation and request IDs. Frontend cannot query PostgreSQL from browser.

## Screen → API endpoint mapping
| Screen / UI region | V3 endpoint / query | Correctness notes |
|---|---|---|
| Top games | `GET /api/v1/games` | authorized games; no hardcoded Valorant if absent |
| Global search | `GET /api/v1/players?search=...`, plus team endpoints | rate limit, debounce, sanitize |
| Overview KPIs | `GET /api/v1/overview?game_id=&from=&to=` | match counts from match fact, player/perf distinct |
| Leaderboard | `GET /api/v1/leaderboard?game_id=&role=&tier=&region=&from=&to=&min_matches=&sort=&page=&page_size=` | min_matches 50; correctly computed per-filter cohort |
| Player hero/metrics | `GET /api/v1/players/{player_id}?game_id=` | real identity and statistics with n |
| Player match table | `GET /api/v1/players/{player_id}/matches?game_id=&from=&to=&page=&page_size=` | paged, order by match_ts & ID |
| Rating history | `GET /api/v1/players/{player_id}/rating-trend?game_id=&from=&to=&window=10` | actual dates / rolling 10-match mean |
| Rank history/as-of | `GET /api/v1/players/{player_id}/rank-as-of?game_id=&at=` | tier and points at time `t`, not numeric leaderboard place |
| Team comparison | `GET /api/v1/teams/compare?game_id=&team_a=&team_b=&from=&to=` | per-match counting, not per-player rows |
| Map performance | `GET /api/v1/teams/{team_id}/map-winrates?game_id=&from=&to=` | per match; server may need player-map endpoint |
| Tournament detail | `GET /api/v1/tournaments/{id}/stages`, `/matches?stage=...` | validate stage and scope |
| Time analysis | `GET /api/v1/time-analysis?game_id=&from=&to=&bucket=` | coherent timezone/bucket boundaries |
| Integrity list/detail | `GET /api/v1/alerts`, `/alerts/{id}` | never client invent risk scores |
| Integrity review | `POST /api/v1/alerts/{id}/review` | Reviewer+; rationale, idempotency key, audit reference |
| Data import | `POST /api/v1/admin/import-jobs`, validate/commit, GET jobs | Admin only; durable job states |
| View refresh | `POST /api/v1/admin/views/refresh`, GET status | real job, no fake timer |
| Exports | `GET /api/v1/exports/{domain}` | rights, bounds, CSV injection controls |
| Session | `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` | inspect actual prefixes, auth cookies/CSRF |

## Missing endpoints/fields
The baseline ADBMS project includes player `kills, deaths, assists, headshots, damage, score, rounds_played, rating, is_mvp, result`; player dimensions carry `role`, and temporal history holds `rank_tier, rating_points, valid_from, valid_to`. It does NOT natively include `first blood success`, `clutch win rate`, `impact`, `survival percentile`, an official game ACS, shot-by-shot headshot accuracy, rank position or official player verification. The screenshot shows several of these. Rule: **N/A with reason**, or a versioned verified derived metric implemented in backend with source and tests. Do not calculate incompatible game-specific metrics from generic cross-game records.

## Consistency
- Every API success must include `data` and metadata with `data_origin`, `refreshed_at` (true server time) and `request_id` where V3 contract provides them.
- Source badges include `SYNTHETIC DEMO` or `CUSTOMER DATA`; never mix silently. If mixed, show persistent warning and explicit scope.
- Query keys include user/org auth scope, game, date, region, player/team and all filters. On auth change, clear cached private data.
- Use `AbortController` / query cancellation for rapid filter changes. Don't allow late response for old game to overwrite new game.
- Date-time boundaries use ISO-8601 UTC with explicit offsets. Display local timezone only as presentation and preserve precise as-of time.
- Honor min-match thresholds and RLS/RBAC; unavailable data are not zeros.
- `empty`: supported query with zero rows; `unauthorized`: permission; `error`: network or server; `loading`: in-flight; `stale`: source freshness warning.

## Frontend view model sketches
```ts
type Origin = 'SYNTHETIC_DEMO' | 'CUSTOMER_IMPORT' | 'MIXED';
type Metric = { value: number | null; unit: string; sample: number | null; source: Origin; observedAt: string | null; explanation?: string };
type TrendPoint = { atUtc: string; value: number | null; sample: number; unit: string };
type PlayerProfileVM = { id: string; tag: string; teamName: string | null; role: string | null; country: string | null; rating: Metric; winRate: Metric; kdRatio: Metric; adr: Metric; scorePerRound: Metric; matches: number; origin: Origin; refreshedAt: string };
```
This is an illustration; align final TS types with actual OpenAPI models, not the inverse.
