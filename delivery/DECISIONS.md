# Architecture & Technical Decision Records (TDRs) — MATCH/INTEL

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

## TDR-005: FastAPI REST Backend with psycopg 3 Parameterized Queries
- **Context:** The customer edition requires a production-grade REST API (`/api/v1`) with full OpenAPI documentation, standard response envelopes, filtering, pagination, and zero SQL injection vulnerability.
- **Decision:** Implement the backend using FastAPI with Pydantic v2 schemas. Database queries execute via `psycopg` connection pooling with strictly bound SQL parameters (`%s`). Standard success envelope `{ "data": ..., "meta": { "data_origin": "...", "refreshed_at": "...", "request_id": "..." } }` and structured error envelope `{ "error": { "code": "...", "message": "...", "request_id": "..." } }`.
- **Rationale:** Eliminates SQL injection risk by architectural construction; ensures strict typing, high throughput, and seamless auto-generated OpenAPI 3.1 documentation.

## TDR-006: Cryptographic Sessions & Password Security with Argon2id
- **Context:** Authentication must prevent credential leakage, timing attacks, session hijacking, and brute-force attacks.
- **Decision:** Hash user passwords using Argon2id (`argon2-cffi`). Issue 256-bit cryptographically secure random session tokens (`secrets.token_urlsafe(32)`); store only the SHA-256 digest in `app.session`. Transmit session tokens in `HttpOnly`, `Secure` (in production), `SameSite=Lax` cookies. Require double-submit CSRF token (`X-CSRF-Token` header matching `csrf_token` cookie) for all state-changing endpoints.
- **Rationale:** Industry standard security per OWASP ASVS 4.0; protects against XSS credential theft and CSRF exploits.

## TDR-007: Single-Organization Role-Based Access Control (RBAC)
- **Context:** Customer deployment is single-organization per instance, requiring granular permissions without multi-tenant complexity.
- **Decision:** Implement four hierarchical roles:
  1. `viewer`: Read-only access to standard analytics dashboards and reports.
  2. `analyst`: Viewer access + advanced filters, team comparisons, and audited CSV data exports.
  3. `reviewer`: Analyst access + statistical integrity alert triage and review audit logging.
  4. `admin`: Reviewer access + user provisioning, customer CSV ingestion, MV refresh triggers, and system audit logs.
- **Rationale:** Clear separation of concerns; zero privilege escalation; enforced through FastAPI dependencies (`get_current_active_user`, `require_role(...)`).

## TDR-008: Editorial UI/UX Design System for Tactical Intelligence
- **Context:** The customer interface must look like an authoritative analytical workstation rather than a generic or neon-drenched AI dashboard.
- **Decision:** Adopt an editorial dark palette (`#0D1116` background, `#151C24` surfaces, `#27313B` hairlines, `#EEF2F4` typography, `#66BEB5` teal accents). Build modular, accessible components with Next.js and TypeScript. Implement explicit responsive breakpoints (Desktop 1440px+, Tablet 1024px, Mobile 390px). Support keyboard navigation, reduced motion, and high-contrast WCAG 2.2 AA targets.
- **Rationale:** Provides tactical readability, fast cognitive processing for analysts, and professional software aesthetics.

## TDR-009: Four-Stage Atomic CSV Ingestion Pipeline
- **Context:** Customer tournament and performance data must be imported without risking data corruption, duplicate records, or invalid fact entries.
- **Decision:** Enforce a 4-step ingestion lifecycle:
  1. `Upload`: Multipart upload with SHA-256 file digest, stored temporarily with metadata in `app.import_job`.
  2. `Validate/Preview`: Dry-run validation checking schema, foreign keys, and business rules; invalid rows recorded in `app.import_error` with snippets.
  3. `Commit`: Transactional insertion into staging and warehouse fact/dimension tables, tracking provenance in `app.source_catalog`, followed by atomic concurrent refresh of materialized views.
  4. `Audit`: Immutable audit trail recorded in `app.audit_log`.
- **Rationale:** Ensures complete idempotency, atomicity, and provenance tracking without compromising warehouse integrity.
