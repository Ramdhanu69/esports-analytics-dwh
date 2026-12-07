# Teams, Team Comparison, Tournaments

## Teams directory (`/teams`)
Compact performance-first rows with team name/logo fallback, game, matches, record, win rate, top maps, trend with n. Search and source-specific filters use server data. Select team opens team details and a clear `Compare` action. Roster displayed by actual fact-based team association over chosen period, not permanently from `dim_player` if player transfers. Source ambiguity shown rather than implied current roster.

## Team comparison (`/teams/compare?game_id=&a=&b=`)
**Layout:** two balanced team identity bands with center `VS`; under them a 2-column metric comparison (matches, win rate, rating, K/D if valid, ADR where applicable) and one shared time axis trend. Lower map win-rate heatmap per game, then H2H results if actual matches exist. Copy directional summary from actual formulas and show n. Use teal for team A, comparison purple/orange for team B, not good/bad coloring. Values keep one consistent scale. Empty/insufficient-sample warnings are first-class.

**Interactions:** choose game first; selecting team A filters valid B choices; swapping A/B preserves meaning; map cell filters H2H/detail to map; trend range controls; save/share export only if endpoint and rights exist. Invalid combinations show reason, no blank chart. Match win-rate calculations are **from match-grain fact** once per distinct match, never ten player-performance rows per match.

## Tournaments list/detail (`/tournaments`, `/tournaments/[id]`)
List table: tournament, game(s), tier, start/end, status derived from dates, match count and stage counts. Detail hierarchy: Tournament → Stage → Match; use compact breadcrumb and stage tabs, click match to participant/score drawer. Stage counts from match fact, not inflated join counts. Export respects date/permissions. Season/time labels accurate, not 'LIVE' unless a real ingestion stream exists.

**Interactions:** drilldown preserves prior selection and browser history; stage filter URL-addressable; match drawer back/forward works; keyboard focus returns to originating row when closing; real row n shown; empty tournament can be displayed without fabricated event results. Match outcome ties/unknowns require explicit source definition.

## Tests
A and B same team rejected; wrong-game team selection impossible; switching game resets invalid teams with clear notice; team transfer history correct at matched dates; map samples shown; H2H matches count correct; tournament→stage→match drilldown correct and stable; empty/permission/invalid URL states tested.
