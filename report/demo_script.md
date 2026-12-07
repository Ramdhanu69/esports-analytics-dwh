# Esports Match Analytics (MATCH/INTEL) — Viva Demonstration Script (8–10 Minutes)

**Target Audience:** ADBMS Academic Evaluator / Viva Examiner  
**Terminal URL:** `http://localhost:8501`  
**Database:** PostgreSQL 18.6 (`esports_dwh`)  

---

### Minute-by-Minute Live Demo Outline

#### [0:00 – 0:45] Problem Definition & Project Vision
- **Speaker:** "Welcome to our ADBMS final project presentation: **MATCH/INTEL — Esports Match Analytics**. In modern esports platforms, high-velocity match logs, player transfers, and integrity monitoring require an architecture far beyond traditional transactional OLTP. We designed and implemented a production-grade PostgreSQL 18.6 data warehouse featuring partitioned facts, conformed dimensions, active database triggers, slowly changing dimension Type 2 rank timelines, and a senior-quality terminal UI."

#### [0:45 – 1:45] Schema Architecture & The Galaxy Choice
- **Show on Screen:** Galaxy Schema Architecture & `01_overview.py` KPI strip.
- **Key Points:**
  - "Notice our schema design: a **Galaxy Schema** with two distinct fact tables: `fact_match` (6,000 matches) and `fact_player_performance` (60,000 performances, exactly 10 per match). Both facts share six conformed dimensions: `dim_time`, `dim_game`, `dim_map`, `dim_tournament`, `dim_team`, and `dim_player`."
  - "Notice also that `team_key` is stored directly on the performance fact. When a player transfers between teams mid-season, their historical match performances retain the team they actually represented at match time, eliminating historical rewrite anomalies."

#### [1:45 – 2:45] Warehouse Invariants & OLAP Demonstration
- **Show on Screen:** PostgreSQL terminal or `06_time_analysis.py`.
- **Run Live SQL:**
  ```sql
  SELECT
      t.year, t.quarter, t.month,
      GROUPING(t.year, t.quarter, t.month) AS grouping_code,
      COUNT(*) AS perfs,
      ROUND(AVG(f.rating), 2) AS avg_rating
  FROM fact_player_performance f
  JOIN dim_time t USING (time_key)
  GROUP BY ROLLUP (t.year, t.quarter, t.month)
  ORDER BY t.year NULLS LAST, t.quarter NULLS LAST, t.month NULLS LAST;
  ```
- **Key Points:** "Here is our hierarchical `ROLLUP` query. PostgreSQL generates monthly aggregates, quarterly subtotals (`grouping_code = 1`), yearly subtotals (`grouping_code = 3`), and a grand total of exactly 60,000 performances across our 24 monthly partitions."

#### [2:45 – 3:45] Player Form & Point-in-Time Temporal Querying (SCD Type 2)
- **Show on Screen:** `03_player_profile.py`.
- **Live Interaction:** Select player `Nebula_Paul` or `Apex_Ashley`.
- **Explain Visuals:**
  - "Observe our normalized 5-axis radar chart displaying Combat KPR, Precision Headshot %, Utility ADR, Win %, and Rating on a calibrated 0–100 scale."
  - "Observe the 10-match moving average rating trend line tracking form over the season."
  - "Now, observe our temporal query: using `fn_player_rank_as_of()`, we select a past date—say `2025-06-15 12:00:00`—and the database returns the exact rank tier and rating points held by that player at that precise instant from our contiguous `player_rank_history` table."

#### [3:45 – 4:45] Active Database Triggers & Anti-Cheat Review Workflow
- **Show on Screen:** `07_suspicious_activity.py`.
- **Key Points:**
  - "Our warehouse is active: every performance inserted triggers `trg_perf_after_20_alert`. If a player records abnormal precision—such as headshot percentage &gt; 75% on &ge; 10 kills—an alert is written to `suspicious_activity_log`."
  - "If a player accumulates &ge; 3 alerts within 10 matches, the trigger flags `dim_player.is_flagged = TRUE`."
  - "In this terminal, we provide a human-in-the-loop audit interface. We select Alert #1, choose verdict `CONFIRMED`, enter our match notes, and click Submit. The stored procedure `CALL sp_review_alert(...)` executes atomically and writes an immutable record to `audit_log`."

#### [4:45 – 5:45] Materialized Views & Physical Optimization Benchmarks
- **Show on Screen:** `08_db_performance.py`.
- **Key Points:**
  - "We conducted fair A/B/C/D benchmarks across 3 query workloads: Baseline (A), Indexed (B), Partitioned (C), and Materialized View (D)."
  - "For the Top 10 Leaderboard, the Materialized View achieved **87.37x speedup** (0.10ms vs 9.00ms). For Team Map Win Rate, the view achieved **34.26x speedup** (0.10ms vs 3.53ms)."
  - "Result checksums (`668294d992acacaa`) proved 100% equivalence across all configurations."
  - "Furthermore, when querying a single month, PostgreSQL's partition pruning scans only that month's partition, pruning the other 23 partitions from disk I/O."

#### [5:45 – 7:30] Full Streamlit App Tour (8 Pages)
- **Fast Tour:**
  1. **Overview:** KPI strip, 24-month trend, donut game share.
  2. **Leaderboards:** `mv_leaderboard` table with min-matches filter.
  3. **Player Profile:** Radar and 10-match rolling form.
  4. **Team Analysis:** Head-to-head score and map win rate heatmap.
  5. **Tournament Explorer:** 3-level drilldown (Tournament &rarr; Stage &rarr; Match &rarr; 10 players).
  6. **Time & Temporal:** Rollup and evening prime-time charts.
  7. **Integrity Alerts:** Filterable anomaly log and audit trail.
  8. **DB Performance:** Empirical charts and raw EXPLAIN plan JSON explorer.

#### [7:30 – 8:30] QA, Testing & Integrity Proof
- **Show on Screen:** Terminal running pytest suite:
  ```powershell
  python -m pytest tests/ -v
  ```
- **Key Points:** "All 34 automated unit, integration, and security tests pass with 100% pass rate. We verified zero match inflation, SQL injection safety, safe error handling, and complete data quality across 6,000 matches and 60,000 performances."

#### [8:30 – 9:00] Conclusion & Examiner Questions
- **Speaker:** "Thank you. We are now ready for your questions on schema design, partition pruning, triggers, or analytical query optimization."
