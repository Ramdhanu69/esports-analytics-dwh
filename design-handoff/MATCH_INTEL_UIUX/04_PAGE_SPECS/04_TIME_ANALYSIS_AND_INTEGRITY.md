# Time Analysis and Integrity Investigation

## Time analysis (`/time-analysis`)
Editorial analytical workbench: strong main time-series chart with toggle Day/Week/Month/Quarter/Year (same timezone), secondary weekend/weekday split, roll-up table, heatmap/pivot and query provenance. Date range applied once and shared by all widgets. `CUBE`, `ROLLUP`, and drill-down demonstrable in academic view with actual SQL and labels. Grouping must not introduce duplicated rollup totals by naïve double count.

**Interactions:** select granularity → chart ticks, grouped counts, labels and export update; click bar → drill down one level and reflect URL/breadcrumb; keyboard/table alternative for each chart; compare time periods only with consistent window definitions. UTC by default with timezone text; `[from,to)` boundaries. Empty time bucket may be zero only if complete source coverage is known. `No observations` different from `0% win`.

## Integrity alerts (`/integrity`)
The screenshot's visual language but with a calmer, audit-first tone. List of anomaly signals (review state, severity, player, match, reason, timestamp, sample) with filter by status/severity/game. A count badge can say `27 open` only when API actually returns 27. Every signal called **statistical anomaly, not proof of cheating**.

### Case detail (`/integrity/[id]`)
Header: case ID, player, source, match context, created time, actual status. Left: observed signals and raw evidence; center: player-vs-baseline charts with n and timeframe; right: review actions. Lower: immutable audit timeline, supporting match detail, data limitations. A prominent notice states statistical patterns require human review. Avoid invented 0–100 risk score or model-confidence claim if backend has no model. Prefer `Signal count`, `Review priority` driven by existing rules; if scoring is implemented, version its formula and show evidence.

**Review:** only reviewer/admin may `Escalate`, `Dismiss as inconclusive`, `Keep under review` with rationale; no automatic cheater label/ban. Confirm dialog displays consequence. Click submit → disabled pending, idempotency key, server 200/201/409 handling; resulting audit ID must be fetched and rendered. Unauthorized viewers have a visible explanatory read-only state, not misleading enabled-looking controls. Reviewer-specific workflow must preserve previous decisions.

## Tests
Historical rank as-of dates use inclusive valid_from and exclusive valid_to; no overlapping intervals; empty dates show no record. Alerts triggered from actual records; case reason and source match backend; reviewer submit persists; duplicate submits are idempotent; conflicting updates explain server state; viewer cannot modify; exports redact data appropriately.
