# MATCH/INTEL — Incident Response & Troubleshooting Runbook

Standard Operating Procedures (SOP) for operational anomalies, recovery scenarios, and degraded states.

---

## Scenario 1: Database Connection Pool Exhaustion

### Symptoms
- HTTP 500 or 503 errors on analytics endpoints.
- Error log: `psycopg.OperationalError: server closed the connection unexpectedly` or `too many connections`.

### Mitigation
1. Inspect active PostgreSQL backends:
   ```sql
   SELECT pid, usename, client_addr, state, query_start, query 
   FROM pg_stat_activity 
   WHERE datname = 'esports_dwh' AND state != 'idle';
   ```
2. Terminate rogue long-running queries:
   ```sql
   SELECT pg_terminate_backend(pid) 
   FROM pg_stat_activity 
   WHERE datname = 'esports_dwh' AND state != 'idle' AND query_start < now() - INTERVAL '5 minutes';
   ```
3. Restart FastAPI backend service to reset connection pool:
   ```bash
   docker compose -f docker-compose.prod.yml restart backend
   ```

---

## Scenario 2: Stuck Data Ingestion Job / Lock Contention

### Symptoms
- Ingestion job remains in `VALIDATING` or `COMMITTING` state indefinitely.
- Subsequent uploads report: `ConflictError: An import job is already running`.

### Mitigation
1. Check `app.job_lock`:
   ```sql
   SELECT lock_name, locked_at, locked_by FROM app.job_lock;
   ```
2. Release stale lock (if process crashed):
   ```sql
   DELETE FROM app.job_lock WHERE lock_name = 'csv_import';
   UPDATE app.import_job SET state = 'FAILED', updated_utc = now() WHERE state IN ('VALIDATING', 'COMMITTING');
   ```
3. Verify lock release:
   ```bash
   curl -s http://localhost:8000/health/ready
   ```

---

## Scenario 3: Materialized View Staleness / Corruption

### Symptoms
- Leaderboards or team map win rates do not reflect newly committed matches.
- Refresh run logs error in `app.refresh_run`.

### Mitigation
1. Manually trigger concurrent refresh of all 4 materialized views:
   ```bash
   python scripts/refresh_views.py
   ```
2. Or execute directly in PostgreSQL:
   ```sql
   REFRESH MATERIALIZED VIEW CONCURRENTLY mv_leaderboard;
   REFRESH MATERIALIZED VIEW CONCURRENTLY mv_team_map_winrate;
   REFRESH MATERIALIZED VIEW CONCURRENTLY mv_monthly_player_stats;
   REFRESH MATERIALIZED VIEW CONCURRENTLY mv_tournament_summary;
   ```

---

## Scenario 4: Compromised User Credentials / Emergency Session Revocation

### Immediate Action
1. Deactivate the compromised user account:
   ```sql
   UPDATE app.user_account SET is_active = FALSE WHERE username = '<compromised_user>';
   ```
2. Revoke all active sessions immediately:
   ```sql
   UPDATE app.session SET revoked_at = now() WHERE user_id = (SELECT user_id FROM app.user_account WHERE username = '<compromised_user>');
   ```
3. Record incident in audit trail:
   ```sql
   INSERT INTO app.audit_log (action, object_domain, object_id, result, metadata)
   VALUES ('SECURITY_REVOCATION', 'app.session', '<compromised_user>', 'SUCCESS', '{"reason": "Emergency credential invalidation"}');
   ```
