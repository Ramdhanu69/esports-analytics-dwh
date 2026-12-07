#!/usr/bin/env python3
"""
Bootstrap smoke test: Verifies environment, config, dependencies and DB connection.
"""
import sys
import os

# Ensure src is on python path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src")))

from esports_dwh.config import get_settings
from esports_dwh.db import query_one
from esports_dwh.logging_config import setup_logging

logger = setup_logging()

def main():
    logger.info("Running Phase 01 Bootstrap Smoke Test...")
    settings = get_settings()
    logger.info(f"Target Project DB: {settings.db_name} on {settings.db_host}:{settings.db_port}")
    logger.info(f"Target Test DB: {settings.db_test_name} on {settings.db_host}:{settings.db_port}")

    # Test Project DB connection
    res_proj = query_one("SELECT 1 AS num, current_database() AS dbname, version() AS ver;")
    assert res_proj["num"] == 1, "Project DB SELECT 1 failed"
    logger.info(f"Project DB Connection Verified: db={res_proj['dbname']}, pg={res_proj['ver'].split()[1]}")

    # Test Test DB connection
    res_test = query_one("SELECT 1 AS num, current_database() AS dbname, version() AS ver;", use_test_db=True)
    assert res_test["num"] == 1, "Test DB SELECT 1 failed"
    logger.info(f"Test DB Connection Verified: db={res_test['dbname']}, pg={res_test['ver'].split()[1]}")

    logger.info("PHASE 01 SMOKE TEST PASSED SUCCESSFULLY!")
    return 0

if __name__ == "__main__":
    sys.exit(main())
