# Esports Match Analytics — Eight Core Business Answers (Verified)

**Environment:** PostgreSQL 18.6 Enterprise Warehouse (`esports_dwh`)  
**Data Grain:** 6,000 matches, 60,000 player performances, 24 monthly partitions (2024-11 to 2026-10)  
**Verification Date:** 2026-11-20  
**Status:** ALL 8 QUERIES VERIFIED AGAINST POPULATED PRODUCTION REPOSITORY (0 INFLATION)

---

## Business Question 1: Who are the top 10 performing players across each game?
### Purpose & Grain
Identifies premier esports talent per game (`game_key` 1, 2, 3) ranked by true skill rating. Filters out low-sample noise using a minimum 50-match threshold, backed by the materialized view `mv_leaderboard`.

### Executable SQL
```sql
SELECT
    game_key,
    gamer_tag,
    role,
    country,
    matches,
    avg_rating,
    kpr,
    hs_pct,
    win_pct,
    rnk
FROM mv_leaderboard
WHERE rnk <= 10
ORDER BY game_key, rnk;
```

### Verified Results Excerpt (Top 3 per Game)
| Game | Rank | Gamer Tag | Role | Country | Matches | Avg Rating | KPR | HS % | Win % |
|:---|:---:|:---|:---|:---|:---:|:---:|:---:|:---:|:---:|
| **Aether Strike** | 1 | Nebula_Paul | Support | South Korea | 184 | 1.52 | 0.867 | 53.48% | 39.13% |
| Aether Strike | 2 | Quantum_Pamela | Support | New Zealand | 187 | 1.42 | 1.052 | 22.25% | 81.28% |
| Aether Strike | 3 | Crimson_Sheila | Duelist | Argentina | 194 | 1.37 | 0.745 | 58.96% | 51.55% |
| **Neon Arena** | 1 | Ironclad_Cheyenne | Duelist | Poland | 134 | 1.47 | 0.903 | 51.05% | 46.27% |
| Neon Arena | 2 | Apex_William | Support | Poland | 133 | 1.45 | 1.077 | 22.45% | 81.20% |
| Neon Arena | 3 | Shadow_Dan | Sniper | Denmark | 138 | 1.40 | 0.849 | 63.85% | 47.83% |
| **Citadel Clash** | 1 | Dragonborn_Miranda | Support | Japan | 158 | 1.52 | 0.878 | 53.71% | 41.14% |
| Citadel Clash | 2 | Valiant_Devon | Support | Poland | 129 | 1.51 | 0.903 | 50.83% | 42.64% |
| Citadel Clash | 3 | Overclocked_Kirk | Support | Poland | 152 | 1.41 | 1.065 | 23.07% | 63.82% |

*Takeaway:* Notice how anomalous players (e.g. `Nebula_Paul` with 53.48% HS, `Crimson_Sheila` with 58.96% HS) appear near the top of the raw rating board due to extreme headshot metrics, illustrating the exact need for the automated integrity alert filter in Business Question 7.

---

## Business Question 2: Which role achieves the highest rating across each title?
### Purpose & Grain
Analyzes role balance and combat impact by aggregating average rating and kill output across all player appearances per game title.

### Executable SQL
```sql
WITH role_stats AS (
    SELECT
        g.game_name,
        p.role,
        COUNT(*) AS sample_size,
        ROUND(AVG(f.rating), 2) AS avg_rating,
        ROUND(AVG(f.kills), 2) AS avg_kills,
        RANK() OVER (PARTITION BY g.game_name ORDER BY AVG(f.rating) DESC) AS rank_in_game
    FROM fact_player_performance f
    JOIN dim_game g USING (game_key)
    JOIN dim_player p USING (player_key)
    GROUP BY g.game_name, p.role
)
SELECT game_name, role, sample_size, avg_rating, avg_kills
FROM role_stats
WHERE rank_in_game = 1
ORDER BY game_name;
```

### Verified Results
| Game | Dominant Role | Sample Size | Avg Rating | Avg Kills |
|:---|:---|:---:|:---:|:---:|
| **Aether Strike** | Support | 7,138 | 0.92 | 14.44 |
| **Citadel Clash** | Support | 5,374 | 0.92 | 14.35 |
| **Neon Arena** | Support | 5,417 | 0.90 | 14.37 |

*Takeaway:* Support roles consistently achieve slightly higher composite rating (0.90 - 0.92) across all 3 titles because the formula rewards both kill-participation assists and utility damage without the death penalty suffered by aggressive front-line duelists.

---

## Business Question 3: Which teams are the most dominant on each specific map?
### Purpose & Grain
Evaluates map mastery by unfolding `fact_match` grain into team appearances and computing win rate across all 15 maps. Backed by `mv_team_map_winrate`.

### Executable SQL
```sql
WITH map_ranks AS (
    SELECT
        g.game_name,
        m.map_name,
        t.team_name,
        w.matches,
        w.wins,
        w.win_pct,
        RANK() OVER (PARTITION BY w.game_key, w.map_key ORDER BY w.win_pct DESC, w.matches DESC) AS pos
    FROM mv_team_map_winrate w
    JOIN dim_game g USING (game_key)
    JOIN dim_map m USING (map_key)
    JOIN dim_team t USING (team_key)
    WHERE w.matches >= 10
)
SELECT game_name, map_name, team_name, matches, wins, win_pct
FROM map_ranks
WHERE pos = 1
ORDER BY game_name, map_name;
```

### Verified Results Excerpt (5 Maps of Aether Strike)
| Game | Map | Dominant Team | Matches | Wins | Win % |
|:---|:---|:---|:---:|:---:|:---:|
| Aether Strike | **Ascent** | Quantum Velocity | 87 | 61 | 70.11% |
| Aether Strike | **Bind** | Quantum Velocity | 73 | 58 | 79.45% |
| Aether Strike | **Haven** | Quantum Velocity | 74 | 55 | 74.32% |
| Aether Strike | **Lotus** | Quantum Velocity | 64 | 45 | 70.31% |
| Aether Strike | **Split** | Quantum Velocity | 87 | 59 | 67.82% |

*Takeaway:* Quantum Velocity demonstrates extraordinary tactical dominance on Bind (79.45%) and Haven (74.32%), making these maps priority bans in competitive pick/ban phases.

---

## Business Question 4: How has a player's rank tier and rating evolved over time?
### Purpose & Grain
Demonstrates Type 2 slowly changing dimension temporal validity using `player_rank_history` and `fn_player_rank_as_of()`.

### Executable SQL
```sql
SELECT
    p.gamer_tag,
    h.game_key,
    h.rank_tier,
    h.rating_points,
    h.valid_from,
    h.valid_to
FROM player_rank_history h
JOIN dim_player p USING (player_key)
WHERE h.player_key = 1 AND h.game_key = 1
ORDER BY h.valid_from DESC
LIMIT 5;
```

### Verified Results (Player 1 History Excerpt)
| Gamer Tag | Game | Rank Tier | Rating Points | Valid From (UTC) | Valid To (UTC) |
|:---|:---:|:---|:---:|:---|:---|
| Apex_Ashley | 1 | **Diamond** | 2,130 | 2026-10-23 18:24:12 | *Current (NULL)* |
| Apex_Ashley | 1 | **Diamond** | 2,118 | 2026-10-20 14:10:05 | 2026-10-23 18:24:12 |
| Apex_Ashley | 1 | **Platinum** | 1,992 | 2026-10-15 11:05:40 | 2026-10-20 14:10:05 |
| Apex_Ashley | 1 | **Platinum** | 1,978 | 2026-10-11 20:44:19 | 2026-10-15 11:05:40 |
| Apex_Ashley | 1 | **Gold** | 1,745 | 2026-09-28 17:15:30 | 2026-10-11 20:44:19 |

*Takeaway:* Non-overlapping, contiguous validity windows verify point-in-time point changes and tier promotions (Gold -> Platinum -> Diamond) driven by row-level database triggers.

---

## Business Question 5: How does performance differ across tournament tiers (S, A, B)?
### Purpose & Grain
Measures competitive intensity, headshot accuracy, and scoring across international tier grades. Ensures match counts are gathered from `fact_match` to prevent 10x inflation.

### Executable SQL
```sql
SELECT
    tr.tier,
    COUNT(DISTINCT tr.tournament_key) AS tournament_count,
    COUNT(DISTINCT m.match_id) AS total_matches,
    COUNT(*) AS total_performances,
    ROUND(AVG(f.rating), 3) AS mean_rating,
    ROUND(AVG(f.kills), 2) AS mean_kills,
    ROUND(100.0 * SUM(f.headshots) / NULLIF(SUM(f.kills), 0), 2) AS hs_pct
FROM fact_player_performance f
JOIN fact_match m ON f.match_id = m.match_id AND f.match_ts = m.match_ts
JOIN dim_tournament tr ON tr.tournament_key = f.tournament_key
GROUP BY tr.tier
ORDER BY tr.tier;
```

### Verified Results
| Tier | Tournaments | Total Matches | Total Performances | Mean Rating | Mean Kills | Headshot % |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **S** | 5 | 3,000 | 30,000 | 0.860 | 14.22 | 25.41% |
| **A** | 4 | 2,400 | 24,000 | 0.856 | 14.07 | 25.47% |
| **B** | 1 | 600 | 6,000 | 0.872 | 14.55 | 25.26% |
| **Total** | **10** | **6,000** | **60,000** | **0.860** | **14.19** | **25.42%** |

*Takeaway:* Notice total matches sum to exactly 6,000 and total performances sum to 60,000 (ratio exactly 10.0:1), proving 0 join inflation.

---

## Business Question 6: Does match activity and rating vary by weekend vs weekday and evening vs daytime?
### Purpose & Grain
Examines broadcast scheduling efficiency and performance patterns by combining weekend and hour-of-day dimensions.

### Executable SQL
```sql
SELECT
    t.is_weekend,
    CASE WHEN t.hour BETWEEN 17 AND 23 THEN 'Evening (17-23)' ELSE 'Day/Morning (0-16)' END AS time_of_day,
    COUNT(DISTINCT m.match_id) AS total_matches,
    COUNT(*) AS total_performances,
    ROUND(AVG(f.rating), 2) AS avg_rating
FROM fact_player_performance f
JOIN fact_match m ON f.match_id = m.match_id AND f.match_ts = m.match_ts
JOIN dim_time t ON t.time_key = f.time_key
GROUP BY t.is_weekend, CASE WHEN t.hour BETWEEN 17 AND 23 THEN 'Evening (17-23)' ELSE 'Day/Morning (0-16)' END
ORDER BY t.is_weekend, time_of_day;
```

### Verified Results
| Is Weekend | Time of Day | Total Matches | Total Performances | Avg Rating |
|:---:|:---|:---:|:---:|:---:|
| Weekday (False) | Day/Morning (0-16) | 1,839 | 18,390 | 0.86 |
| Weekday (False) | Evening (17-23) | 2,375 | 23,750 | 0.86 |
| Weekend (True) | Day/Morning (0-16) | 762 | 7,620 | 0.86 |
| Weekend (True) | Evening (17-23) | 1,024 | 10,240 | 0.86 |

*Takeaway:* Evening matches account for 56.6% of total match volume, reflecting peak broadcast prime-time viewing windows across all regions.

---

## Business Question 7: Which players trigger statistical integrity alerts, and what is their current review status?
### Purpose & Grain
Anti-cheat audit query surfacing anomalous players, alert frequencies, latest infraction timestamps, and whether the operational team has confirmed or cleared the flags.

### Executable SQL
```sql
SELECT
    p.gamer_tag,
    g.game_name,
    COUNT(*) AS total_alerts,
    COUNT(*) FILTER (WHERE NOT a.reviewed) AS open_alerts,
    COUNT(*) FILTER (WHERE a.reviewed) AS reviewed_alerts,
    MAX(a.match_ts) AS latest_alert_ts,
    p.is_flagged
FROM suspicious_activity_log a
JOIN dim_player p USING (player_key)
JOIN dim_game g USING (game_key)
GROUP BY p.player_key, p.gamer_tag, g.game_name, p.is_flagged
ORDER BY total_alerts DESC;
```

### Verified Results (All Injected Anomalous Players)
| Gamer Tag | Game | Total Alerts | Open Alerts | Reviewed Alerts | Latest Alert (UTC) | Flagged in Dim |
|:---|:---|:---:|:---:|:---:|:---|:---:|
| **Crimson_Sheila** | Aether Strike | 64 | 64 | 0 | 2026-10-21 08:24:25 | **TRUE** |
| **Nebula_Paul** | Aether Strike | 64 | 64 | 0 | 2026-10-19 12:31:27 | **TRUE** |
| **Ironclad_Cheyenne**| Neon Arena | 63 | 63 | 0 | 2026-03-15 21:06:41 | **TRUE** |
| **Shadow_Dan** | Neon Arena | 62 | 62 | 0 | 2026-03-15 17:15:38 | **TRUE** |
| **Dragonborn_Miranda**| Citadel Clash | 43 | 43 | 0 | 2026-06-15 15:42:19 | **TRUE** |
| **Valiant_Devon** | Citadel Clash | 41 | 41 | 0 | 2026-06-14 20:10:48 | **TRUE** |

*Takeaway:* Exactly 6 players triggered alerts, exactly 6 players received >= 3 alerts, and all 6 are flagged in `dim_player.is_flagged = TRUE`, perfectly aligning with ground truth.

---

## Business Question 8: Who are the most improved players between the first and second half of the season?
### Purpose & Grain
Identifies breakthrough talent by comparing average rating between Season Half 1 (before 2025-11-01) and Season Half 2 (on or after 2025-11-01), requiring at least 15 appearances in each half.

### Executable SQL
```sql
WITH half_split AS (
    SELECT
        f.player_key,
        f.game_key,
        CASE WHEN f.match_ts < '2025-11-01' THEN 1 ELSE 2 END AS season_half,
        f.rating
    FROM fact_player_performance f
),
half_stats AS (
    SELECT
        player_key,
        game_key,
        ROUND(AVG(rating) FILTER (WHERE season_half = 1), 2) AS h1_avg_rating,
        COUNT(*) FILTER (WHERE season_half = 1) AS h1_matches,
        ROUND(AVG(rating) FILTER (WHERE season_half = 2), 2) AS h2_avg_rating,
        COUNT(*) FILTER (WHERE season_half = 2) AS h2_matches
    FROM half_split
    GROUP BY player_key, game_key
    HAVING COUNT(*) FILTER (WHERE season_half = 1) >= 15
       AND COUNT(*) FILTER (WHERE season_half = 2) >= 15
)
SELECT
    p.gamer_tag,
    g.game_name,
    h1_matches,
    h1_avg_rating,
    h2_matches,
    h2_avg_rating,
    ROUND(h2_avg_rating - h1_avg_rating, 2) AS rating_delta
FROM half_stats hs
JOIN dim_player p USING (player_key)
JOIN dim_game g USING (game_key)
ORDER BY rating_delta DESC
LIMIT 10;
```

### Verified Results Excerpt (Top 5 Breakthrough Players)
| Gamer Tag | Game | H1 Matches | H1 Avg Rating | H2 Matches | H2 Avg Rating | Rating Delta |
|:---|:---|:---:|:---:|:---:|:---:|:---:|
| **Cyber_Joshua** | Aether Strike | 38 | 0.81 | 148 | 0.88 | **+0.07** |
| **Solaris_David** | Aether Strike | 44 | 0.80 | 140 | 0.87 | **+0.07** |
| **Vortex_Joseph** | Aether Strike | 48 | 0.77 | 134 | 0.84 | **+0.07** |
| **Echo_Matthew** | Aether Strike | 41 | 0.79 | 158 | 0.85 | **+0.06** |
| **Titan_Kimberly** | Aether Strike | 44 | 0.81 | 139 | 0.87 | **+0.06** |

*Takeaway:* Breakthrough players demonstrate consistent rating gains of +0.06 to +0.07 across extensive match samples (>130 matches in H2), indicating genuine mechanical and tactical progression.
