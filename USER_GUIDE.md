# MATCH/INTEL — Terminal User & Scouting Guide

**System:** MATCH/INTEL Esports Scouting & Analytics Terminal  
**UI Host:** Streamlit 1.60 (`http://localhost:8501`)  

---

## Navigation & Page Capabilities

### 1. Overview & Warehouse Health (`pages/01_overview.py`)
- **Key Metrics:** Inspect total matches (6,000), performances (60,000), active pro players (360), esports teams (36), tournaments (10), and open integrity alerts.
- **Visuals:** 24-month match volume area chart and match share by game donut chart.
- **Recent Activity:** View recent tournament circuits and global top-5 player standings.

### 2. Competitive Leaderboards (`pages/02_leaderboard.py`)
- **Data Source:** Precomputed materialized view `mv_leaderboard`.
- **Filters:** Filter by Game title, Player Role (Duelist, Support, Sniper, IGL), minimum matches slider (default 50), and display limits.
- **Rank Interpretation:** Ranks reflect `RANK() OVER (PARTITION BY game_key ORDER BY avg_rating DESC)` on aggregated pro records.

### 3. Player Insights & Scouting Profile (`pages/03_player_profile.py`)
- **Player Autocomplete:** Search across all 360 professional players by gamer tag.
- **Normalized Radar Chart:** 5-axis calibrated radar comparing Combat (KPR), Precision (HS%), Impact (ADR), Win %, and Rating on a 0–100 relative scale.
- **10-Match Moving Form:** Line chart displaying individual match ratings alongside a 10-match moving average.
- **Temporal As-Of Lookup:** Interactive date/time picker executing `fn_player_rank_as_of()`, returning historical tier and points at that exact historical moment.
- **Match Log:** Chronological table of recent matches with MVP badges and rank point deltas.

### 4. Team Comparison & Map Matrix (`pages/04_team_analysis.py`)
- **Head-to-Head Record:** Direct match count, wins, and average round scores between Team A and Team B.
- **Map Win Rate Heatmap:** Visual comparison of win percentages across all competitive maps using unfolded match grains from `mv_team_map_winrate`.

### 5. Tournament Explorer & 3-Level Drilldown (`pages/05_tournament_explorer.py`)
- **Level 1 (Tournament):** Select international circuits by tier (S, A, B) and inspect prize purse and match volume.
- **Level 2 (Stage):** Filter by Group, Playoff, or Final stages and select individual matches.
- **Level 3 (Match & Players):** Drill down to match metadata and the complete roster of all 10 participating players with kills, deaths, assists, damage, rating, and MVP flags.

### 6. Temporal & Time Analysis (`pages/06_time_analysis.py`)
- **Monthly Rollup:** Hierarchical `ROLLUP` table showing Year &rarr; Quarter &rarr; Month subtotals.
- **Weekend vs Evening:** Analyzes match volume and combat rating between weekend broadcast days and weekday schedules, highlighting evening prime-time viewing windows.
- **24-Hour Activity:** Scheduling profile across UTC hours 0–23.

### 7. Statistical Integrity & Anti-Cheat Feed (`pages/07_suspicious_activity.py`)
- **Alert Feed:** Real-time log of statistical anomaly alerts triggered by active database rules.
- **Local Admin Review Action:** Select an unreviewed alert, choose verdict (`CONFIRMED`, `DISMISSED`, `ESCALATED`), enter scouting match notes, and submit. Invokes `sp_review_alert()` and writes to `audit_log`.
- **System Audit Log:** Immutable audit trail of all historical review decisions.

### 8. Physical Design & Database Performance (`pages/08_db_performance.py`)
- **Benchmark Summary:** Empirical comparison of Baseline (A), Indexed (B), Partitioned (C), and Materialized View (D).
- **Interactive Query Plan Explorer:** Select and inspect raw machine-readable JSON execution plans from PostgreSQL 18.6.
