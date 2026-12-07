# Esports Match Analytics: An ADBMS Data Warehouse Project

> **How to use this document:** Paste or upload it at the start of a new chat and say: *"This is my project specification. Build it step by step, starting with Section 7 (DDL), then the data generator, then the rest."* It carries all decisions and ideas for the project.

---

## 1. Project Summary

| Item | Detail |
|---|---|
| **Title** | Esports Match Analytics: A Data Warehouse with Temporal Rankings, Active Anti-Cheat Detection and OLAP |
| **Subject** | Advanced Database Management Systems (ADBMS) mini project |
| **Database** | PostgreSQL 15+ (JSONB for optional NoSQL-style event data) |
| **Data** | Synthetic, 60,000+ player-performance rows from about 6,000 matches |
| **Languages/Tools** | SQL, PL/pgSQL, Python (Faker, pandas, numpy, psycopg2), Streamlit, Plotly |
| **Schema type** | Galaxy schema (two fact tables sharing dimensions) |
| **Unique angle** | Temporal rank history ("what was this player's rank on date X?"), materialized leaderboards, trigger-based suspicious-play detection |

---

## 2. Problem Statement

Esports is one of the fastest-growing industries, with large tournaments in games such as Valorant, CS2 and BGMI. Yet most teams, tournament organisers and fans lack structured analytics:

1. **Scattered match data.** Stats live in separate match pages and spreadsheets, so there is no single historical, multidimensional view.
2. **Weak player evaluation.** Raw kills mislead; players need a fair combined rating that accounts for deaths, damage, assists and rounds played.
3. **No rank history.** Rankings are overwritten after each match, so progress, decline and "rank on a past date" cannot be answered.
4. **Strategy blind spots.** Teams cannot easily tell which maps they win on, which roles perform best, or how form changes over time.
5. **Cheating and smurfing.** Abnormal accuracy or performance spikes go unnoticed without automatic detection.

**Problem statement:** *Design and implement a data warehouse for esports match data that stores player and match performance history, supports OLAP analysis across time, player, team, game, map and tournament dimensions, maintains a temporal rank history, automatically flags suspicious performance, and delivers fast leaderboards and scouting reports.*

---

## 3. Objectives

1. Design a galaxy schema with two fact tables (player performance and match results) sharing conformed dimensions.
2. Generate a realistic synthetic dataset of 60,000+ performance rows across 12–24 months and multiple games.
3. Implement OLAP operations: roll-up, drill-down, slice, dice, pivot and cube.
4. Define a composite player rating function and compute it automatically.
5. Maintain a temporal rank history with `valid_from`/`valid_to` and support "as-of" queries.
6. Detect suspicious performance automatically with triggers (active database).
7. Speed up analytics with partitioning, indexing and materialized views, and prove it with `EXPLAIN ANALYZE`.
8. Provide a dashboard for leaderboards, player profiles, team comparison and anti-cheat alerts.

## 4. Expected Outcomes

- A working galaxy-schema warehouse loaded with 60k+ fact rows.
- A materialized leaderboard that refreshes on demand and answers in milliseconds.
- A temporal rank table that reconstructs any player's rank on any past date.
- Automatic suspicious-activity alerts from triggers.
- Measured query speed-ups (target 5x or more on aggregate queries).
- A Streamlit dashboard, a project report (PDF) and source code (SQL plus Python).

---

## 5. Mapping to the College Requirements

| Requirement | How this project meets it |
|---|---|
| Advanced DBMS, not just CRUD | Warehouse, OLAP, temporal tables, triggers, partitioning, window functions |
| Real-world problem | Fair player rating, rank tracking, scouting and anti-cheat in esports |
| Data warehouse / OLAP | Star/galaxy schema, `ROLLUP`, `CUBE`, `GROUPING SETS` |
| Star / Snowflake / Galaxy | Galaxy: `fact_player_performance` and `fact_match` share dimensions |
| Fact and dimension tables | 2 facts, 6 dimensions |
| Slice, dice, roll-up, drill-down | Section 9 |
| Time-series data | Match timestamps, rating trends, moving averages, monthly growth |
| Triggers, procedures, functions | Section 10 |
| Indexing | B-tree, BRIN, hash, partial, covering (`INCLUDE`), composite |
| Bitmap index | PostgreSQL has no persistent bitmap index; it uses bitmap index scans. Demonstrate `BitmapAnd` in `EXPLAIN` and state this in the report. (Oracle has true bitmap indexes.) |
| Materialized views | Leaderboard, team map win-rate, monthly player stats, tournament summary |
| Partitioning | Range by month on match timestamp; optional sub-partition by game |
| Query optimization | Before/after `EXPLAIN (ANALYZE, BUFFERS)` comparison |
| Special DB bonus | Temporal (rank history), active (triggers), NoSQL-style (JSONB round events) |
| Dataset 1,000+ rows, time attribute, 3–5 dimensions | 60,000+ rows, 6 dimensions, timestamps |

---

## 6. System Architecture

```
 Python data generator ──► Staging (stg_*) ──► ETL (SQL / Python)
                                                     │
                                                     ▼
                        PostgreSQL Data Warehouse (galaxy schema)
      ┌─────────────────────────────────────────────────────────────┐
      │ Dimensions: time, player, team, game, map, tournament        │
      │ Facts:  fact_player_performance (partitioned by month)       │
      │         fact_match (team-level results)                      │
      │ Temporal: player_rank_history (valid_from / valid_to)        │
      │ Active layer: triggers, functions, stored procedures         │
      │ Performance layer: indexes, materialized views               │
      │ Optional NoSQL-style: match_events (JSONB)                   │
      └─────────────────────────────────────────────────────────────┘
                                                     │
                                                     ▼
              Streamlit dashboard (leaderboard, profiles, alerts, trends)
```

**Layers:** (1) staging, (2) warehouse, (3) active layer reacting to inserts, (4) presentation through materialized views.

---

## 7. Database Design

### 7.1 Schema overview

**Fact tables**
| Fact | Grain | Key measures |
|---|---|---|
| `fact_player_performance` | one row per player per match | kills, deaths, assists, headshots, damage, score, rounds_played, rating, is_mvp, result |
| `fact_match` | one row per match | team1_score, team2_score, winner, duration_min, total_rounds |

**Dimensions**
| Dimension | Key attributes |
|---|---|
| `dim_time` | time_key (YYYYMMDDHH), full_date, hour, day_name, week, month, quarter, year, is_weekend, season |
| `dim_player` | player_key, gamer_tag, real_name, country, age, role (Duelist, Sentinel, Support, Sniper, IGL), join_date |
| `dim_team` | team_key, team_name, country, region, founded_year |
| `dim_game` | game_key, game_name, genre, publisher, mode (5v5, Battle Royale) |
| `dim_map` | map_key, map_name, game_key, map_type |
| `dim_tournament` | tournament_key, tournament_name, tier (S/A/B), prize_pool, region, start_date, end_date |

**Degenerate dimension:** `match_id` (stored in both facts, no separate table).

**Supporting tables:** `player_rank_history` (temporal), `suspicious_activity_log`, `match_events` (JSONB, optional).

**Design note:** the team is stored on the fact row (`team_key`), not on the player dimension. When a player transfers teams, old matches keep the correct team. This handles the changing relationship without a heavy slowly-changing-dimension setup, and you can mention SCD Type 2 as the alternative in the report.

### 7.2 DDL (starting point)

```sql
-- ---------- Dimensions ----------
CREATE TABLE dim_time (
    time_key   INT PRIMARY KEY,                 -- 2025031418
    full_date  DATE NOT NULL,
    hour       SMALLINT CHECK (hour BETWEEN 0 AND 23),
    day_name   VARCHAR(10), week SMALLINT,
    month      SMALLINT, month_name VARCHAR(10),
    quarter    SMALLINT, year SMALLINT,
    is_weekend BOOLEAN, season VARCHAR(10)
);

CREATE TABLE dim_player (
    player_key SERIAL PRIMARY KEY,
    gamer_tag  VARCHAR(30) UNIQUE NOT NULL,
    real_name  VARCHAR(100),
    country    VARCHAR(40),
    age        SMALLINT,
    role       VARCHAR(20),
    join_date  DATE,
    is_flagged BOOLEAN DEFAULT FALSE            -- set by anti-cheat trigger
);

CREATE TABLE dim_team (
    team_key     SERIAL PRIMARY KEY,
    team_name    VARCHAR(60) UNIQUE NOT NULL,
    country      VARCHAR(40),
    region       VARCHAR(20),
    founded_year SMALLINT
);

CREATE TABLE dim_game (
    game_key  SERIAL PRIMARY KEY,
    game_name VARCHAR(40) NOT NULL,
    genre     VARCHAR(30),
    publisher VARCHAR(40),
    mode      VARCHAR(20)
);

CREATE TABLE dim_map (
    map_key  SERIAL PRIMARY KEY,
    map_name VARCHAR(40) NOT NULL,
    game_key INT REFERENCES dim_game(game_key),
    map_type VARCHAR(20)
);

CREATE TABLE dim_tournament (
    tournament_key  SERIAL PRIMARY KEY,
    tournament_name VARCHAR(80) NOT NULL,
    tier            CHAR(1) CHECK (tier IN ('S','A','B')),
    prize_pool_inr  NUMERIC(14,2),
    region          VARCHAR(20),
    start_date      DATE, end_date DATE
);

-- ---------- Fact 1: match level (partitioned by month) ----------
CREATE TABLE fact_match (
    match_id        BIGINT NOT NULL,
    match_ts        TIMESTAMP NOT NULL,
    time_key        INT REFERENCES dim_time(time_key),
    tournament_key  INT REFERENCES dim_tournament(tournament_key),
    game_key        INT REFERENCES dim_game(game_key),
    map_key         INT REFERENCES dim_map(map_key),
    team1_key       INT REFERENCES dim_team(team_key),
    team2_key       INT REFERENCES dim_team(team_key),
    winner_team_key INT REFERENCES dim_team(team_key),
    team1_score     SMALLINT, team2_score SMALLINT,
    duration_min    NUMERIC(6,2),
    stage           VARCHAR(15),                -- Group / Playoff / Final
    PRIMARY KEY (match_id, match_ts)
) PARTITION BY RANGE (match_ts);

-- ---------- Fact 2: player performance (partitioned by month) ----------
CREATE TABLE fact_player_performance (
    perf_id        BIGINT GENERATED ALWAYS AS IDENTITY,
    match_id       BIGINT NOT NULL,             -- degenerate dimension
    match_ts       TIMESTAMP NOT NULL,
    time_key       INT REFERENCES dim_time(time_key),
    player_key     INT REFERENCES dim_player(player_key),
    team_key       INT REFERENCES dim_team(team_key),
    game_key       INT REFERENCES dim_game(game_key),
    map_key        INT REFERENCES dim_map(map_key),
    tournament_key INT REFERENCES dim_tournament(tournament_key),
    kills SMALLINT, deaths SMALLINT, assists SMALLINT,
    headshots SMALLINT, damage INT, score INT,
    rounds_played SMALLINT,
    rating   NUMERIC(4,2),                      -- filled by trigger
    is_mvp   BOOLEAN DEFAULT FALSE,
    result   CHAR(1) CHECK (result IN ('W','L')),
    PRIMARY KEY (perf_id, match_ts)             -- PK must include partition key
) PARTITION BY RANGE (match_ts);

-- Example monthly partitions (generate the rest with a DO block loop)
CREATE TABLE perf_2025_01 PARTITION OF fact_player_performance
    FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
CREATE TABLE match_2025_01 PARTITION OF fact_match
    FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
-- ... continue per month, plus DEFAULT partitions

-- ---------- Temporal table: rank history ----------
CREATE TABLE player_rank_history (
    player_key    INT REFERENCES dim_player(player_key),
    game_key      INT REFERENCES dim_game(game_key),
    rank_tier     VARCHAR(15),                  -- Bronze ... Immortal
    rating_points INT,
    valid_from    TIMESTAMP NOT NULL,
    valid_to      TIMESTAMP,                    -- NULL = current
    PRIMARY KEY (player_key, game_key, valid_from)
);

-- ---------- Active DB support ----------
CREATE TABLE suspicious_activity_log (
    alert_id    SERIAL PRIMARY KEY,
    player_key  INT, match_id BIGINT,
    reason      TEXT,
    detected_at TIMESTAMP DEFAULT now(),
    reviewed    BOOLEAN DEFAULT FALSE
);

-- ---------- Optional NoSQL-style data ----------
CREATE TABLE match_events (
    match_id BIGINT PRIMARY KEY,
    events   JSONB                              -- round-by-round: first blood, clutches, economy
);
CREATE INDEX idx_events_gin ON match_events USING GIN (events);
```

---

## 8. Dataset Plan

**Source:** synthetic, generated in Python (numpy, Faker, random). Do not copy real tournament data; model realistic distributions.

| Table | Rows | Notes |
|---|---|---|
| dim_time | ~8,760–17,520 | hourly for 1–2 years |
| dim_player | 300–400 | gamer tags, countries (India, Korea, Brazil, USA, etc.), roles |
| dim_team | 30–40 | 8–10 players each, rosters change over time |
| dim_game | 3–4 | e.g. a tactical shooter, a battle royale, a MOBA-style game |
| dim_map | 12–16 | 4–6 per game |
| dim_tournament | 8–12 | tiers S/A/B with prize pools and date ranges |
| fact_match | 6,000+ | |
| fact_player_performance | 60,000+ | 10 players per match for 5v5 |
| player_rank_history | 3,000+ | generated from rating-point changes |

**Realism rules (these make the analytics meaningful):**
- Every player has a hidden **skill** value; kills, damage and win probability depend on it.
- Roles shift stats: Duelists have more kills and deaths, Supports more assists, Snipers a higher headshot rate.
- Teams have an Elo-style strength; match winners are drawn from the two teams' strengths.
- Each team has stronger and weaker maps (map-specific win-rate bias).
- Skill **drifts** over time: some players improve, some decline, so rank history shows promotions and demotions.
- Matches cluster on weekends and evenings and inside tournament date ranges; higher tiers have more matches in the playoff stage.
- A few players transfer teams mid-period.
- **Inject 5–8 "suspicious" players** with abnormal headshot rates and rating spikes so the anti-cheat trigger has something to catch.
- Rating points follow Elo: `change = K * (actual - expected)` with K around 25.

**Load order:** dim_time → dim_game → dim_map → other dimensions → fact_match → fact_player_performance (triggers fill rating and rank) → match_events.

---

## 9. OLAP Operations (queries to implement)

```sql
-- ROLL-UP: tournament-level → quarter → year of matches and avg rating
SELECT t.year, t.quarter, t.month, COUNT(*) AS rows_cnt, ROUND(AVG(f.rating),2) AS avg_rating
FROM fact_player_performance f JOIN dim_time t USING (time_key)
GROUP BY ROLLUP (t.year, t.quarter, t.month);

-- DRILL-DOWN: one tournament → stage → individual matches
SELECT m.stage, m.match_id, m.match_ts, m.team1_score, m.team2_score
FROM fact_match m JOIN dim_tournament tr USING (tournament_key)
WHERE tr.tournament_name = 'Example Championship 2025'
ORDER BY m.match_ts;

-- SLICE: only one game
SELECT p.role, ROUND(AVG(f.rating),2) AS avg_rating, ROUND(AVG(f.kills),1) AS avg_kills
FROM fact_player_performance f
JOIN dim_player p USING (player_key) JOIN dim_game g USING (game_key)
WHERE g.game_name = 'GameA'
GROUP BY p.role;

-- DICE: game + region + tier + weekend
SELECT tm.team_name, SUM((f.result='W')::int)::float / COUNT(*) AS win_rate
FROM fact_player_performance f
JOIN dim_team tm USING (team_key) JOIN dim_game g USING (game_key)
JOIN dim_tournament tr USING (tournament_key) JOIN dim_time t USING (time_key)
WHERE g.game_name = 'GameA' AND tr.tier IN ('S','A')
  AND tm.region = 'Asia' AND t.is_weekend
GROUP BY tm.team_name;

-- CUBE: every combination of game, role and tournament tier
SELECT g.game_name, p.role, tr.tier, ROUND(AVG(f.rating),2) AS avg_rating
FROM fact_player_performance f
JOIN dim_game g USING (game_key) JOIN dim_player p USING (player_key)
JOIN dim_tournament tr USING (tournament_key)
GROUP BY CUBE (g.game_name, p.role, tr.tier);

-- PIVOT-style: team win-rate per map
SELECT tm.team_name,
  ROUND(100.0*AVG((f.result='W')::int) FILTER (WHERE mp.map_name='MapA'),1) AS map_a,
  ROUND(100.0*AVG((f.result='W')::int) FILTER (WHERE mp.map_name='MapB'),1) AS map_b
FROM fact_player_performance f
JOIN dim_team tm USING (team_key) JOIN dim_map mp USING (map_key)
GROUP BY tm.team_name;

-- WINDOW: leaderboard with RANK, and 10-match moving average of rating
SELECT player_key, match_ts, rating,
  ROUND(AVG(rating) OVER (PARTITION BY player_key ORDER BY match_ts
        ROWS BETWEEN 9 PRECEDING AND CURRENT ROW),2) AS form_10,
  RANK() OVER (PARTITION BY game_key ORDER BY rating DESC) AS game_rank
FROM fact_player_performance;

-- TEMPORAL "as-of": what was the player's rank on 1 June 2025?
SELECT rank_tier, rating_points
FROM player_rank_history
WHERE player_key = 42 AND game_key = 1
  AND valid_from <= '2025-06-01'
  AND (valid_to IS NULL OR valid_to > '2025-06-01');

-- NTILE: split players into rating quartiles
SELECT player_key, AVG(rating) AS avg_rating,
       NTILE(4) OVER (ORDER BY AVG(rating) DESC) AS quartile
FROM fact_player_performance GROUP BY player_key;
```

**Business questions to answer in the report:**
1. Who are the top 10 players per game by rating (minimum 50 matches)?
2. Which role performs best in each game?
3. Which teams are strongest on which maps?
4. How did a given player's rating and rank change over time?
5. Do higher-tier tournaments produce different average performance?
6. Does weekend or evening play affect results?
7. Which players show suspicious statistics?
8. Which players improved the most between the first and second half of the period?

---

## 10. Functions, Triggers and Stored Procedures

### 10.1 Function: composite player rating
Baseline 1.0 means an average player.
```sql
CREATE OR REPLACE FUNCTION fn_player_rating(
    p_kills INT, p_deaths INT, p_assists INT, p_damage INT, p_rounds INT)
RETURNS NUMERIC AS $$
DECLARE kpr NUMERIC; dpr NUMERIC; apr NUMERIC; adr NUMERIC;
BEGIN
  IF p_rounds = 0 THEN RETURN 0; END IF;
  kpr := p_kills::NUMERIC / p_rounds;
  dpr := GREATEST(p_deaths::NUMERIC / p_rounds, 0.1);
  apr := p_assists::NUMERIC / p_rounds;
  adr := p_damage::NUMERIC / p_rounds;
  RETURN ROUND(0.35*(kpr/0.70) + 0.15*(apr/0.25)
             + 0.30*(adr/75.0) + 0.20*(0.70/dpr), 2);
END; $$ LANGUAGE plpgsql IMMUTABLE;
```

### 10.2 Function: rank tier from points
```sql
CREATE OR REPLACE FUNCTION fn_rank_tier(pts INT) RETURNS VARCHAR AS $$
  SELECT CASE
    WHEN pts < 1000 THEN 'Bronze'   WHEN pts < 1400 THEN 'Silver'
    WHEN pts < 1800 THEN 'Gold'     WHEN pts < 2200 THEN 'Platinum'
    WHEN pts < 2600 THEN 'Diamond'  ELSE 'Immortal' END;
$$ LANGUAGE sql IMMUTABLE;
```

### 10.3 Trigger: auto-calculate rating (BEFORE INSERT)
Fills `rating` and `time_key` automatically on every new performance row.
```sql
CREATE OR REPLACE FUNCTION trg_set_rating() RETURNS TRIGGER AS $$
BEGIN
  NEW.rating := fn_player_rating(NEW.kills, NEW.deaths, NEW.assists,
                                 NEW.damage, NEW.rounds_played);
  NEW.time_key := TO_CHAR(NEW.match_ts,'YYYYMMDDHH24')::INT;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;

CREATE TRIGGER trg_perf_before_insert
BEFORE INSERT ON fact_player_performance
FOR EACH ROW EXECUTE FUNCTION trg_set_rating();
```

### 10.4 Trigger: suspicious-activity detection (AFTER INSERT, active database)
Flag a row when headshot ratio is above 75% with at least 15 kills, or rating is above 2.5. Flag the player when 3 or more alerts occur in the last 10 matches.
```sql
CREATE OR REPLACE FUNCTION trg_detect_suspicious() RETURNS TRIGGER AS $$
DECLARE hs_ratio NUMERIC;
BEGIN
  hs_ratio := CASE WHEN NEW.kills = 0 THEN 0
                   ELSE NEW.headshots::NUMERIC / NEW.kills END;
  IF (hs_ratio > 0.75 AND NEW.kills >= 15) OR NEW.rating > 2.5 THEN
    INSERT INTO suspicious_activity_log(player_key, match_id, reason)
    VALUES (NEW.player_key, NEW.match_id,
            FORMAT('HS ratio %.2f, rating %.2f', hs_ratio, NEW.rating));

    IF (SELECT COUNT(*) FROM suspicious_activity_log
        WHERE player_key = NEW.player_key
          AND detected_at > now() - INTERVAL '30 days') >= 3 THEN
      UPDATE dim_player SET is_flagged = TRUE WHERE player_key = NEW.player_key;
    END IF;
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;

CREATE TRIGGER trg_perf_after_insert
AFTER INSERT ON fact_player_performance
FOR EACH ROW EXECUTE FUNCTION trg_detect_suspicious();
```
*Note:* for bulk loading, either disable this trigger during the load and run the same logic as a batch query afterwards, or set the alert window by `match_ts` instead of `now()` so that historic data is judged by its own dates.

### 10.5 Procedure: update rank and keep history (temporal logic)
`sp_update_rank(player, game, points_change, ts)`:
1. Read the current row (`valid_to IS NULL`).
2. Compute new points and `fn_rank_tier(new_points)`.
3. If the tier changed, set the current row's `valid_to = ts` and insert a new row with `valid_from = ts`; otherwise update only the points in place (or keep one history row per match if you want full granularity).

This produces a proper timeline of promotions and demotions.

### 10.6 Procedure: refresh and report
- `sp_refresh_all_views()` runs `REFRESH MATERIALIZED VIEW CONCURRENTLY` on every view.
- `sp_player_report(player_key)` returns lifetime stats, best map, current rank, and recent form (uses a cursor or `RETURNS TABLE`).
- `sp_archive_old_partitions()` detaches partitions older than 18 months.

---

## 11. Performance Layer

### 11.1 Indexes
| Index | Purpose |
|---|---|
| B-tree on `fact_player_performance(player_key)`, `(team_key)`, `(game_key)` | Foreign-key joins and filters |
| Composite `(player_key, match_ts)` | Player history and moving averages |
| **BRIN** on `match_ts` | Very small index for time-ordered data |
| **Hash** on `dim_player(gamer_tag)` | Equality lookup by tag |
| Partial index `WHERE rating > 2.0` | Fast outlier / anti-cheat queries |
| Covering index `(game_key) INCLUDE (rating, kills)` | Index-only scans |
| **GIN** on `match_events(events)` | JSONB search |
| Bitmap behaviour | Run a query with two indexed filters and show `BitmapAnd` / `Bitmap Heap Scan` in `EXPLAIN` |

### 11.2 Materialized views
```sql
CREATE MATERIALIZED VIEW mv_leaderboard AS
SELECT g.game_name, p.player_key, p.gamer_tag,
       COUNT(*) AS matches,
       ROUND(AVG(f.rating),2) AS avg_rating,
       ROUND(100.0*SUM(f.headshots)/NULLIF(SUM(f.kills),0),1) AS hs_pct,
       ROUND(100.0*AVG((f.result='W')::int),1) AS win_pct,
       RANK() OVER (PARTITION BY g.game_name ORDER BY AVG(f.rating) DESC) AS rnk
FROM fact_player_performance f
JOIN dim_player p USING (player_key) JOIN dim_game g USING (game_key)
GROUP BY g.game_name, p.player_key, p.gamer_tag
HAVING COUNT(*) >= 50;

CREATE UNIQUE INDEX ON mv_leaderboard (game_name, player_key);

-- Also create:
--   mv_team_map_winrate       (team, map, matches, win_pct)
--   mv_monthly_player_stats   (player, year, month, avg_rating, kills)
--   mv_tournament_summary     (tournament, matches, avg_rating, top_player)
```

### 11.3 Partitioning
- Range-partition both facts by month on `match_ts`.
- Optional advanced step: **sub-partition by game** (`PARTITION BY LIST (game_key)` inside each month) to show composite partitioning.
- Show partition pruning in `EXPLAIN` for a single-month query.
- Create DEFAULT partitions for out-of-range rows.

### 11.4 Query optimization experiment
Run each test query under four configurations and record planning time, execution time, scan type and rows scanned:

| Config | Setup |
|---|---|
| A. Baseline | No indexes, no partitions |
| B. + Indexes | B-tree, BRIN, composite |
| C. + Partitioning | Monthly partitions |
| D. + Materialized view | Query reads from the MV |

Test queries: (1) top 10 players per game, (2) one player's 10-match moving average, (3) team win-rate per map. Use `EXPLAIN (ANALYZE, BUFFERS)`. Present results as a table and bar chart.

---

## 12. Technology Stack

| Layer | Tool |
|---|---|
| Database | PostgreSQL 15+ (JSONB for the NoSQL-style bonus) |
| Data generation / ETL | Python 3 (pandas, numpy, Faker, psycopg2 / SQLAlchemy) |
| Dashboard | Streamlit + Plotly |
| Admin / query tool | pgAdmin or DBeaver |
| ER / schema diagrams | dbdiagram.io, draw.io |
| Version control | Git / GitHub |

(Optional alternative: MySQL works for most features but has weaker partitioning, no BRIN and no materialized views, so PostgreSQL is recommended.)

---

## 13. Dashboard (Streamlit) Pages

1. **Overview:** total matches, players, teams, tournaments, open alerts.
2. **Leaderboard:** filter by game, role, tier, region (slice and dice); reads `mv_leaderboard`.
3. **Player profile:** radar chart (KPR, ADR, headshot %, assists, win %), rating trend with the 10-match moving average, rank-history timeline, and an "as-of date" rank lookup.
4. **Team analysis:** head-to-head comparison, win-rate heatmap by map.
5. **Tournament explorer:** drill from tournament to stage to match.
6. **Time analysis:** roll-up selector (year, quarter, month, week), weekday vs weekend activity.
7. **Anti-cheat alerts:** table from `suspicious_activity_log`, flagged players, review button.
8. **Performance page (optional):** the optimization experiment results.

---

## 14. Project Folder Structure

```
esports-analytics-dwh/
├── sql/
│   ├── 01_dimensions.sql
│   ├── 02_facts_partitioned.sql
│   ├── 03_temporal_and_support_tables.sql
│   ├── 04_functions_triggers_procs.sql
│   ├── 05_indexes.sql
│   ├── 06_materialized_views.sql
│   ├── 07_olap_queries.sql
│   └── 08_performance_tests.sql
├── data_generator/
│   └── generate_data.py
├── app/
│   └── dashboard.py
├── report/
│   └── (PDF, diagrams, screenshots)
└── README.md
```

---

## 15. Implementation Plan (suggested 4 weeks)

| Week | Tasks |
|---|---|
| 1 | Finalize schema and diagrams, create tables and partitions, write the data generator |
| 2 | Load data, validate counts, OLAP queries, indexes |
| 3 | Functions, triggers, rank procedure, materialized views, optimization experiments |
| 4 | Streamlit dashboard, testing, screenshots, report, viva preparation |

---

## 16. Project Report Outline (PDF)

1. **Introduction & Problem Definition:** esports industry background, problem statement, objectives, scope.
2. **Literature Survey:** data warehousing and star/galaxy schemas (Kimball), OLAP, temporal databases, Elo rating system, player-rating methods used in esports, anti-cheat statistical detection. Cite 5–8 sources.
3. **System Architecture:** diagram from Section 6, tech stack, data flow.
4. **Database Design:** ER diagram, galaxy schema diagram, data dictionary, grain statements for both facts, discussion of conformed dimensions and the team-on-fact design decision.
5. **Implementation Details:** data generation logic, DDL, partitions, indexes, rating function, triggers, rank procedure, materialized views, dashboard.
6. **Results & Analysis:** OLAP outputs and charts, `EXPLAIN ANALYZE` comparison table, trigger demonstrations (before and after), temporal as-of query demo, answers to the business questions.
7. **Conclusion & Future Scope:** summary and the ideas in Section 18.

**Appendices:** SQL scripts, Python code, screenshots.

---

## 17. Likely Viva Questions

1. What is a galaxy schema and why did you choose it? *(Two fact tables with different grains share conformed dimensions.)*
2. What is the grain of each fact table?
3. What is a conformed dimension? Which of yours are shared?
4. How is your temporal table different from a normal table? What do `valid_from` and `valid_to` do?
5. Explain roll-up, drill-down, slice and dice with examples from your project.
6. Why did you store `team_key` in the fact table instead of the player dimension? *(Players transfer; this preserves history without SCD complexity. SCD Type 2 is the alternative.)*
7. How does your rating formula work, and why is it better than raw kills?
8. What is a materialized view and how do you keep your leaderboard fresh? *(`REFRESH MATERIALIZED VIEW CONCURRENTLY`, needs a unique index.)*
9. What is partition pruning? Why range partition on match time?
10. PostgreSQL has no bitmap index. How did you handle that? *(Bitmap index scans; explain bit-vector concept for low-cardinality columns.)*
11. How does the anti-cheat trigger work, and what are the drawbacks of row-level triggers on a large fact table? *(Insert overhead; move to batch for bulk loads.)*
12. Where did you use window functions, and why?

---

## 18. Future Scope

- Live data ingestion from game APIs and streaming (Kafka).
- Machine-learning match-outcome prediction and player-performance forecasting.
- Better anti-cheat using anomaly detection (isolation forest) on the stored stats.
- MongoDB for full round-by-round event logs (NoSQL integration).
- Graph database (Neo4j) for teammate and transfer networks.
- Distributed database for multi-region tournament data.
- Fantasy-league and betting-odds analytics (with ethical safeguards).

---

## 19. Notes and Decisions Already Made

- Chosen idea: **Esports / Gaming Match Analytics** (idea #4 from the unique-ideas list).
- Database: PostgreSQL, because of better partitioning, materialized views, BRIN indexes and JSONB.
- Galaxy schema chosen to impress evaluators and demonstrate conformed dimensions.
- The data is synthetic; state in the report that distributions are modelled on typical esports statistics and no real player data is used.
- True bitmap indexes do not exist in PostgreSQL; show bitmap index scans in `EXPLAIN` and state this in the report.
- The primary key of a partitioned table must include the partition key, so a foreign key from the performance fact to `fact_match` is not defined; `match_id` is kept as a degenerate dimension and integrity is checked in ETL.
- Use generic or fictional game, map and tournament names in the data to avoid trademark issues.

---

## 20. Suggested Build Order for the Next Chat

1. Create dimensions, both partitioned facts and the temporal table (Section 7).
2. Write `generate_data.py` following the realism rules (Section 8), including injected suspicious players and team transfers.
3. Load data and validate row counts.
4. Add functions, triggers and procedures (Section 10).
5. Add indexes and materialized views (Section 11).
6. Run OLAP queries (Section 9) and the optimization experiment (Section 11.4).
7. Build the Streamlit dashboard (Section 13).
8. Write the report chapter by chapter (Section 16).
