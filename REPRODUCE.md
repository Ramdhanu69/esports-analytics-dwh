# MATCH/INTEL — Zero-Surprise Reproduction Guide

This guide enables an independent evaluator or student to reproduce the complete warehouse, run all benchmarks, execute the test suite, and launch the analytics terminal from a clean environment.

---

## 1. System Prerequisites
- **Operating System:** Windows 10/11 (or Linux/macOS)
- **Python:** >= 3.11 (`python --version`)
- **PostgreSQL:** >= 15 (`psql --version` or Scoop-installed PostgreSQL 18.6)
- **Node.js (for customer edition):** >= 18 (`node --version`)

---

## 2. Environment Setup
```powershell
# 1. Clone or extract repository
cd "c:\Users\RAJATH U\Downloads\adbms project\esports-analytics-dwh"

# 2. Install Python dependencies
pip install -r requirements.txt

# 3. Configure environment variables (or rely on defaults in config.py)
Copy-Item .env.example .env
```

---

## 3. Database Initialization & Data Loading
```powershell
$env:PYTHONPATH = "src;app;."

# 1. Apply DDL, Partitioning, Triggers, Indexes & App Schema
python scripts/init_db.py

# 2. Generate Deterministic Synthetic Dataset (Seed 42)
python scripts/generate_data.py

# 3. Execute ETL Pipeline (Staging, Validation, Chronological Load, MVs)
python scripts/load_data.py

# 4. Run Automated Invariant Quality Checks
python scripts/run_quality_checks.py
```

---

## 4. Run Benchmarks & Generate Physical Design Evidence
```powershell
$env:PYTHONPATH = "src;app;."

# 1. Test Concurrent & Stored Procedure Materialized View Refresh
python scripts/refresh_views.py concurrent
python scripts/refresh_views.py proc

# 2. Execute Fair A/B/C/D Benchmarks
python scripts/benchmark.py
# Outputs:
# - delivery/evidence/benchmark_results.csv
# - delivery/evidence/benchmark_environment.json
# - delivery/evidence/benchmark_plots.png
# - data/benchmark/raw_explain/*.json
```

---

## 5. Execute Automated Test Suites
```powershell
$env:PYTHONPATH = "src;app;."

# Run all 34 unit and integration tests with JUnit XML export
python -m pytest tests/ -v --junitxml=delivery/evidence/junit_report.xml
```

---

## 6. Launch Analytics Terminal & Capture Screenshots
```powershell
$env:PYTHONPATH = "src;app;."

# Start Streamlit application
python -m streamlit run app/streamlit_app.py --server.port 8501

# In another terminal: capture all 16 Playwright browser screenshots
python scripts/capture_screenshots.py
```

---

## 7. Generate Academic Final PDF Report
```powershell
# Compiles HTML/CSS with embedded screenshots and outputs final vector PDF
python scripts/generate_pdf_report.py
# Outputs:
# - report/final_project_report.pdf
```
