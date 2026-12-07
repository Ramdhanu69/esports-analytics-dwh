"""
Match and Performance Generator.
Generates 6,000+ matches with exactly 10 players each (60,000+ performances).
Injects controlled statistical anomalies for 5-8 players.
"""
import datetime
import uuid
from typing import List, Dict, Any, Tuple
import numpy as np


def generate_matches_and_performances(
    entities: Dict[str, Any],
    roster_history: List[Dict[str, Any]],
    tournaments: List[Dict[str, Any]],
    rng: np.random.Generator,
    target_matches: int = 6000
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
    """
    Generates chronological matches and player performances.
    Returns (matches, performances, anomaly_ground_truth).
    """
    games = entities["games"]
    maps_by_game = {}
    for m in entities["maps"]:
        maps_by_game.setdefault(m["game_key"], []).append(m)

    teams_by_game = {}
    for t in entities["teams"]:
        teams_by_game.setdefault(t["game_key"], []).append(t)

    players_by_key = {p["player_key"]: p for p in entities["players"]}

    # Identify 6 specific anomalous players (2 per game)
    anomaly_manifest = []
    anomalous_player_keys = set()
    for g in games:
        g_players = [p for p in entities["players"] if p["game_key"] == g["game_key"]]
        chosen = rng.choice(g_players, size=2, replace=False)
        for c in chosen:
            anomalous_player_keys.add(c["player_key"])
            anomaly_manifest.append({
                "player_key": c["player_key"],
                "gamer_tag": c["gamer_tag"],
                "game_key": c["game_key"],
                "anomaly_type": "HIGH_HEADSHOT_AND_EXTREME_RATING"
            })

    # Prepare matches across tournaments
    matches = []
    performances = []
    
    # We distribute target_matches across the 10 tournaments
    matches_per_tournament = target_matches // len(tournaments)
    remainder = target_matches % len(tournaments)

    global_match_id = 1
    perf_id = 1
    batch_uuid = str(uuid.uuid4())

    # Build roster index by (player_key, game_key) -> list of intervals
    roster_lookup = {}
    for r in roster_history:
        key = (r["player_key"], r["game_key"])
        roster_lookup.setdefault(key, []).append(r)

    def get_team_at(p_key: int, g_key: int, dt_str: str) -> int:
        intervals = roster_lookup.get((p_key, g_key), [])
        for iv in intervals:
            v_from = iv["valid_from"]
            v_to = iv["valid_to"]
            if v_from <= dt_str and (v_to is None or dt_str < v_to):
                return iv["team_key"]
        return players_by_key[p_key]["team_key"]

    for t_idx, tourney in enumerate(tournaments):
        t_key = tourney["tournament_key"]
        g_key = tourney["game_key"]
        t_start = datetime.datetime.fromisoformat(tourney["start_date"] + "T00:00:00")
        t_end = datetime.datetime.fromisoformat(tourney["end_date"] + "T23:59:59")
        total_seconds = int((t_end - t_start).total_seconds())

        n_matches = matches_per_tournament + (1 if t_idx < remainder else 0)
        
        # Sample timestamps within tournament bounds with weekend / evening skew
        # We generate sorted timestamps to maintain strict chronological event ordering
        random_offsets = rng.integers(0, total_seconds, size=n_matches)
        random_offsets.sort()

        g_teams = teams_by_game[g_key]
        g_maps = maps_by_game[g_key]

        for m_i in range(n_matches):
            offset_sec = int(random_offsets[m_i])
            match_dt = t_start + datetime.timedelta(seconds=offset_sec)
            
            # Evening bias: if hour < 14, bias forward
            if match_dt.hour < 12 and rng.random() > 0.2:
                match_dt = match_dt.replace(hour=int(rng.integers(14, 23)))
            
            # Weekend bias: slightly more Friday/Saturday/Sunday
            match_ts_str = match_dt.strftime("%Y-%m-%d %H:%M:%S")
            time_key = int(match_dt.strftime("%Y%m%d%H"))

            # Pick two distinct teams in same game
            team_pair = rng.choice(g_teams, size=2, replace=False)
            team1 = team_pair[0]
            team2 = team_pair[1]
            team1_key = team1["team_key"]
            team2_key = team2["team_key"]

            # Pick map
            sel_map = rng.choice(g_maps)
            map_key = sel_map["map_key"]

            # Stage distribution
            if m_i < int(n_matches * 0.70):
                stage = "Group"
            elif m_i < int(n_matches * 0.90):
                stage = "Playoff"
            else:
                stage = "Final"

            # Determine match score (5v5 tactical rounds, e.g. first to 13 or similar)
            # Scores coherent with winner: winner >= 13, loser between 0 and 11
            w_score = int(rng.choice([13, 14, 16]))
            l_score = int(rng.integers(4, w_score - 1))
            total_rounds = w_score + l_score

            # Team 1 vs Team 2 winner selection based on team average latent skill
            # Identify active players for team 1 and team 2 at match_ts
            t1_players = [p for p in entities["players"] if p["game_key"] == g_key and get_team_at(p["player_key"], g_key, match_ts_str) == team1_key]
            t2_players = [p for p in entities["players"] if p["game_key"] == g_key and get_team_at(p["player_key"], g_key, match_ts_str) == team2_key]

            # Select exactly 5 distinct players for each team (prefer active, rotate reserve occasionally)
            if len(t1_players) < 5:
                t1_players = [p for p in entities["players"] if p["game_key"] == g_key][:5]
            if len(t2_players) < 5:
                t2_players = [p for p in entities["players"] if p["game_key"] == g_key][5:10]

            selected_t1 = list(rng.choice(t1_players, size=5, replace=False))
            selected_t2 = list(rng.choice(t2_players, size=5, replace=False))

            t1_skill = np.mean([p["latent_skill"] for p in selected_t1])
            t2_skill = np.mean([p["latent_skill"] for p in selected_t2])

            # Logistic win probability
            prob_t1 = 1.0 / (1.0 + np.exp(-(t1_skill - t2_skill)))
            prob_t1 = float(np.clip(prob_t1, 0.05, 0.95))
            prob_t2 = 1.0 - prob_t1

            if rng.random() < prob_t1:
                winner_key = team1_key
                team1_score = w_score
                team2_score = l_score
            else:
                winner_key = team2_key
                team1_score = l_score
                team2_score = w_score

            duration_min = round(float(total_rounds * rng.uniform(1.6, 2.4)), 2)

            match_row = {
                "match_id": global_match_id,
                "match_ts": match_ts_str,
                "time_key": time_key,
                "tournament_key": t_key,
                "game_key": g_key,
                "map_key": map_key,
                "team1_key": team1_key,
                "team2_key": team2_key,
                "winner_team_key": winner_key,
                "team1_score": team1_score,
                "team2_score": team2_score,
                "total_rounds": total_rounds,
                "duration_min": duration_min,
                "stage": stage,
                "load_batch_id": batch_uuid
            }
            matches.append(match_row)

            # Generate 10 player performances
            all_10 = [(p, team1_key, prob_t1 if team1_key == winner_key else prob_t1) for p in selected_t1] + \
                     [(p, team2_key, prob_t2 if team2_key == winner_key else prob_t2) for p in selected_t2]

            match_perf_rows = []
            for p, p_team_key, exp_prob in all_10:
                p_key = p["player_key"]
                is_win = (p_team_key == winner_key)
                result_char = "W" if is_win else "L"
                
                # Check if this player is in anomaly mode
                is_anomaly = (p_key in anomalous_player_keys) and (m_i % 3 == 0)

                role = p["role"]
                skill = p["latent_skill"]

                if is_anomaly:
                    # Injected Anomaly: extreme headshots and/or extreme rating
                    kills = int(rng.integers(22, 38))
                    headshots = int(np.clip(kills * rng.uniform(0.78, 0.95), 0, kills))
                    deaths = int(rng.integers(2, 6))
                    assists = int(rng.integers(4, 12))
                    damage = int(kills * rng.uniform(140, 180))
                    score = int(kills * 100 + assists * 25 + damage // 10)
                else:
                    # Realistic standard performance
                    base_k = max(2, int(total_rounds * (0.65 + 0.15 * skill) + rng.normal(0, 3)))
                    kills = int(np.clip(base_k, 0, total_rounds * 2))
                    
                    # Headshots <= kills
                    hs_rate = 0.35 if role == "Sniper" else 0.22
                    headshots = int(np.clip(rng.binomial(kills, hs_rate), 0, kills))
                    
                    base_d = max(1, int(total_rounds * (0.70 - 0.10 * skill) + rng.normal(0, 2)))
                    deaths = int(np.clip(base_d, 0, total_rounds))
                    
                    assists = int(np.clip(rng.poisson(3 + (2 if role == "Support" else 0)), 0, total_rounds))
                    damage = int(np.clip(kills * rng.uniform(70, 95) + assists * 20 + rng.normal(0, 100), 100, 5000))
                    score = int(kills * 80 + assists * 20 + damage // 10)

                # Approximate rating to determine MVP
                kpr = kills / max(total_rounds, 1)
                dpr = max(deaths / max(total_rounds, 1), 0.1)
                apr = assists / max(total_rounds, 1)
                adr = damage / max(total_rounds, 1)
                est_rating = round(0.35 * (kpr / 0.70) + 0.15 * (apr / 0.25) + 0.30 * (adr / 75.0) + 0.20 * (0.70 / dpr), 2)

                # Rank points delta based on Elo expectation: round(25 * (actual - expected))
                actual_win_num = 1 if is_win else 0
                points_delta = int(round(25.0 * (actual_win_num - exp_prob)))

                perf_row = {
                    "perf_id": perf_id,
                    "match_id": global_match_id,
                    "match_ts": match_ts_str,
                    "time_key": time_key,
                    "player_key": p_key,
                    "team_key": p_team_key,
                    "game_key": g_key,
                    "map_key": map_key,
                    "tournament_key": t_key,
                    "kills": kills,
                    "deaths": deaths,
                    "assists": assists,
                    "headshots": headshots,
                    "damage": damage,
                    "score": score,
                    "rounds_played": total_rounds,
                    "rating": est_rating,
                    "expected_win_prob": round(float(exp_prob), 4),
                    "rank_points_delta": points_delta,
                    "is_mvp": False,
                    "result": result_char,
                    "load_batch_id": batch_uuid
                }
                match_perf_rows.append(perf_row)
                perf_id += 1

            # Designate exactly 1 MVP: top rating from winning team
            winning_perfs = [pr for pr in match_perf_rows if pr["result"] == "W"]
            if winning_perfs:
                mvp_perf = max(winning_perfs, key=lambda x: x["rating"])
                mvp_perf["is_mvp"] = True

            performances.extend(match_perf_rows)
            global_match_id += 1

    return matches, performances, anomaly_manifest
