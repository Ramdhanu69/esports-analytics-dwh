"""
Packaging Script: Esports_ADBMS_Academic_Complete.zip.
Archives source, SQL, app, scripts, tests, report, evidence, docs, and configs.
Excludes secrets (.env), DB data (data/pgdata), venv, node_modules, and caches.
Generates SHA256 checksum and tests archive integrity by test unzipping.
"""
import os
import sys
import zipfile
import hashlib
import shutil

PROJECT_ROOT = os.path.abspath(".")
DELIVERY_DIR = os.path.join(PROJECT_ROOT, "delivery")
ZIP_NAME = "Esports_ADBMS_Academic_Complete.zip"
ZIP_PATH = os.path.join(DELIVERY_DIR, ZIP_NAME)
SHA_PATH = os.path.join(DELIVERY_DIR, f"{ZIP_NAME}.sha256")
TEST_UNZIP_DIR = os.path.join(PROJECT_ROOT, "data", "test_unzip_academic")

EXCLUDE_DIRS = {
    ".venv", "venv", "env", "node_modules", ".git", ".pytest_cache",
    "__pycache__", "pgdata", "test_unzip_academic"
}
EXCLUDE_FILES = {
    ".env", ZIP_NAME, f"{ZIP_NAME}.sha256", "pg.log"
}


def should_include(rel_path: str) -> bool:
    parts = rel_path.replace("\\", "/").split("/")
    for p in parts:
        if p in EXCLUDE_DIRS:
            return False
        if p.endswith(".pyc") or p.endswith(".pyo"):
            return False
    filename = os.path.basename(rel_path)
    if filename in EXCLUDE_FILES:
        return False
    if "data/pgdata" in rel_path.replace("\\", "/"):
        return False
    return True


def package_academic():
    os.makedirs(DELIVERY_DIR, exist_ok=True)
    if os.path.exists(ZIP_PATH):
        os.remove(ZIP_PATH)

    print(f"Creating archive: {ZIP_PATH}...")
    file_count = 0
    total_size = 0

    with zipfile.ZipFile(ZIP_PATH, "w", zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(PROJECT_ROOT):
            # Prune excluded directories
            dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS and d != "pgdata"]

            for f in files:
                full_path = os.path.join(root, f)
                rel_path = os.path.relpath(full_path, PROJECT_ROOT)

                if should_include(rel_path):
                    zf.write(full_path, rel_path)
                    file_count += 1
                    total_size += os.path.getsize(full_path)

    zip_size_mb = os.path.getsize(ZIP_PATH) / (1024 * 1024)
    print(f"Archive created: {file_count} files, {zip_size_mb:.2f} MB (Uncompressed: {total_size / (1024*1024):.2f} MB)")

    # Compute SHA256
    sha256 = hashlib.sha256()
    with open(ZIP_PATH, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            sha256.update(chunk)
    digest = sha256.hexdigest()

    with open(SHA_PATH, "w") as f:
        f.write(f"{digest} *{ZIP_NAME}\n")
    print(f"SHA256: {digest}")
    print(f"Saved SHA256 manifest to {SHA_PATH}")

    # Test Unzip
    print(f"\nTesting archive extraction into throwaway directory: {TEST_UNZIP_DIR}...")
    if os.path.exists(TEST_UNZIP_DIR):
        shutil.rmtree(TEST_UNZIP_DIR)
    os.makedirs(TEST_UNZIP_DIR, exist_ok=True)

    with zipfile.ZipFile(ZIP_PATH, "r") as zf:
        zf.extractall(TEST_UNZIP_DIR)

    # Validate essential files in extracted tree
    required_files = [
        "README.md", "USER_GUIDE.md", "REPRODUCE.md", "FINAL_STATUS.md",
        "requirements.txt", "sql/01_dimensions.sql", "sql/02_facts_partitioned.sql",
        "app/streamlit_app.py", "report/final_project_report.pdf",
        "delivery/evidence/browser/overview_1366x768.png",
        "delivery/evidence/benchmark_results.csv"
    ]
    for rf in required_files:
        extracted_file = os.path.join(TEST_UNZIP_DIR, rf)
        assert os.path.exists(extracted_file), f"Missing required file in extracted archive: {rf}"

    print("Archive integrity verification: 100% SUCCESS. All required files present.")
    
    # Clean up test unzip dir
    shutil.rmtree(TEST_UNZIP_DIR)
    print("Cleaned up throwaway extraction directory.")


if __name__ == "__main__":
    package_academic()
