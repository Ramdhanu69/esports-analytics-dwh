# UI/UX acceptance / evidence program — 252 specified checks

**Important:** these are designed acceptance cases, not results. The presence of an entry in the matrix must never be reported as a passing test. The academic/project V3 QA gates are additional; do not conflate them with these UI cases.

## Execution rules

- Priorities: P0 (release blocking) and P1 (must test; failure requires fix or documented release blocker). Use exact screenshot + browser assertions + API/DB evidence as indicated.
- Follow `09_IMPLEMENTATION_PLAN/IMPLEMENTATION_SEQUENCE.md`; test at phase completion and after integrated changes.
- Use **actual project repo**, seeded synthetic database (clearly labeled), real backend route, real browser. Network interception is allowed for failure-state testing only, never to pass live integration without a backend.
- Capture all tested viewports, but prioritize distinct visible states. Naming convention: `reports/uiux/screenshots/{route}_{state}_{width}x{height}.png`.
- A failing case requires a reproducible bug ticket with route, user/role, input/expected/actual, screenshot/video, console logs and commit hash. Fix → re-run case → regression suite. Never delete or weaken the case just to obtain green.
- Screenshots of the offline prototype are *design reference*, not evidence of product correctness.

## Report files Antigravity must create in the real repo

`reports/uiux/run_results.csv` with `id,status,commit,environment,executed_at,duration_ms,evidence_path,notes`; `reports/uiux/coverage_by_route.md`; `reports/uiux/visual_diff_log.md`; `reports/uiux/axe_results.json`; `reports/uiux/performance.json`; `reports/uiux/permissions_audit.md`; `docs/uiux-release-readiness.md` and `docs/uiux-implementation-ledger.md`.

## Release gate

All P0 tests must be actually executed and pass. Every P1 failure must be corrected or treated as a release blocker when it affects important customer work. No skipped permission/audit/security checks can be marked green. Independently verify with reviewer/QA pass and production build. Shipping status is `NOT CUSTOMER READY` while material failures remain; even a passing release candidate is not a promise of absolute zero bugs.

## Counts

**252 explicitly specified UI/UX acceptance cases**, in addition to the earlier V3 academic/product QA requirements. Each case has a distinct ID, precondition, action, observable expected behavior and evidence type. These tests are not run yet.
