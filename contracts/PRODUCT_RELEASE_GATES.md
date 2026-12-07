# Production release acceptance matrix — non-negotiable

This is a **human/agent evidence checklist**, NOT a certificate. See `contracts/product_acceptance_criteria.json` for individually identified tests.

| Gate | Mandatory proof | Blocking failure |
|---|---|---|
| ADBMS correctness | Real PG schema+6k/60k+SQL and all 198 academic tests, raw outputs | Any core metric/temporal/trigger correctness bug |
| Customer UI completeness | All 9 product screens rendered, interactive links/filters, correct source provenance, keyboard+mobile captures | Dead control, deceptive statistic, broken flow |
| Authentication | Real admin creation, viewer/analyst/reviewer/admin guards, session expiry/revoke, CSRF/rate limit | Bypass/privilege escalation |
| Secure ingest | Authorized data, validated dry-run, idempotent commit, atomic rollback, import auditing and dedupe | Partial corrupt data or untrusted source mislabelled |
| Backend API | Versioned OpenAPI, tested schema/error contracts, bounded parameterized DB | Leaky exceptions, authless privileged write |
| Database safety | least privilege, migrations clean/upgrade, not public network | Exposed DB/default credentials, destructive migration |
| Deploy | compose prod smoke/health, TLS config instructions, explicit operator approval | Cannot start or publicly insecure |
| Operations | backups/restores exercised, negative recovery, protected logs, observable freshness | Restore fails or backups unaudited |
| Security | relevant automated scans + manual negative tests, no critical/known high unmitigated release blocker | Known auth/data vulnerability |
| QA reporting | Both test contracts executed with PASS/FAIL/SKIP evidence, no P0/P1 unresolved | Fabricated pass or incomplete mandatory coverage |
| Customer pilot | Authorized data, real user journey review, operator sign-off | Not eligible to claim commercially launched |

Statuses: `NOT_BUILT`, `BUILT_UNTESTED`, `LOCALLY_VERIFIED`, `STAGING_VERIFIED`, `CUSTOMER_PILOT_VERIFIED`, `PUBLICLY_LAUNCHED`. No arbitrary '100%' completion claims. If no domain/hosting/real customer data, deliver a **tested release candidate** and state precisely what deployment steps remain.
