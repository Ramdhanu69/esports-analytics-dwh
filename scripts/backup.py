#!/usr/bin/env python3
"""
MATCH/INTEL — Database Backup Utility.
Performs a point-in-time SQL dump of esports_dw into a timestamped file.
"""

import os
import sys
import datetime
import subprocess
from pathlib import Path

BACKUP_DIR = Path("data/backups")
BACKUP_DIR.mkdir(parents=True, exist_ok=True)

DB_NAME = os.getenv("PGDATABASE", "esports_dwh")
DB_USER = os.getenv("PGUSER", "postgres")
DB_HOST = os.getenv("PGHOST", "localhost")
DB_PORT = os.getenv("PGPORT", "5432")

def main():
    timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_file = BACKUP_DIR / f"{DB_NAME}_backup_{timestamp}.sql"
    
    print(f"[*] Starting backup of '{DB_NAME}' to {backup_file}...")
    
    # Try finding pg_dump
    pg_dump = "pg_dump"
    # scoop fallback on Windows
    scoop_pg = Path("C:/Users/RAJATH U/scoop/apps/postgresql/current/bin/pg_dump.exe")
    if scoop_pg.exists():
        pg_dump = str(scoop_pg)
        
    cmd = [
        pg_dump,
        "-h", DB_HOST,
        "-p", DB_PORT,
        "-U", DB_USER,
        "-F", "p", # plain text SQL
        "-f", str(backup_file),
        DB_NAME
    ]
    
    env = os.environ.copy()
    if "PGPASSWORD" not in env:
        env["PGPASSWORD"] = "postgres"
        
    res = subprocess.run(cmd, env=env, capture_output=True, text=True)
    if res.returncode != 0:
        print(f"[!] Backup failed: {res.stderr}")
        sys.exit(1)
        
    size_mb = backup_file.stat().st_size / (1024 * 1024)
    print(f"[✓] Backup completed successfully: {backup_file.name} ({size_mb:.2f} MB)")
    print(f"[✓] Full Path: {backup_file.resolve()}")
    return str(backup_file)

if __name__ == "__main__":
    main()
