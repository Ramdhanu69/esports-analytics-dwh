-- 11_product_app_schema.sql
-- Operational PostgreSQL Schema for MATCH/INTEL Single-Org Customer Product

CREATE SCHEMA IF NOT EXISTS app;

BEGIN;

CREATE TABLE IF NOT EXISTS app.user_account (
    user_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('viewer', 'analyst', 'reviewer', 'admin')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    password_changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.session (
    session_token_hash VARCHAR(64) PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES app.user_account(user_id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    revoked_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS app.audit_log (
    audit_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
    user_id UUID REFERENCES app.user_account(user_id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL,
    object_domain VARCHAR(50) NOT NULL,
    object_id VARCHAR(100),
    result VARCHAR(20) NOT NULL,
    request_id VARCHAR(50),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS app.import_job (
    job_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requested_by UUID REFERENCES app.user_account(user_id) ON DELETE SET NULL,
    origin VARCHAR(50) NOT NULL DEFAULT 'CUSTOMER_IMPORT',
    state VARCHAR(30) NOT NULL CHECK (state IN ('PENDING', 'VALIDATING', 'VALIDATED', 'COMMITTING', 'COMMITTED', 'FAILED', 'CANCELLED')),
    file_digest VARCHAR(64) NOT NULL,
    schema_version VARCHAR(20) NOT NULL DEFAULT '1.0',
    file_name VARCHAR(255) NOT NULL,
    submitted_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_utc TIMESTAMPTZ NOT NULL DEFAULT now(),
    total_rows INTEGER NOT NULL DEFAULT 0,
    valid_rows INTEGER NOT NULL DEFAULT 0,
    rejected_rows INTEGER NOT NULL DEFAULT 0,
    error_summary TEXT
);

-- Uploaded CSV is kept here until commit, because serverless hosts have no persistent disk
ALTER TABLE app.import_job ADD COLUMN IF NOT EXISTS file_content BYTEA;

CREATE TABLE IF NOT EXISTS app.import_error (
    error_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    job_id UUID NOT NULL REFERENCES app.import_job(job_id) ON DELETE CASCADE,
    row_number INTEGER NOT NULL,
    field VARCHAR(50),
    rule VARCHAR(50) NOT NULL,
    snippet TEXT,
    severity VARCHAR(15) NOT NULL DEFAULT 'ERROR'
);

CREATE TABLE IF NOT EXISTS app.source_catalog (
    source_id VARCHAR(50) PRIMARY KEY,
    source_type VARCHAR(30) NOT NULL CHECK (source_type IN ('SYNTHETIC_DEMO', 'CUSTOMER_IMPORT')),
    license_assertion TEXT NOT NULL,
    importer VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    date_coverage TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
);

CREATE TABLE IF NOT EXISTS app.refresh_run (
    run_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    view_name VARCHAR(50) NOT NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ,
    status VARCHAR(20) NOT NULL,
    error_message TEXT,
    input_batch_id UUID,
    rows_refreshed INTEGER
);

CREATE TABLE IF NOT EXISTS app.job_lock (
    lock_name VARCHAR(50) PRIMARY KEY,
    locked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    locked_by VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS app.app_settings (
    setting_key VARCHAR(50) PRIMARY KEY,
    setting_value JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed initial catalog entry for synthetic demo data
INSERT INTO app.source_catalog (source_id, source_type, license_assertion, importer, date_coverage, status)
VALUES (
    'SYNTHETIC_DEMO_SEED_42',
    'SYNTHETIC_DEMO',
    'Fictional esports dataset deterministically generated for academic demonstration.',
    'system_bootstrap',
    '2024-11-01 to 2026-10-31',
    'ACTIVE'
) ON CONFLICT (source_id) DO NOTHING;

COMMIT;
