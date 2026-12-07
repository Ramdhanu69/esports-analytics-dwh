# Imports, Warehouse/OLAP, Exports, Settings, Help, Login

## Imports (`/imports`) — administrator only
Four-step wizard **Upload → Validate → Preview → Commit**. Top shows pipeline status and recent jobs. A file selection area with size/content-type/limit help, upload progress from real transport, validation report with accepted/rejected sample and line-specific errors, preview diff, then confirmation showing impact. Commit creates idempotent server job and polling with backoff; show job ID, progress, success/failure/retry/cancel where backend supports. Avoid claiming completion from a client toast only. Keep rejected raw contents safe and never leak parser traces.

## Warehouse (`/warehouse`)
Admin/analyst diagnostic layout: schema explorer (six dimensions and two fact tables, conformed dimensions), lineage flow from staging to facts to MVs, partition status and dates, view refresh status and real measurements; safe read-only OLAP examples (roll-up, drill-down, slice, dice, cube, pivot), actual execution-plan examples and benchmark results from real test runs. No generic unrestricted SQL console exposed to customers. Copy/download validated query templates if role authorized. Synthetic/customer provenance clearly shown. Do not expose DB passwords or raw query internals to general viewer.

## API & exports (`/exports`)
Role-appropriate list of exportable datasets with filters, expected row count/size preview, format, request state, generation result and download link. Server must bound rows and prevent CSV formula injection. API docs link only where enabled and protected; avoid displaying credentials. Disabled unavailable exports explained, not dead links.

## Settings/Admin (`/settings`, `/admin`)
Account: profile, session expiry, password change, timezone preference, reduced motion, table density, sign out. Admin: user roles, activation/deactivation, audit feed, source/refresh history, operational health. Each write must confirm persisted server state and show an audit reference. **Never** place permanent DB secrets in frontend bundle or browser localStorage.

## Help/About (`/help`)
Real glossary for rating, ADR, ACS limitations, rank tier vs leaderboard place, data freshness, sample sizes, anomaly signals, source attribution, academic project provenance. Shortcut guide. Accessibility help. Data rights caveats. Source is explicitly synthetic where appropriate.

## Sign-in (`/login`)
Simple quiet product panel, no dashboard behind blurred modal. Email/username and password properly labelled, show/hide controls, safe generic auth error, busy state, rate limit, password manager autocomplete, keyboard focus and screen reader announcements. Logout invalidates session; public redirect preserves safe return path. Forgot password only if backend supports, not a fake clickable text.
