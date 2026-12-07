# MATCH/INTEL — Administrator Operations Guide

This guide covers deployment management, user lifecycle administration, CSV data ingestion, and disaster recovery procedures for single-organization instances of MATCH/INTEL.

---

## 1. Initial System Bootstrap

### One-Time Administrator Provisioning
To bootstrap the initial administrator account, run:
```bash
python scripts/bootstrap_admin.py --username admin_ops --password "<SecurePassword123!>" --email ops@organization.local
```
- Passwords must be at least 8 characters long.
- Password hashes are stored using Argon2id (`$argon2id$v=19$m=65536,t=3,p=4$...`).
- Bootstrap events are immutably logged into `app.audit_log`.

### Provisioning Test Principals (Optional)
To generate the 4 standard evaluation accounts:
```bash
python scripts/bootstrap_admin.py --sample-roles
```
Accounts provisioned:
- `admin_demo` (Role: `admin`)
- `reviewer_demo` (Role: `reviewer`)
- `analyst_demo` (Role: `analyst`)
- `viewer_demo` (Role: `viewer`)
Default evaluation password: `DemoSecurePass2026!`

---

## 2. Role-Based Access Control (RBAC) Matrix

| Capability / Endpoint | Viewer | Analyst | Reviewer | Admin |
|:---|:---:|:---:|:---:|:---:|
| Browse Overview, Leaderboards, Players, Teams | ✓ | ✓ | ✓ | ✓ |
| View Temporal Time Analysis | ✓ | ✓ | ✓ | ✓ |
| Export Analytics to CSV (`/api/v1/exports/*`) | ✗ | ✓ | ✓ | ✓ |
| View Anti-Cheat Integrity Alerts (`/alerts`) | ✗ | ✗ | ✓ | ✓ |
| Submit Alert Review Decision & Notes | ✗ | ✗ | ✓ | ✓ |
| Upload & Preview Customer CSV Imports | ✗ | ✗ | ✗ | ✓ |
| Commit Ingestion Batch & Trigger MV Refresh | ✗ | ✗ | ✗ | ✓ |
| Manage User Accounts & Reset Passwords | ✗ | ✗ | ✗ | ✓ |

---

## 3. Customer Data Ingestion Workflow

MATCH/INTEL implements a 4-stage atomic ingestion pipeline:
1. **Upload:** User uploads a UTF-8 CSV containing match and performance records.
2. **Validate (Dry-Run):** System verifies headers, foreign keys, 5v5 team counts, and domain constraints (headshots <= kills). Rejections are recorded in `app.import_error`.
3. **Commit:** Approved batches are inserted inside a database transaction.
4. **View Refresh:** Materialized views (`mv_leaderboard`, `mv_team_map_winrate`, `mv_monthly_player_stats`, `mv_tournament_summary`) are concurrently refreshed.

---

## 4. Backup & Disaster Recovery

### Creating a Backup
```powershell
.\scripts\backup.ps1 -Database esports_dwh
```
Or via Python:
```bash
python scripts/backup.py
```
Outputs a timestamped plain SQL dump to `data/backups/esports_dwh_backup_YYYYMMDD_HHMMSS.sql`.

### Verifying Backup Integrity (Dry-Run Restore)
To verify recovery without altering production data:
```powershell
.\scripts\restore-dry-run.ps1
```
Or via Python:
```bash
python scripts/restore_dry_run.py
```
This script creates a scratch database `esports_dwh_restore_test`, restores the SQL dump, validates exact row counts (6,000 matches, 60,000 player performances, 360 players), and cleanly removes the scratch database.
