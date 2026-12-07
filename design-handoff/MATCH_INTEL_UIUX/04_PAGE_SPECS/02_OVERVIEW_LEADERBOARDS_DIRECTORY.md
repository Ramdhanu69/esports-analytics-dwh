# Overview, Leaderboards and Player Directory

## Overview (`/overview`)
**Visual:** same shell and graphite/teal tokens as Player Profile. Heading `Overview` + selected game/time/source. Four to six *actual* KPIs without fake microtrend arrows: distinct matches, active players, teams, tournaments, recorded performance rows, needs-review alerts. Large central Performance Trend line graph with real units and aggregated bins. Game distribution donut only when multi-game scope; otherwise replace with map/game-specific distribution to avoid a one-slice chart. Below, top teams leaderboard and recent valid data events. Do not include fictitious live events, tier badges or AI advice. Use an appropriately restrained wide optional photo only if rights cleared and it does not crowd the viewport.

**Interactions:** clicking a KPI opens corresponding correctly filtered route; date/game selectors update all active widgets; trend tabs change SQL metric, chart/unit/axis and caption; team row opens team detail; activity rows open actual match/alert/import job. Export creates the actual requested view. Show `no events`, `not configured`, stale and offline states. Chart point tooltip includes period and n. Loading panels use exact final dimensions. **Gate:** metric totals reconcile to backend SQL at given filters.

## Leaderboards (`/leaderboards`)
**Visual:** screenshot's premium dense data table with 1–10 highlighted rankings, player identity/avatar fallback, team, matches, composite rating, win rate, K/D, ADR and 30-day change only if actual valid data. Segmented `Players / Teams / Maps` tabs; filters game, region, team, role, date, min-matches and search; sorting; 25-row pages; export. Distinguish `per-game rating leaderboard` from historical rank tier. Minimum threshold default 50 matches as source spec; user may explicitly change, displayed on screen. Top three positions can have understated typography/border, not 3D gold medals.

**Interactions:** table sort toggles with aria-sort, stable tiebreak by player key, URL-encoded filters, Apply or debounced changes, click player to profile, pagination both ways, reset filters, CSV export. If a materialized view cannot serve chosen filters, API must query correct segmented data, not silently ignore filters. Display n per entry; no ranking for n=0; stale MV status must be visible.

## Player Directory (`/players`)
Searchable list/grid of players with team, supported game, role, performance highlights and profile link. Use server search with cancellation after ~250ms, 25–50 bounded rows, accessible suggestions. Filters: team, role, game, country when source supports. Search `zero results` is a meaningful state with a clear filter reset. A search result must not have 'verified' unless backend stores a verified assertion. Selection opens profile and preserves filter context for browser back.

## Tests
- Correct sample count and n≥min_matches threshold; change min matches updates ranks.
- Sort toggles ascending/descending and preserves tiebreak determinism.
- Region/game/role filters change actual API data and URL, not only CSS.
- Negative/empty/future date yields explanatory no-data rather than false zero trend.
- API failure never displays screenshot demo numbers.
- 390px table uses accessible horizontal scroll with sticky identity; 1366px retains adequate column widths.
