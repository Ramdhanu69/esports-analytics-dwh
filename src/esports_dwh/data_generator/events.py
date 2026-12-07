"""
JSONB Match Events Generator.
Generates structured round-by-round event objects for match_events table.
"""
from typing import List, Dict, Any
import numpy as np


def generate_match_events(
    matches: List[Dict[str, Any]],
    performances: List[Dict[str, Any]],
    rng: np.random.Generator,
    sample_size: int = 1000
) -> List[Dict[str, Any]]:
    """
    Generates rich JSONB round-by-round event arrays for matches.
    """
    events_by_match = []
    
    # Map performances by match_id
    perf_by_match = {}
    for p in performances:
        perf_by_match.setdefault(p["match_id"], []).append(p)

    # Sample matches or do all (sample_size matches for space/memory efficiency)
    target_matches = matches[:sample_size]

    weapon_types = ["Phantom", "Vandal", "Operator", "Sheriff", "Spectre"]

    for m in target_matches:
        m_id = m["match_id"]
        m_perfs = perf_by_match.get(m_id, [])
        total_rounds = m["total_rounds"]

        rounds_events = []
        for r_num in range(1, total_rounds + 1):
            round_kills = []
            num_kills = int(rng.integers(1, 5))
            for k in range(num_kills):
                if m_perfs:
                    killer = rng.choice(m_perfs)
                    victim = rng.choice(m_perfs)
                    weapon = rng.choice(weapon_types)
                    is_hs = bool(rng.random() < 0.25)
                    round_kills.append({
                        "killer_player_key": killer["player_key"],
                        "victim_player_key": victim["player_key"],
                        "weapon": weapon,
                        "headshot": is_hs,
                        "time_in_round_sec": int(rng.integers(15, 110))
                    })
            rounds_events.append({
                "round_number": r_num,
                "winner_team_key": m["winner_team_key"] if rng.random() > 0.4 else (m["team1_key"] if m["winner_team_key"] == m["team2_key"] else m["team2_key"]),
                "kills": round_kills,
                "spike_planted": bool(rng.random() < 0.65),
                "defused": bool(rng.random() < 0.30)
            })

        events_by_match.append({
            "match_id": m_id,
            "events": rounds_events
        })

    return events_by_match
