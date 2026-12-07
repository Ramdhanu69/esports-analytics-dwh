#!/usr/bin/env python3
"""
MATCH/INTEL Customer Product Release Candidate Packager.
Bundles the complete production codebase, Docker configs, migrations,
documentation, test suites, and empirical evidence into a verified ZIP archive.
Calculates SHA256 digest and performs an extraction smoke test.
"""

import os
import sys
import zipfile
import hashlib
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DELIVERY_DIR = ROOT_DIR / "delivery"
ZIP_PATH = DELIVERY_DIR / "MATCH_INTEL_Customer_Release_Candidate.zip"
SHA_PATH = DELIVERY_DIR / "MATCH_INTEL_Customer_Release_Candidate.zip.sha256"
UNZIP_TEST_DIR = ROOT_DIR / "data" / "test_unzip_product"

EXCLUDE_DIRS = {
    ".git",
    ".pytest_cache",
    ".venv",
    "venv",
    "node_modules",
    ".next",
    "__pycache__",
    "pgdata",
    "backups",
    "test_unzip_academic",
    "test_unzip_product",
}

EXCLUDE_EXTS = {
    ".pyc",
    ".pyo",
    ".pyd",
    ".log",
    ".tmp",
    ".env", # zero secrets in release archive
}

EXCLUDE_FILES = {
    ".env",
    "pg.log",
}

def should_exclude(rel_path: Path) -> bool:
    for part in rel_path.parts:
        if part in EXCLUDE_DIRS:
            return True
    if rel_path.name in EXCLUDE_FILES:
        return True
    if rel_path.suffix.lower() in EXCLUDE_EXTS:
        return True
    # Do not package zip files into the release zip
    if rel_path.suffix.lower() == ".zip":
        return True
    return False

def build_package():
    print(f"[*] Packaging MATCH/INTEL Customer Release Candidate...")
    print(f"[*] Source Root: {ROOT_DIR}")
    print(f"[*] Output Archive: {ZIP_PATH}")

    DELIVERY_DIR.mkdir(parents=True, exist_ok=True)
    if ZIP_PATH.exists():
        ZIP_PATH.unlink()

    total_files = 0
    total_uncompressed = 0

    with zipfile.ZipFile(ZIP_PATH, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zipf:
        for file_path in ROOT_DIR.rglob("*"):
            if not file_path.is_file():
                continue
            rel_path = file_path.relative_to(ROOT_DIR)
            if should_exclude(rel_path):
                continue

            zipf.write(file_path, arcname=str(rel_path).replace("\\", "/"))
            total_files += 1
            total_uncompressed += file_path.stat().st_size

    compressed_size = ZIP_PATH.stat().st_size
    print(f"[✓] Package created: {total_files} files")
    print(f"    - Uncompressed: {total_uncompressed / (1024 * 1024):.2f} MB")
    print(f"    - Compressed: {compressed_size / (1024 * 1024):.2f} MB")

    # Compute SHA256
    hasher = hashlib.sha256()
    with open(ZIP_PATH, "rb") as f:
        while chunk := f.read(65536):
            hasher.update(chunk)
    digest = hasher.hexdigest()

    with open(SHA_PATH, "w", encoding="utf-8") as f:
        f.write(f"{digest}  {ZIP_PATH.name}\n")

    print(f"[✓] SHA256: {digest}")
    print(f"[✓] Checksum written to {SHA_PATH.name}")

    # Extraction test
    print(f"\n[*] Testing archive extraction to {UNZIP_TEST_DIR}...")
    import shutil
    if UNZIP_TEST_DIR.exists():
        shutil.rmtree(UNZIP_TEST_DIR)
    UNZIP_TEST_DIR.mkdir(parents=True, exist_ok=True)

    with zipfile.ZipFile(ZIP_PATH, "r") as zipf:
        zipf.extractall(UNZIP_TEST_DIR)

    # Validate essential files in extracted dir
    critical_files = [
        "docker-compose.prod.yml",
        "backend/main.py",
        "backend/openapi.json",
        "frontend/package.json",
        "frontend/src/app/page.tsx",
        "sql/01_dimensions.sql",
        "sql/11_product_app_schema.sql",
        "delivery/PRODUCT_TEST_RESULTS.md",
        "delivery/PRODUCT_READINESS.md",
        "docs/API_REFERENCE.md",
        "docs/ADMIN_GUIDE.md",
        "docs/INCIDENT_RUNBOOK.md",
    ]
    for cf in critical_files:
        p = UNZIP_TEST_DIR / cf
        assert p.exists(), f"Critical file {cf} missing from extracted archive!"

    print(f"[✓] Archive extraction verified! All {len(critical_files)} critical files intact.")
    shutil.rmtree(UNZIP_TEST_DIR)
    print(f"[✓] Cleaned up test extraction directory.")

if __name__ == "__main__":
    build_package()
