# MATCH/INTEL presentation notes

Everything here was checked against the code and a fresh load of the seed data. It describes the Next.js web app. `report/demo_script.md` and `report/viva_questions.md` describe the older Streamlit screens and older alert thresholds, so do not quote them.

**The project in one line:** a PostgreSQL warehouse for esports match results, with a FastAPI API and a Next.js dashboard on top.

**The data** is synthetic (seed 42), from November 2024 to October 2026: 3 games, 15 maps, 36 teams, 360 players, 10 tournaments, 6,000 matches, 60,000 player performances and JSON round events for 1,000 matches. Six players had abnormal statistics injected on purpose.

## Before you start

- Start the app as described in "Run locally and deploy" in `README.md`, with the seed data loaded.
- Sign in as an admin. Lower roles do not see every page.
- Keep a `psql` window open on the same database for steps 4 and 9.
- Reviewing an alert and adding imported matches are **permanent**. Rehearse on a local database, not the deployed one.

## Demo script (about 10 minutes)

| # | Time | Do | Say |
|---|------|----|-----|
| 1 | 0:00 | Sign in. | Passwords are stored as Argon2id hashes, sessions as SHA-256 hashes of a random token. Four roles: viewer, analyst, reviewer, admin. |
| 2 | 0:40 | **Overview**: stat cards, matches per month, matches by game. Click a game in the donut. | Two fact tables: one row per match, and one row per player per match. The filter adds a `game_key` condition to the queries. |
| 3 | 1:30 | **Warehouse**, Schema tab. Open `fact_player_performance`, then `dim_time`. | A galaxy schema. Time, tournament, game, map and team are shared by both facts; player joins only the performance fact. |
| 4 | 2:20 | In `psql`, run the two statements under this table. | Only one monthly partition is scanned. `ROLLUP` returns month, quarter, year and grand totals in one query. |
| 5 | 3:30 | **Leaderboards**: set role to Duelist and tier to Gold, then change the sort. Several other options return nothing (see Known limits). | A live CTE over the performance fact, ranked with `ROW_NUMBER()`. |
| 6 | 4:10 | **Players**, search for `Nebula_Paul` (a flagged player). Show the rating chart, then **Maps and rank** and look up the rank on a past date. | The 5-match average is a window function. The date lookup calls `fn_player_rank_as_of()` on the rank history table. |
| 7 | 5:10 | **Teams**, then **Compare teams**: pick two. | Head-to-head comes from `fact_match`; map win rates come from a materialized view. |
| 8 | 5:50 | **Tournaments**: open one, filter by stage, open a match. | Drill-down: tournament, stage, match, then the ten player lines. |
| 9 | 6:40 | **Integrity alerts**: open a waiting alert, choose a decision, write a note, save. Then in `psql`: `SELECT * FROM alert_review_audit ORDER BY audit_id DESC LIMIT 1;` | A trigger raised this alert when the row was inserted. The review runs `sp_review_alert`, which updates the alert and writes the audit row in one transaction. |
| 10 | 7:40 | **Data imports**: download the CSV template, add a second row `2026-01-15,1,1,1,2,12,12,40`, upload, validate, open the rejected row. Add the matches if you want to show the commit. | The tied row is rejected with its row number and reason. The commit is a single transaction, then the views refresh concurrently. |
| 11 | 9:10 | **Administration**: monthly partitions and summary tables. | 25 partitions is 24 months plus a default. Each view shows its row count and last refresh. |

Statements for step 4:

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT COUNT(*), ROUND(AVG(rating), 2)
FROM fact_player_performance
WHERE match_ts >= '2025-05-01' AND match_ts < '2025-06-01';

SELECT t.year, t.quarter, t.month,
       GROUPING(t.year, t.quarter, t.month) AS grouping_code,
       COUNT(*) AS performances, ROUND(AVG(f.rating), 2) AS avg_rating
FROM fact_player_performance f
JOIN dim_time t USING (time_key)
GROUP BY ROLLUP (t.year, t.quarter, t.month)
ORDER BY 1 NULLS LAST, 2 NULLS LAST, 3 NULLS LAST;
```

A file that has been added once cannot be added again, so change a row before each rehearsal of step 10.

## ADBMS concept to page

| Concept | Where it is in the code | Where to show it |
|---------|-------------------------|------------------|
| Galaxy schema, shared dimensions | `sql/01_dimensions.sql`, `sql/02_facts_partitioned.sql` | Warehouse, Schema tab |
| Range partitioning by month | `sql/02_facts_partitioned.sql` | Administration (count); `EXPLAIN` in `psql` for pruning |
| Keys and `CHECK` constraints | `sql/02_facts_partitioned.sql` | Not a page; try inserting a tied match in `psql` |
| Indexes: B-tree, BRIN, hash, partial, covering, GIN | `sql/05_indexes.sql` | Warehouse, Benchmarks tab (timings only); `sql/08_performance_tests.sql` |
| Materialized views | `sql/06_materialized_views.sql`, `backend/app/core/views.py` | Compare teams, leaderboard CSV export, Administration |
| Window functions | `backend/app/api/v1/players.py`, `leaderboard.py` | Player rating chart, Leaderboards |
| CTEs | `backend/app/api/v1/leaderboard.py` | Leaderboards |
| `ROLLUP`, `CUBE`, `GROUPING SETS`, pivot, `NTILE` | `sql/07_olap_queries.sql` | Run in `psql`. No page runs them; Warehouse shows example query text |
| Roll-up by time bucket | `backend/app/api/v1/time_analysis.py` | Time analysis: day, week, month, quarter, year |
| Drill-down | `backend/app/api/v1/tournaments.py` | Tournaments, then a match |
| Triggers | `sql/04_functions_triggers_procs.sql` | Integrity alerts, player rank history |
| Stored procedures and functions | `sql/04_functions_triggers_procs.sql` | `sp_review_alert` on Integrity alerts, `fn_player_rank_as_of` on a player |
| Temporal (type 2 style) history | `sql/03_temporal_and_support_tables.sql` | Player page: rank history and team history |
| Transactions and locking | `sp_update_rank`, `commit_import_job` in `backend/app/api/v1/admin.py` | Data imports |
| `JSONB` | `match_events` in `sql/03_temporal_and_support_tables.sql` | API only: `GET /api/v1/matches/{id}` returns the events; no page draws them |
| ETL staging and rejects | `src/esports_dwh/etl/`, `scripts/load_data.py` | Command line only |
| Roles and audit log | `sql/11_product_app_schema.sql`, `backend/app/core/deps.py` | Sign-in, menu by role, Administration users |

## Likely viva questions

**Why two fact tables?**
They have different grains. `fact_match` has one row per match (teams, score, duration). `fact_player_performance` has one row per player per match (kills, deaths, damage, rating), ten per match. Counting rows in the performance table would count every match ten times.

**Why is `team_key` stored on the performance fact?**
Players change teams. Storing the team they played for in that match keeps old results correct after a transfer. Transfers themselves are in `player_roster_history`.

**Why partition by `match_ts`, and why is it in the primary key?**
Analysis and archiving are by time. PostgreSQL requires every primary key or unique constraint on a partitioned table to include the partition key, so the keys are `(match_id, match_ts)` and `(perf_id, match_ts)`.

**Did partitioning make your queries faster?**
Only where the query can skip partitions. The benchmarked leaderboard and map win rate queries have no date filter, so every partition is read: 9.02 ms against 9.00 ms unpartitioned, and 5.15 ms against 3.53 ms. A one-month query reads one partition.

**What did the benchmarks show?**
Median milliseconds over 5 runs after 2 warm-ups, on PostgreSQL 18.6 (`delivery/evidence/benchmark_results.csv`):

| Query | Baseline | Indexed | Partitioned | Materialized view |
|-------|---------:|--------:|------------:|------------------:|
| Leaderboard top 10 | 8.999 | 6.491 | 9.023 | 0.103 |
| 10-match moving average | 5.035 | 0.808 | 2.060 | 1.446 * |
| Team win rate by map | 3.529 | 2.453 | 5.147 | 0.103 |

\* There is no materialized view for the moving average. In `scripts/benchmark.py` that column runs the same query as "Partitioned", so the difference between the two is noise. Say this before you are asked.

Result checksums match across all four setups for each query.

**What is a materialized view, and what does `CONCURRENTLY` need?**
A stored query result. `REFRESH ... CONCURRENTLY` lets reads continue during the refresh; it needs a populated view with a unique index over plain columns. All four views have one. They refresh after an import, from Administration, and after the seed load (the last one without `CONCURRENTLY`).

**Does the leaderboard page use the materialized view?**
No. It aggregates live so that any role, tier or game filter can be applied. `mv_leaderboard` (players with at least 50 matches) feeds the CSV export, so the export can differ from the filtered table on screen.

**`RANK`, `DENSE_RANK` and `ROW_NUMBER`?**
`RANK` gives ties the same number and leaves gaps, `DENSE_RANK` leaves no gaps, `ROW_NUMBER` is always unique. `mv_leaderboard` uses `RANK` on average rating; the web leaderboard uses `ROW_NUMBER` with `player_key` as the tie-break.

**`ROLLUP`, `CUBE`, `GROUPING SETS`?**
`ROLLUP(a, b, c)` gives 4 hierarchical grouping sets, `CUBE(a, b, c)` all 8 combinations, `GROUPING SETS` exactly the ones listed. `GROUPING()` tells a subtotal row from a real `NULL`.

**How is the rating calculated?**
`0.35 × (kills per round / 0.70) + 0.15 × (assists per round / 0.25) + 0.30 × (damage per round / 75) + 0.20 × (0.70 / deaths per round)`, rounded to two places. Deaths per round is floored at 0.1 so that zero deaths cannot divide by zero. Zero rounds gives 0.

**How do rank points and tiers work?**
Each performance changes points by `round(25 × (actual − expected))`, where actual is 1 for a win and 0 for a loss. Tiers: below 1000 Bronze, below 1400 Silver, below 1800 Gold, below 2200 Platinum, below 2600 Diamond, then Immortal.

**What do the triggers do, and in what order?**
On insert into the performance fact: a `BEFORE` trigger sets the rating, time key and point change; `trg_perf_after_10_rank` updates the current rank and history; `trg_perf_after_20_alert` checks for anomalies. PostgreSQL fires same-type triggers in name order, hence the 10 and 20.

**When is an alert raised?**
More than 75% headshots with at least 15 kills, or a rating above 2.50. Three alerted matches within a player's last 10 flag the player. On the seed data this gives 337 alerts and flags exactly the six injected players.

**Is an alert proof of cheating?**
No. It marks a statistical outlier for a person to review. The decisions are No conclusion, Benign and Escalate.

**What happens if two matches update the same player at once?**
`sp_update_rank` takes an advisory lock on the player and game and locks the current row with `FOR UPDATE`. The event ledger makes a repeated match a no-op, and an event that is not newer than the last one processed is rejected, which is why the loader inserts in time order.

**What isolation level do you use?**
The PostgreSQL default, Read Committed. The code does not change it; it uses explicit locks where order matters.

**How does "rank on a past date" work?**
Every point change closes the previous history row and opens a new one. The function returns the row where `valid_from <= date` and either `date < valid_to` or `valid_to` is empty.

**What does the CSV import check?**
Whole numbers, date format and calendar range, duration, a team playing itself, unknown team, map not in that game, tied score, score range and repeated rows.

**Why did player ratings not change after my import?**
The import adds rows to `fact_match` only. Match counts and team win rates change. Ratings, ranks and alerts come from the performance fact, which the CSV does not contain.

**Does PostgreSQL have bitmap indexes?**
No stored ones. It can build a bitmap from B-tree or BRIN indexes while running a query (Bitmap Index Scan).

**Is your hash index used by player search?**
No. A hash index only serves equality, and search uses `ILIKE '%term%'`.

**How do you prevent SQL injection?**
Values are passed as query parameters. The few pieces of SQL built as text come from fixed lists (sort order, time bucket, view names) or a validated integer.

## Known limits, if asked

- The role and tier dropdowns do not match the data. Players have the roles Duelist, IGL, Sniper and Support, and the tiers Bronze to Immortal. On Leaderboards, only Duelist, IGL and Support and the tiers Silver to Diamond return rows. On Players, only Duelist and Support do.
- The import validator checks that teams exist, not that they play the chosen game; `dim_team` has no game column.
- `mv_monthly_player_stats` and `mv_tournament_summary` are refreshed but no page shows their data.
- `sp_player_report` and `sp_archive_old_partitions` are only exercised by tests.
- There is no foreign key from the performance fact to `fact_match`; the ETL checks ten performances per match before loading.
- The Warehouse page says the two facts share six dimensions. They share five.
