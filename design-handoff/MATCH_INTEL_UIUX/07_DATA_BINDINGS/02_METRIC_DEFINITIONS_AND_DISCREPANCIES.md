# Metric calculations and screenshot fidelity corrections

The screenshot is a **visual example**, and a large portion of its data is fictional. These equations and absence rules override those numbers.

| UI label | Canonical calculation | Grain / caveat |
|---|---|---|
| Matches | unique player performances/unique player+match where relevant; distinct matches in Overview | match duplicates in player fact forbidden by ETL |
| Rating | arithmetic mean of `fact_player_performance.rating` over selected matches | composite per-match rating, usually ~1.0 baseline; 2 decimal |
| K/D | `SUM(kills) / NULLIF(SUM(deaths),0)` | zero deaths => N/A or infinity symbol with explanation, not 0 |
| KPR | `SUM(kills) / NULLIF(SUM(rounds_played),0)` | rounds normalization |
| ADR | `SUM(damage) / NULLIF(SUM(rounds_played),0)` | damage per round, weighted by rounds |
| Win rate | `wins / eligible matches × 100` | one player-match row once; team metric once per match |
| HS% | `SUM(headshots) / NULLIF(SUM(kills),0) ×100` | HEADSHOT KILLS ratio, not shot accuracy |
| Score per round | `SUM(score) / NULLIF(SUM(rounds_played),0)` | only label ACS if source definition exactly compatible |
| Rating trend | rating per match or period aggregate over match timestamp | consistent bucketing and samples |
| Form (10) | 10-match moving avg of rating ordered by timestamp+tie key | no future leakage |
| Map win% | wins per map / matches on map | n visible; team metric from `fact_match` |
| Rank tier as-of | interval row where `valid_from ≤ t < valid_to` or valid_to NULL | temporal, game-dependent; not numeric rank |
| Leaderboard position | RANK over eligible players' calculated rating in cohort | current position only unless historical snapshots exist |
| Entry success | not in base fact | optional match_events event instrumentation required |
| Clutch rate | not in base fact | optional round-by-round event data required |
| Five-axis radar | no audited normalized axes in base fact | display real 4–5 metric bars instead |
| Game-specific ACS | generic score exists; game-defined ACS may differ | mark as `Score/round` unless validated |
| Confirmed cheating | NOT derivable from statistical triggers | must never infer guilt |
| Live matches | no live ingestion in base warehouse | hide live module until external real-time feed exists |

## Two frequent warehouse errors to prevent
1. Joining `fact_match` (one match) to `fact_player_performance` (ten players per match) and counting `COUNT(*)` as number of matches gives approximately 10× overcount. Aggregate at match grain first or use distinct `(match_id,match_ts)`.
2. `player_rank_history` records **rank tier and points**, not world rank number. The screenshot's `#1` timeline is visually attractive but does not correspond to the warehouse unless a separate historical leaderboard is produced; instead show actual tier bands and points. Ensure as-of interval integrity and preserve history rather than only updating points in place.

## Documented caveats
Dataset is synthetic by design; player images/usernames in reference mockup are illustrative. Statistical flags need human review. Performance targets are aspirations requiring tests on target hardware, and synthetic demo values do not validate real-world accuracy.
