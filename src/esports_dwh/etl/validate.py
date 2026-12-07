"""
ETL Validation Module: Validates staging rows and writes rejects to etl_rejects.
"""
import uuid
from typing import List, Dict, Any, Tuple
from psycopg.types.json import Jsonb
from esports_dwh.db import get_db_cursor
from esports_dwh.logging_config import setup_logging

logger = setup_logging()


def validate_staging(
    batch_id: uuid.UUID,
    matches: List[Dict[str, Any]],
    performances: List[Dict[str, Any]],
    use_test_db: bool = False
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], int]:
    """
    Validates matches and performances for:
    - Exactly 10 players per match
    - 5 players per team
    - Score consistency with winner
    - Headshots <= kills
    - Non-negative stats
    Returns (valid_matches, valid_performances, rejected_count).
    """
    logger.info(f"Validating staging data for batch {batch_id}...")
    
    # Group performances by match_id
    perf_by_match = {}
    for p in performances:
        perf_by_match.setdefault(int(p["match_id"]), []).append(p)

    valid_matches = []
    valid_performances = []
    rejects = []

    for m in matches:
        m_id = int(m["match_id"])
        m_perfs = perf_by_match.get(m_id, [])

        # Check 1: Exactly 10 player performances
        if len(m_perfs) != 10:
            rejects.append((batch_id, "stg_match", str(m_id), "performance_count", f"Expected 10 perfs, found {len(m_perfs)}", Jsonb(m)))
            continue

        # Check 2: 10 distinct players
        p_keys = {int(p["player_key"]) for p in m_perfs}
        if len(p_keys) != 10:
            rejects.append((batch_id, "stg_match", str(m_id), "player_keys", f"Duplicate players in match: {len(p_keys)} unique", Jsonb(m)))
            continue

        # Check 3: Score coherence
        t1_score = int(m["team1_score"])
        t2_score = int(m["team2_score"])
        tot_rounds = int(m["total_rounds"])
        winner = int(m["winner_team_key"])
        t1_key = int(m["team1_key"])
        t2_key = int(m["team2_key"])

        if tot_rounds != t1_score + t2_score or t1_score == t2_score:
            rejects.append((batch_id, "stg_match", str(m_id), "scores", "Total rounds or tied scores invalid", Jsonb(m)))
            continue

        if (winner == t1_key and t1_score <= t2_score) or (winner == t2_key and t2_score <= t1_score):
            rejects.append((batch_id, "stg_match", str(m_id), "winner", "Winner does not match higher score", Jsonb(m)))
            continue

        # Check 4: Exactly 5 on team 1, 5 on team 2
        t1_count = sum(1 for p in m_perfs if int(p["team_key"]) == t1_key)
        t2_count = sum(1 for p in m_perfs if int(p["team_key"]) == t2_key)
        if t1_count != 5 or t2_count != 5:
            rejects.append((batch_id, "stg_match", str(m_id), "team_roster", f"Team distribution invalid: {t1_count} vs {t2_count}", Jsonb(m)))
            continue

        # Check performances stat invariants
        perf_valid = True
        for p in m_perfs:
            k = int(p["kills"])
            hs = int(p["headshots"])
            d = int(p["deaths"])
            if hs > k or k < 0 or d < 0 or int(p["rounds_played"]) <= 0:
                rejects.append((batch_id, "stg_performance", f"{m_id}_{p['player_key']}", "stats", "Invalid kill/hs/death numbers", Jsonb(p)))
                perf_valid = False
                break

        if not perf_valid:
            continue

        valid_matches.append(m)
        valid_performances.extend(m_perfs)

    # Persist any rejects to etl_rejects
    if rejects:
        logger.warning(f"Found {len(rejects)} rejected records in batch {batch_id}.")
        with get_db_cursor(use_test_db=use_test_db) as cur:
            cur.executemany(
                """
                INSERT INTO etl_rejects (batch_id, source_table, source_key, field, reason, payload)
                VALUES (%s, %s, %s, %s, %s, %s);
                """,
                rejects
            )

    logger.info(f"Validation finished: {len(valid_matches)} matches and {len(valid_performances)} performances valid.")
    return valid_matches, valid_performances, len(rejects)
