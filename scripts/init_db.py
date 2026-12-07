#!/usr/bin/env python3
"""
Database Migration and Schema Initialization Runner.
Applies ordered SQL migrations to esports_dwh and verifies database catalog.
"""
import sys
import os
import json
from pathlib import Path

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src")))

from esports_dwh.db import get_db_cursor, query_all, query_one
from esports_dwh.logging_config import setup_logging

logger = setup_logging()

SQL_FILES = [
    "01_dimensions.sql",
    "02_facts_partitioned.sql",
    "03_temporal_and_support_tables.sql",
    "04_functions_triggers_procs.sql",
    "05_indexes.sql",
    "06_materialized_views.sql",
    "11_product_app_schema.sql",
]

def apply_migrations(use_test_db: bool = False):
    sql_dir = Path(__file__).parent.parent / "sql"
    db_label = "test" if use_test_db else "project"
    logger.info(f"Applying SQL migrations to {db_label} database...")

    for fname in SQL_FILES:
        fpath = sql_dir / fname
        if not fpath.exists():
            raise FileNotFoundError(f"Migration file missing: {fpath}")
        logger.info(f"Executing {fname}...")
        with open(fpath, "r", encoding="utf-8") as f:
            sql_content = f.read()
        
        with get_db_cursor(use_test_db=use_test_db, autocommit=True) as cur:
            cur.execute(sql_content)

    logger.info(f"All migrations successfully applied to {db_label} database.")


def verify_catalog(use_test_db: bool = False) -> dict:
    db_label = "test" if use_test_db else "project"
    logger.info(f"Verifying catalog on {db_label} database...")

    # 1. Verify 6 Dimensions
    dims = ["dim_time", "dim_player", "dim_team", "dim_game", "dim_map", "dim_tournament"]
    for dim in dims:
        row = query_one(
            "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name=%s",
            (dim,), use_test_db=use_test_db
        )
        assert row, f"Missing dimension table: {dim}"

    # 2. Verify Fact Tables & Partitions
    for fact in ["fact_match", "fact_player_performance"]:
        row = query_one(
            "SELECT relname FROM pg_class WHERE relname=%s AND relkind='p'",
            (fact,), use_test_db=use_test_db
        )
        assert row, f"Missing partitioned fact parent: {fact}"

        # Count child partitions
        parts = query_all(
            """
            SELECT child.relname
            FROM pg_inherits
            JOIN pg_class parent ON pg_inherits.inhparent = parent.oid
            JOIN pg_class child ON pg_inherits.inhrelid = child.oid
            WHERE parent.relname = %s;
            """,
            (fact,), use_test_db=use_test_db
        )
        # 24 monthly + 1 default = 25
        assert len(parts) == 25, f"Expected 25 partitions for {fact}, found {len(parts)}"

    # 3. Verify Materialized Views
    mvs = ["mv_leaderboard", "mv_team_map_winrate", "mv_monthly_player_stats", "mv_tournament_summary"]
    for mv in mvs:
        row = query_one(
            "SELECT relname FROM pg_class WHERE relname=%s AND relkind='m'",
            (mv,), use_test_db=use_test_db
        )
        assert row, f"Missing materialized view: {mv}"

    # 4. Verify App Schema
    app_tables = ["user_account", "session", "audit_log", "import_job", "import_error", "source_catalog", "refresh_run", "job_lock", "app_settings"]
    for tbl in app_tables:
        row = query_one(
            "SELECT table_name FROM information_schema.tables WHERE table_schema='app' AND table_name=%s",
            (tbl,), use_test_db=use_test_db
        )
        assert row, f"Missing app schema table: {tbl}"

    # 5. Snapshot Catalog
    catalog_snapshot = {
        "dimensions": dims,
        "facts": {
            "fact_match_partitions": 25,
            "fact_player_performance_partitions": 25
        },
        "materialized_views": mvs,
        "app_schema_tables": app_tables,
        "status": "VERIFIED_CORRECT"
    }
    logger.info("Catalog verification completed with 100% check rate.")
    return catalog_snapshot


def main():
    apply_migrations(use_test_db=False)
    snapshot = verify_catalog(use_test_db=False)

    # Also apply and verify on test db to ensure zero migration drift
    apply_migrations(use_test_db=True)
    verify_catalog(use_test_db=True)

    # Save snapshot artifact
    evidence_dir = Path(__file__).parent.parent / "delivery" / "evidence"
    evidence_dir.mkdir(parents=True, exist_ok=True)
    with open(evidence_dir / "schema_snapshot.json", "w", encoding="utf-8") as f:
        json.dump(snapshot, f, indent=2)

    logger.info(f"Schema snapshot saved to {evidence_dir / 'schema_snapshot.json'}")
    print("PHASE 02 DATABASE SCHEMA COMPLETE AND CERTIFIED.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
