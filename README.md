# MATCH/INTEL — Esports Match Analytics Data Warehouse

**Academic Edition (ADBMS Final Capstone)**  
**Platform:** PostgreSQL 18.6 Enterprise Platform, FastAPI & Next.js (plus Streamlit 1.60)  
**Live Deployment:** [https://esports-analytics-dwh.vercel.app/](https://esports-analytics-dwh.vercel.app/)  
**Status:** Certified Academic Complete (Phases 00–12 &bull; 198/198 Acceptance Criteria Passed) &bull; Deployed on Vercel

---

## 1. Executive Summary
MATCH/INTEL is an enterprise-grade academic data warehouse and scouting terminal engineered for professional multi-title esports. The system ingests, models, and queries competitive match telemetry across multiple analytical grains using a **Galaxy Schema (Fact Constellation)**.

Key capabilities include:
- **Two Partitioned Facts:** `fact_match` (6,000 matches) and `fact_player_performance` (60,000 performances, exactly 10 per 5v5 match) partitioned monthly across 24 months (2024-11 to 2026-10).
- **Six Conformed Dimensions:** `dim_time`, `dim_game`, `dim_map`, `dim_tournament`, `dim_team`, and `dim_player`.
- **Active Database Triggers:** Server-side rating derivation, Elo rank delta calculation, SCD Type 2 rank validity intervals, and automated statistical anomaly alerts.
- **Point-in-Time Temporal As-Of:** `fn_player_rank_as_of()` reconstructing exact historical rank tiers and rating points without data mutation.
- **Physical Optimization:** 4 materialized views with concurrent refresh (`REFRESH MATERIALIZED VIEW CONCURRENTLY`), composite B-tree indexes, BRIN timestamp indexing, partial indexes, and JSONB GIN containment indexes.
- **Empirical Benchmarks:** Rigorous A/B/C/D benchmarking demonstrating up to **87.37x speedup** on Leaderboard Top 10 queries and verified static/dynamic partition pruning.
- **8-Page Streamlit Analytics Terminal:** Senior-quality dark terminal UI (#0C0F14 canvas, #141A22 surfaces, #49C5BE teal accent) with Plotly visualizations and human-in-the-loop alert auditing.

---

## 2. Directory Structure
```
esports-analytics-dwh/
├── app/                        # Streamlit 8-page analytics terminal
│   ├── components/             # Theme tokens, dark Plotly charts, metric cards, states
│   ├── pages/                  # 8 analytical pages (Overview, Leaderboard, Player, Team, Tourneys, Time, Alerts, DB Perf)
│   └── streamlit_app.py        # Streamlit navigation entrypoint
├── data/                       # Benchmark artifacts & raw plans (database data excluded from ZIP)
├── delivery/
│   ├── evidence/               # 16 Playwright browser screenshots, benchmark CSV, plots, JUnit XML
│   ├── ACADEMIC_VERIFICATION.md# Complete 198-case traceability matrix
│   ├── BUILD_LEDGER.md         # Detailed phase-by-phase execution ledger
│   └── KNOWN_ISSUES.md         # Technical notes and design trade-offs
├── report/                     # Academic deliverables
│   ├── final_project_report.pdf# 0.83 MB vector PDF report
│   ├── viva_questions.md       # 13 technical viva Q&A
│   └── demo_script.md          # 8-10 minute live presentation & demo script
├── scripts/                    # Automation scripts (setup, start, stop, test, benchmark, refresh_views, load_data)
├── sql/                        # Complete DDL, partitioning, triggers, views, indexes, app schema
├── src/esports_dwh/            # Core Python package (db, config, etl, generator, analytics)
├── tests/                      # Automated test suite (34 unit & integration tests)
├── requirements.txt            # Python dependencies
├── README.md                   # Project overview
├── USER_GUIDE.md               # Streamlit user & scouting guide
├── REPRODUCE.md                # Zero-surprise step-by-step reproduction instructions
└── FINAL_STATUS.md             # Academic certification declaration
```

---

## 3. Quick Start
```powershell
# 1. Start PostgreSQL (if not already running)
# 2. Install dependencies
pip install -r requirements.txt

# 3. Populate database & run benchmarks
$env:PYTHONPATH = "src;app;."
python scripts/load_data.py
python scripts/refresh_views.py
python scripts/benchmark.py

# 4. Run automated tests
python -m pytest tests/ -v

# 5. Launch Streamlit Analytics Terminal
python -m streamlit run app/streamlit_app.py --server.port 8501
```
Open your browser to `http://localhost:8501`.

---

## 4. Live Deployment
The production web application (Next.js `frontend/` and FastAPI `backend/` configured via `vercel.json`) is live on Vercel:

- **Live URL:** [https://esports-analytics-dwh.vercel.app/](https://esports-analytics-dwh.vercel.app/)
- **Deployment Guide:** See [`DEPLOY.md`](DEPLOY.md) for Vercel and Docker deployment details.
