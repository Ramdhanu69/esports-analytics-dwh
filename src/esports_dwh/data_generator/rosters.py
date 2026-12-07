"""
Rosters and Transfers Generator.
Generates initial rosters and explicit transfer intervals for player_roster_history.
"""
import datetime
from typing import List, Dict, Any, Tuple
import numpy as np


def generate_roster_history(
    players: List[Dict[str, Any]],
    teams: List[Dict[str, Any]],
    start_date: datetime.date,
    rng: np.random.Generator
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """
    Creates player_roster_history intervals with at least 5-8 verified transfers.
    Returns (roster_history_rows, transfer_manifest).
    """
    history_rows = []
    transfers_manifest = []

    # Map teams by game
    teams_by_game = {}
    for t in teams:
        teams_by_game.setdefault(t["game_key"], []).append(t)

    # Base start timestamp
    start_ts = datetime.datetime.combine(start_date, datetime.time(0, 0))

    # Select 6 specific players to undergo mid-season transfers across identical game
    # Pick 2 players from game 1, 2 from game 2, 2 from game 3
    transfer_candidates = []
    for g_key in [1, 2, 3]:
        g_players = [p for p in players if p["game_key"] == g_key and p["is_active_roster"]]
        chosen = rng.choice(g_players, size=2, replace=False)
        transfer_candidates.extend(chosen)

    transfer_player_keys = {p["player_key"] for p in transfer_candidates}

    for player in players:
        p_key = player["player_key"]
        g_key = player["game_key"]
        t_key = player["team_key"]

        if p_key in transfer_player_keys:
            # Transfer occurs mid-season (around Oct 2025)
            transfer_day = int(rng.integers(300, 360))
            transfer_ts = start_ts + datetime.timedelta(days=transfer_day)

            # Pick another team in same game
            possible_teams = [t for t in teams_by_game[g_key] if t["team_key"] != t_key]
            new_team = rng.choice(possible_teams)
            new_team_key = new_team["team_key"]

            # First interval: start_ts -> transfer_ts
            history_rows.append({
                "player_key": p_key,
                "game_key": g_key,
                "team_key": t_key,
                "valid_from": start_ts.isoformat(),
                "valid_to": transfer_ts.isoformat()
            })

            # Second interval: transfer_ts -> NULL (current)
            history_rows.append({
                "player_key": p_key,
                "game_key": g_key,
                "team_key": new_team_key,
                "valid_from": transfer_ts.isoformat(),
                "valid_to": None
            })

            transfers_manifest.append({
                "player_key": p_key,
                "gamer_tag": player["gamer_tag"],
                "game_key": g_key,
                "from_team_key": t_key,
                "to_team_key": new_team_key,
                "transfer_ts": transfer_ts.isoformat()
            })
        else:
            # Stable roster for full period
            history_rows.append({
                "player_key": p_key,
                "game_key": g_key,
                "team_key": t_key,
                "valid_from": start_ts.isoformat(),
                "valid_to": None
            })

    return history_rows, transfers_manifest
