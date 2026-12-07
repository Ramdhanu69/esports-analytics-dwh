# Architecture & Technical Decision Records (TDRs)

## TDR-001: Storage Strategy & Dedicated PostgreSQL Cluster
- **Context:** We need a robust PostgreSQL 15+ database instance for both the ADBMS academic star/galaxy schema and the operational `app` customer schema.
- **Decision:** Use PostgreSQL 18.6-5 64-bit binaries installed in user space via Scoop. Provision a dedicated local database cluster in `esports-analytics-dwh/data/pgdata` bound to loopback (`127.0.0.1:5432`), owned by user `RAJATH U`, using `trust` authentication for localhost connections.
- **Rationale:** No system-level UAC prompt required; zero port/volume collision with external databases; fully reproducible cold-start scripts (`scripts/start-db.ps1`, `scripts/stop-db.ps1`); exact parity between developer and test environments.

## TDR-002: Future-Proof Hourly Time Key Encoding
- **Context:** §7 specifies an hourly time dimension key formatted as `YYYYMMDDHH`. Source spec initially used `INTEGER`, which overflows signed 32-bit INT in year 2148.
- **Decision:** Enforce `BIGINT` consistently across `dim_time.time_key`, `fact_match.time_key`, `fact_player_performance.time_key`, triggers, and staging logic.
- **Rationale:** Guarantees absolute type safety and avoids integer overflow across historical and future datasets.

## TDR-003: Dual Deliverable Architecture with Shared Data Warehouse
- **Context:** The build requirements specify (a) an academic ADBMS deliverable featuring 8 Streamlit pages, OLAP, and a PDF report, and (b) a customer-facing product featuring Next.js, FastAPI, secure authentication, and 9 product screens.
- **Decision:** Share the exact same PostgreSQL analytics warehouse (`public` schema with conformed dimensions, partitioned facts, triggers, and materialized views), and add an operational schema `app` for user accounts, sessions, import jobs, and audit logs.
- **Rationale:** 100% adherence to academic ADBMS specifications while cleanly extending operational functionality without contaminating analytics fact tables.

## TDR-004: Anti-Cheat Anomaly Detection vs. Cheating Attribution
- **Context:** Active database triggers flag statistical anomalies (`HIGH_HEADSHOT_RATE`, `EXTREME_RATING`).
- **Decision:** Label anomalies as "Statistical Suspicious-Play Signals for Review" with immutable review workflows. Never assert automated cheating convictions or real-world bans based solely on statistical thresholds.
- **Rationale:** Strict compliance with data integrity, ethics, and project specifications.
