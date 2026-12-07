# Senior designer visual critique & QA evidence protocol

## Prepare comparison
Use `10_REFERENCE_IMAGES/PLAYER_PROFILE_ORIGINAL_USER_REFERENCE.png` at its native 1672×941 as visual target. Seed only source-labelled synthetic demo data through legitimate backend, NOT client constants. Capture screenshot from actual app at same viewport and default zoom. Compare the *composition*, not the artificial sample values or proprietary photos.

## Inspect in this order
1. **Macro silhouette:** sidebar+header dimensions; hero+tabs; six-KPI strip; 1 large + 2 small first-chart row; 3 supporting modules; match history. The page should feel like source screenshot within 1 second of seeing it.
2. **Hierarchy:** page name/profile stands out; rating history is dominant; data grid density; secondary cards subordinate; no sidebar overweight.
3. **Alignment:** panel edges; consistent gutters; labels/numerals align; radius and strokes consistent; legends do not obstruct plots.
4. **Typography:** readable at 100% and 200%; proper uppercase use; numeric tabular forms; no clipped ellipsis hiding essential identifiers.
5. **Colors:** accent teal used for active/interactive; green/red for outcomes; avoid purple/glow creep. Contrast tested.
6. **Motion:** hover, popover, tab, sidebar, chart loading and dialogs feel prompt, composed, never bouncy.
7. **Truth:** data source/time visible; one granularity per view; correct metric formula; meaningful missing data; no borrowed assets or fake verified icons.
8. **Mobile:** main question/action reachable without desktop UI shrinking. Test long tags, extremely large values, long team names, no portrait, all-negative outcomes.

## Screenshot set required from actual product
Screenshots at 1366×768 and 390×844 for: Overview, Leaderboards, Players Directory, Player Profile, Teams, Team Comparison, Tournaments, Time Analysis, Integrity Alerts, Integrity Case, Imports, Warehouse, Exports, Settings, Admin, Help and Login (where route exists). Additional Player Profile at **1672×941**. Include at least one documented error, loading, empty, stale, permission denied, long-table, reviewer submitted, importer invalid data and reduced-motion screenshot. Store under `evidence/uiux/{route}/{viewport}-{state}.png` with no secrets.

## Dead control audit
Inspect all visible clickable-looking elements; record label → pointer interaction → actual endpoint/result → keyboard route → error state. If action is not supported, remove affordance or mark disabled with descriptive reason. A `Watchlist` button with no persistence is a bug. A fancy `Run OLAP` button with no server execution is a bug. A live badge on static simulated data is a bug.

## Debug policy
Capture console error, network request ID, failing screenshot, expected/actual and git commit. Fix the cause, rerun that test + full impacted regression. No screenshot-only hiding of content, no if-test conditional styling, no skipping test failures.

## Visual scorecard (internal only)
0–5 each: hierarchy, type, grid, chart clarity, table readability, nav, states, responsive, accessibility, fidelity, performance smoothness, content truth. **Do not treat a numerical score as a substitute for real acceptance tests.**
