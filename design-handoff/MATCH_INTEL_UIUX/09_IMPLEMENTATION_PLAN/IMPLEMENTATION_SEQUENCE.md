# 14-phase UI/UX build plan for the existing V3 product

This is an implementation specification for Antigravity, **not a claim that any phase has already been executed**. Each phase follows PLAN → IMPLEMENT → UNIT → API INTEGRATION → REAL BROWSER → RESPONSIVE/VISUAL → A11Y → PERF IF RELEVANT → REGRESSION → EVIDENCE → FREEZE. Do not claim a gate passed without executing it.

| Phase | Work / mandatory deliverable | Exit gate |
|---:|---|---|
| 00 | Inventory existing V3 Next.js+FastAPI code/routes/tests; inspect screenshot, archive baseline render and git status | baseline tests & screenshots recorded; unrelated files protected |
| 01 | Tokens, CSS variables, typography, SVG icon set, spacing, radius, shadows, component gallery | contrast passes on target pairs; variables reused |
| 02 | AppShell: rail, header, global search, game/date scope, permissions, responsive drawers | focus/keyboard/scopes/sidebar state tested across sizes |
| 03 | Player hero, tabs, KPI metrics + real API adapters | screenshot silhouette close; source-qualified data only |
| 04 | Rating chart, accessible data table, time range, chart interactions | real chronological points, correct unit/sample, reduced motion |
| 05 | Role/metrics, map, rank history, recent form and match table/drawer | historical intervals correct; no fabricated radar or ACS |
| 06 | Independent screenshot-fidelity review of Player Profile 1672×941 + mobile | fix actual visual defects and run E2E actions |
| 07 | Overview, Leaderboards, Players directory | all controls functional, pagination, truthful totals |
| 08 | Team directories/compare, tournaments, H2H/map views | match grain count, valid filters, drilldown/back |
| 09 | Time Analysis, Integrity list/detail and reviewer workflow | rollup correctness, no guilt claims, audited write auth |
| 10 | Imports, Warehouse/OLAP, Exports/API, Admin/Settings, Help/Login | durable jobs, safe bounds, all user roles/states |
| 11 | Fine-grain motion, page transitions, mobile information hierarchy, chart perf | 360–1920 coverage; no overflow; reduced motion tested |
| 12 | Full Playwright E2E, axe WCAG checks, browser testing, perf traces, screenshot matrix | each acceptance criterion pass or exact blocker; no silent skipped tests |
| 13 | Independent cross-page visual critique, fix discrepancies, final security/regression, documentation, release handoff | final evidence + measured metrics + clearly honest ready/not-ready assessment |

## Work ordering
Do NOT spend a phase recreating backend from scratch. Prioritize the existing complete project. Avoid adding an unsupported feature merely because the mockup depicts it: first determine API, source and rights. If absent, show N/A/disable/hide with explanation and document.

## Regeneration / no-regression rule
Before changing any working route: save baseline test logs and screenshot. After change: run route-specific tests, cross-route shared component regression, and API contract tests. A visual refinement that breaks authorization, sort, data grain, dates or audit is a regression. Do not freeze until fixed.

## Completion and release terminology
Use **`TESTED RELEASE CANDIDATE`** only after executing all necessary tests; use **`NOT CUSTOMER READY`** if real blockers remain. 100% error-free is not a valid guarantee. Report actual verification and known residual risk.
