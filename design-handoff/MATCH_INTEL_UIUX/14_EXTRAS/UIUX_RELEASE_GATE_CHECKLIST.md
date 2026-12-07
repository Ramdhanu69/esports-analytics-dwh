# Release gate checklist for an actual customer-facing build

This checklist is a **release contract**, not certification that the app is ready. Fill with PASS/FAIL/BLOCKED, commit hash, exact test output and evidence locations.

## Mandatory blocking gates

1. Correct production build completes without typecheck/lint/console errors; no hidden runtime errors in tested flows.
2. V3 database/ETL/OLAP/temporal/anti-cheat tests and product API/auth/audit tests pass against actual running services.
3. All P0 rows in `13_ACCEPTANCE_AND_EVIDENCE/UIUX_ACCEPTANCE_MATRIX.csv` executed and pass; all material P1 issues resolved.
4. No unsupported metrics, hardcoded player values, invented game status, unauthorized use of portraits/trademarks, fabricated leaderboard positions or fabricated risk confidence.
5. User is able to complete top journeys on desktop and phone: search→profile→match; filter→leaderboard→player; compare teams→maps; alert→review authorized; import→validate→commit admin; export authorized.
6. Distinct responsive screenshot proof for 390×844, 768×1024, 1366×768, 1440×900, 1672×941, 1920×1080. No page-level overflow; table regions may scroll with clearly labeled accessibility.
7. WCAG 2.2 AA scope satisfied to extent applicable and independently tested with axe/manual keyboard, plus screen-reader smoke and prefers-reduced-motion.
8. P0 failure paths (401,403,404,409,429,500, offline, partial data, stale data and expired session) verified.
9. Role boundary protections remain server-enforced; no hidden action accessible via direct API call.
10. Performance measurements captured from a reproducible device/browser/network profile. No hardcoded '60fps guaranteed' or 'zero errors' assertion.
11. Final code, docs, screenshot evidence, logs, asset provenance and release notes present. Zero unresolved security/critical defects.

## Final decision

- PASS with real evidence → describe as a **tested release candidate**, followed by appropriate staging/pilot validation.
- Any missing mandatory evidence or critical defect → **NOT CUSTOMER READY**; include exact failures and what remains.

Production readiness cannot be guaranteed by a written prompt or static preview; it must be demonstrated on the built software.
