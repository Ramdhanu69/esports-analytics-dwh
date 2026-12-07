"""
ETL Staging Module: Staging raw matches and performances with batch tracking.
"""
import json
import uuid
from typing import List, Dict, Any, Tuple
import psycopg
from psycopg.types.json import Jsonb
from esports_dwh.db import get_db_cursor
from esports_dwh.logging_config import setup_logging

logger = setup_logging()


def stage_raw_data(
    batch_id: uuid.UUID,
    matches: List[Dict[str, Any]],
    performances: List[Dict[str, Any]],
    source_checksum: str,
    seed: int,
    use_test_db: bool = False
) -> None:
    """Inserts batch entry and raw match/performance payloads into staging tables."""
    logger.info(f"Staging batch {batch_id} (checksum={source_checksum[:12]}...)...")
    
    with get_db_cursor(use_test_db=use_test_db) as cur:
        # 1. Register batch
        cur.execute(
            """
            INSERT INTO etl_load_batches (batch_id, seed, source_checksum, status, started_at)
            VALUES (%s, %s, %s, 'STAGING', now())
            ON CONFLICT (source_checksum) DO NOTHING;
            """,
            (batch_id, seed, source_checksum)
        )

        # 2. Stage matches
        match_tuples = [
            (batch_id, int(m["match_id"]), Jsonb(m))
            for m in matches
        ]
        cur.executemany(
            """
            INSERT INTO stg_match (batch_id, source_match_id, payload)
            VALUES (%s, %s, %s)
            ON CONFLICT (batch_id, source_match_id) DO NOTHING;
            """,
            match_tuples
        )

        # 3. Stage performances in chunks
        perf_tuples = [
            (batch_id, int(p["match_id"]), int(p["player_key"]), Jsonb(p))
            for p in performances
        ]
        chunk_size = 5000
        for i in range(0, len(perf_tuples), chunk_size):
            cur.executemany(
                """
                INSERT INTO stg_performance (batch_id, source_match_id, source_player_key, payload)
                VALUES (%s, %s, %s, %s)
                ON CONFLICT (batch_id, source_match_id, source_player_key) DO NOTHING;
                """,
                perf_tuples[i:i + chunk_size]
            )

    logger.info(f"Staged {len(matches)} matches and {len(performances)} performances.")
