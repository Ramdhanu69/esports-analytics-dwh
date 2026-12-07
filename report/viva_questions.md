# Esports Match Analytics — Viva Voce Questions & Answers

**Course:** Advanced Database Management Systems (ADBMS)  
**System:** MATCH/INTEL — Esports Match Analytics Data Warehouse  
**Database Engine:** PostgreSQL 18.6 (Partitioned Star/Galaxy Schema)  
**Dataset:** 6,000 Matches &bull; 60,000 Performances &bull; Deterministic Synthetic (Seed 42)  

---

### Core Architectural & Database Theory

#### 1. What is a Galaxy Schema, and why was it chosen over a single Star Schema?
**Answer:** A Galaxy (or Fact Constellation) schema features multiple fact tables that share conformed dimensions. In this project, we have two distinct facts at different analytical grains:
- `fact_match`: Grain of exactly one row per match (6,000 rows), recording duration, final scores, map, and winner.
- `fact_player_performance`: Grain of exactly one row per player per match (60,000 rows, exactly 10 players per 5v5 match), recording combat metrics like kills, deaths, assists, damage, headshots, and rating.
Sharing conformed dimensions (`dim_time`, `dim_game`, `dim_map`, `dim_tournament`, `dim_team`, `dim_player`) across both facts avoids data redundancy while allowing drill-down and cross-fact reconciliation without inflating match counts.

#### 2. Why is `team_key` stored directly in `fact_player_performance` instead of relying on `dim_player.team_key`?
**Answer:** In professional esports, players frequently transfer between teams mid-season (SCD Type 2). If team membership were queried only through `dim_player`, historical match performances would falsely attribute past matches to the player's new team, rewriting historical records. Storing `team_key` at the moment of match execution in `fact_player_performance` guarantees historical truth and supports accurate team map win rates across roster changes.

#### 3. Why are both fact tables partitioned by `match_ts` instead of `tournament_key` or `game_key`?
**Answer:** Match timestamps (`match_ts`) naturally align with time-series analytical workflows (monthly reporting, rolling seasonal trends, and data archiving). Partitioning by monthly range (`RANGE (match_ts)`) enables PostgreSQL's query optimizer to perform **static and dynamic partition pruning**. When querying a specific month or date window, PostgreSQL immediately prunes 23 of the 24 partitions, reading only the relevant partition table and dramatically reducing disk I/O.

#### 4. Why must the primary keys of partitioned tables include `match_ts`?
**Answer:** In PostgreSQL, any UNIQUE constraint or PRIMARY KEY on a partitioned table must contain all partition key columns. Because both facts are partitioned by `RANGE (match_ts)`, the primary key on `fact_match` is composite: `PRIMARY KEY (match_id, match_ts)`, and on `fact_player_performance` the logical key is `(match_id, match_ts, player_key)`.

#### 5. Does PostgreSQL have a persistent Bitmap Index like Oracle?
**Answer:** No. PostgreSQL does **not** feature a persistent on-disk bitmap index. Instead, PostgreSQL uses standard B-tree or BRIN indexes to generate dynamic in-memory bitmap index scans (`Bitmap Index Scan` + `Bitmap Heap Scan` / `BitmapAnd` / `BitmapOr`). The planner creates a bitmap in RAM where each bit corresponds to a disk page containing matching tuples, then reads the heap pages in physical sequential order to minimize random disk seeks.

#### 6. What is the fundamental difference between an OLAP `ROLLUP` and a `CUBE`?
**Answer:**
- `ROLLUP (A, B, C)` generates hierarchical subtotals from general to specific: `(A, B, C)`, `(A, B)`, `(A)`, and `()`, producing $N+1 = 4$ grouping sets. This models natural time hierarchies (Year &rarr; Quarter &rarr; Month).
- `CUBE (A, B, C)` generates the power set of all possible dimension combinations ($2^N = 2^3 = 8$ grouping sets): `(A,B,C)`, `(A,B)`, `(A,C)`, `(B,C)`, `(A)`, `(B)`, `(C)`, and `()`. We use PostgreSQL's `GROUPING()` function to identify subtotal levels programmatically.

#### 7. What is the difference between `RANK()`, `DENSE_RANK()`, and `ROW_NUMBER()`?
**Answer:**
- `ROW_NUMBER()` always assigns unique, consecutive integer values ($1, 2, 3, 4\dots$) regardless of ties.
- `RANK()` assigns identical ranks to tied rows, but skips subsequent rank numbers ($1, 2, 2, 4\dots$).
- `DENSE_RANK()` assigns identical ranks to tied rows without skipping ($1, 2, 2, 3\dots$).
In competitive leaderboards (`mv_leaderboard`), `RANK()` is used to fairly reflect tied average ratings while preserving accurate population distribution.

#### 8. What is a Materialized View, and what are the prerequisites for `REFRESH MATERIALIZED VIEW CONCURRENTLY`?
**Answer:** A materialized view stores the precomputed physical result of a complex query on disk, exchanging storage space and refresh computation for near-instantaneous read latency. To use `CONCURRENTLY` (which allows read queries to execute concurrently while the view refreshes in the background without exclusive table locking), PostgreSQL requires:
1. The materialized view must already be populated with data.
2. The view must have an unfiltered `UNIQUE` index covering all rows on its primary key (e.g., `uidx_mv_leaderboard ON mv_leaderboard(game_key, player_key)`).
3. The refresh statement must run in autocommit mode outside a multi-statement transaction block.

#### 9. How do database triggers implement active database behavior in this warehouse?
**Answer:** We implemented active triggers on `fact_player_performance`:
- `BEFORE INSERT trg_perf_before_insert`: Enforces server-side composite rating calculation, time key derivation, and Elo rank point deltas.
- `AFTER INSERT trg_perf_after_10_rank`: Maintains `player_rank_current` and immutable version intervals in `player_rank_history` (SCD Type 2).
- `AFTER INSERT trg_perf_after_20_alert`: Evaluates statistical anomaly rules (e.g. headshot % &gt; 75% on &ge; 10 kills or rating &gt; 2.20). If a player triggers &ge; 3 alerts within their last 10 matches, it automatically updates `dim_player.is_flagged = TRUE`.

#### 10. Why is a statistical anomaly alert NOT labelled as "cheating"?
**Answer:** In production data engineering and statistical process control, threshold triggers surface statistical anomalies, which can result from exceptional pro form, tactical smurfing, network input artifacts, or software exploits. Labeling an anomaly as "cheating" introduces false positives and legal liability. Instead, anomalies generate audited investigation records in `suspicious_activity_log`, requiring scouting staff confirmation via `sp_review_alert()`.

#### 11. How does the temporal function `fn_player_rank_as_of()` work?
**Answer:** It implements point-in-time querying over slowly changing dimensions using open/closed half-intervals:
```sql
SELECT rank_tier, rating_points, valid_from, valid_to
FROM player_rank_history
WHERE player_key = p_player AND game_key = p_game
  AND valid_from <= p_timestamp
  AND (valid_to IS NULL OR p_timestamp < valid_to)
ORDER BY valid_from DESC LIMIT 1;
```
This guarantees deterministic point-in-time rank reconstruction for any historical moment without data mutation.

#### 12. How was match count inflation prevented when joining facts?
**Answer:** If one naively joins `dim_tournament` to `fact_player_performance` to count tournament matches via `COUNT(f.match_id)`, each match is counted 10 times because each 5v5 match contains exactly 10 player records. In our schema and analytics services, match volume is counted directly from `fact_match` (`COUNT(DISTINCT m.match_id)`), preserving the exact count of 6,000 matches and avoiding the 10x inflation pitfall.

#### 13. How did the A/B/C/D benchmark verify physical design improvements?
**Answer:** We benchmarked 3 query workloads across 4 fair configurations using the exact same snapshot data:
- **A (Baseline):** Unpartitioned, primary key only, no secondary indexes.
- **B (Indexed):** Unpartitioned, with B-Tree composite indexes.
- **C (Partitioned):** 24 monthly fact partitions with partitioned indexes.
- **D (Materialized View):** Precomputed physical view.
Results demonstrated that Materialized Views achieved up to **87.37x speedup** on Leaderboard Top 10 and **34.26x speedup** on Team Map Matrix. Checksums across all configurations confirmed 100% result equivalence.
