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

---

## 5. Run locally and deploy

This covers the web app (Next.js `frontend/` and FastAPI `backend/`). The Streamlit terminal is in Quick Start above.

You need PostgreSQL 18 or 19 with `createdb` on your `PATH`, Python 3.11 or newer, and Node.js 20.9 or newer.

### Set up once
Run from the repository root, in PowerShell:

```powershell
pip install -r requirements.txt
npm --prefix frontend install
Copy-Item .env.example .env
```

In `.env`, set these two lines to your local PostgreSQL password (URL-encode it in `DATABASE_URL` if it has symbols):

```ini
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@127.0.0.1:5432/esports_dwh
DB_PASSWORD=YOUR_PASSWORD
```

The web API reads only `DATABASE_URL`; the test database is reached through the `DB_*` values. Git ignores `.env`; never commit it.

Then create and fill the databases:

```powershell
createdb -h 127.0.0.1 -U postgres esports_dwh
createdb -h 127.0.0.1 -U postgres esports_dwh_test
python scripts/init_db.py       # schema, in both databases
python scripts/load_data.py     # seed data: 6,000 matches, 60,000 performances
python scripts/bootstrap_admin.py --password "CHOOSE_A_PASSWORD"   # at least 8 characters
```

### Run
In two terminals:

```powershell
python -m uvicorn backend.main:app --port 8000   # API; check http://127.0.0.1:8000/health/ready
```

```powershell
npm --prefix frontend run dev                    # web app at http://localhost:3000
```

Sign in as `admin` with the password you chose. `npm run dev` writes `frontend/AGENTS.md` and changes two lines of `frontend/next-env.d.ts`; leave both out of commits.

For a production build, run `npm --prefix frontend run build` and then `npm --prefix frontend run start`. The API address (`BACKEND_URL`, default `http://127.0.0.1:8000`) is fixed at build time.

### Test

> **Warning:** most integration tests use the database in `DATABASE_URL`, not the test database, and some change it. They create user accounts, review alert 1, add an import, then delete the `Customer Imports` tournament and **all** customer-import source records. Never run them, or step 4 of Quick Start, while `DATABASE_URL` points at a hosted database.

```powershell
python -m pytest tests/unit     # no database needed

# Everything else: needs the seed data as loaded, plus demo logins (local databases only)
python scripts/bootstrap_admin.py --password "CHOOSE_A_PASSWORD" --sample-users
$env:PYTHONPATH = "src"
python -m pytest tests
```

`test_streamlit_server_alive` fails unless Streamlit is also running on port 8501.

### Deploy to Vercel
`vercel.json` runs both parts as one project. See [`DEPLOY.md`](DEPLOY.md).

1. Push the repository to GitHub and import it into Vercel.
2. Create a PostgreSQL database (for example Neon) in the same region as the Vercel functions.
3. In the Vercel project, set `DATABASE_URL` to the pooled connection string, for Production and Preview.
4. Load the database once from your computer: put the direct (unpooled) connection string in `.env` as `DATABASE_URL`, then run the commands below. The script asks you for the `admin` password.
   ```powershell
   pip install "psycopg[binary,pool]" pydantic-settings argon2-cffi
   python scripts/setup_cloud_db.py
   ```
5. Point `DATABASE_URL` in `.env` back at your local database, so later scripts and tests do not touch the live one.
6. Redeploy, then open `/health/ready`. It should report `"database": "connected"`.

Never run `bootstrap_admin.py --sample-users` or set `NEXT_PUBLIC_SHOW_DEMO_LOGINS=true` against the live database: those passwords are in the source code.
