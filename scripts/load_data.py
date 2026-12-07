#!/usr/bin/env python3
"""
ETL Pipeline Orchestrator.
Stages, validates, and loads conformed dimensions, chronological partitioned facts,
and JSONB events into PostgreSQL. Enforces idempotence and triggers.
"""
import argparse
import csv
import json
import os
import sys
import uuid
from pathlib import Path
import pandas as pd

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src")))

from esports_dwh.db import query_one
from esports_dwh.etl.stage import stage_raw_data
from esports_dwh.etl.validate import validate_staging
from esports_dwh.etl.load import load_dimensions, load_facts, load_events
from esports_dwh.etl.postload import refresh_materialized_views, finalize_batch
from esports_dwh.logging_config import setup_logging

logger = setup_logging()


def read_csv_dicts(filepath: Path) -> list:
    with open(filepath, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        return list(reader)


def main():
    parser = argparse.ArgumentParser(description="Esports DWH ETL Orchestrator")
    parser.add_argument("--data-dir", type=str, default="data/generated", help="Path to generated CSVs")
    parser.add_argument("--test-db", action="store_true", help="Load into test database")
    parser.add_argument("--validate", action="store_true", help="Run staging validation")
    args = parser.parse_args()

    project_root = Path(__file__).parent.parent
    data_dir = project_root / args.data_dir
    db_label = "test" if args.test_db else "project"

    logger.info(f"Starting ETL load from {data_dir} to {db_label} database...")

    manifest_path = data_dir / "manifest.json"
    if not manifest_path.exists():
        logger.error(f"Manifest missing: {manifest_path}")
        return 1

    with open(manifest_path, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    seed = manifest["seed"]
    batch_checksum = manifest["checksums"]["fact_match.csv"]

    # 1. Idempotency check: see if batch already completed
    existing = query_one(
        "SELECT batch_id, status FROM etl_load_batches WHERE source_checksum = %s",
        (batch_checksum,), use_test_db=args.test_db
    )
    if existing and existing["status"] == "COMPLETED":
        logger.info(f"Batch with checksum {batch_checksum[:12]} already loaded (batch_id={existing['batch_id']}). Skipping load (idempotent).")
        print("ETL BATCH ALREADY COMPLETED (IDEMPOTENT NO-OP).")
        return 0

    batch_id = uuid.uuid4()
    logger.info(f"Generated new batch_id: {batch_id}")

    # 2. Read dimension CSVs
    logger.info("Reading dimension datasets...")
    time_rows = read_csv_dicts(data_dir / "dim_time.csv")
    games = read_csv_dicts(data_dir / "dim_game.csv")
    maps = read_csv_dicts(data_dir / "dim_map.csv")
    teams = read_csv_dicts(data_dir / "dim_team.csv")
    players = read_csv_dicts(data_dir / "dim_player.csv")
    tournaments = read_csv_dicts(data_dir / "dim_tournament.csv")
    rosters = read_csv_dicts(data_dir / "player_roster_history.csv")

    # 3. Read fact CSVs
    logger.info("Reading match and performance datasets...")
    matches = read_csv_dicts(data_dir / "fact_match.csv")
    performances = read_csv_dicts(data_dir / "fact_player_performance.csv")

    # 4. Read match events JSON
    events_path = data_dir / "match_events.json"
    events = []
    if events_path.exists():
        with open(events_path, "r", encoding="utf-8") as f:
            events = json.load(f)

    # 5. Load Dimensions in Dependency Order
    load_dimensions(time_rows, games, maps, teams, players, tournaments, rosters, use_test_db=args.test_db)

    # 6. Stage Raw Data
    stage_raw_data(batch_id, matches, performances, batch_checksum, seed, use_test_db=args.test_db)

    # 7. Validate Staging
    valid_matches, valid_perfs, rejected = validate_staging(batch_id, matches, performances, use_test_db=args.test_db)

    # 8. Load Partitioned Facts in Chronological Order (triggers execute on insert)
    ins_matches, ins_perfs = load_facts(batch_id, valid_matches, valid_perfs, use_test_db=args.test_db)

    # 9. Load JSONB Events
    if events:
        load_events(events, use_test_db=args.test_db)

    # 10. Refresh Materialized Views
    refresh_materialized_views(use_test_db=args.test_db)

    # 11. Finalize Batch Status and Update Statistics
    finalize_batch(batch_id, ins_matches, ins_perfs, rejected, use_test_db=args.test_db)

    logger.info(f"ETL completed successfully: {ins_matches} matches and {ins_perfs} performances loaded.")
    print("PHASE 04 ETL LOAD COMPLETED SUCCESSFULLY.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
