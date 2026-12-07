#!/usr/bin/env python3
"""
One-time setup of a hosted PostgreSQL database (Neon, Supabase, ...).

Reads DATABASE_URL from the environment or .env, then creates the schema, loads the demo
dataset and creates the admin account. Safe to run again: finished steps are skipped.

    pip install "psycopg[binary,pool]" pydantic-settings argon2-cffi
    python scripts/setup_cloud_db.py
"""
import getpass
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)
sys.path[:0] = [str(ROOT), str(ROOT / "src"), str(ROOT / "scripts")]

from esports_dwh.config import get_settings


def main() -> int:
    if not get_settings().database_url:
        print("DATABASE_URL is not set. Put DATABASE_URL=postgresql://... in .env first.")
        return 1

    import init_db
    import load_data
    from bootstrap_admin import bootstrap_admin
    from backend.app.core.db import execute_one
    from backend.app.core.views import refresh_all_views

    print("1/3 Creating tables, triggers and views...")
    init_db.apply_migrations()
    init_db.verify_catalog()

    print("2/3 Loading 6,000 matches and 60,000 performances (can take several minutes)...")
    sys.argv = ["load_data.py"]
    if load_data.main() != 0:
        return 1
    refresh_all_views()

    print("3/3 Admin account")
    if execute_one("SELECT 1 AS found FROM app.user_account WHERE role = 'admin' LIMIT 1"):
        print("An admin already exists, skipping.")
    else:
        password = os.getenv("ADMIN_PASSWORD") or getpass.getpass("Choose a password for user 'admin' (min 8 chars, hidden): ")
        bootstrap_admin("admin", password)
    print("Done. Log in as 'admin'.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
