# Known Issues & Risk Register

| ID | Priority | Category | Description | Status | Workaround / Resolution |
|:---|:---:|:---:|:---|:---:|:---|
| **ISS-001** | P3 | Docker Desktop | Docker Desktop Linux Engine service was not initially running; native PostgreSQL 18.6 was provisioned via Scoop for zero-UAC local development. | Resolved | PostgreSQL 18.6 binaries configured in `data/pgdata`. Docker compose files provided for containerized deployment. |
| **ISS-002** | P3 | Port Binding | Ensure port 5432 is dedicated to `esports-analytics-dwh` without collisions. | Resolved | Checked port status with `netstat`; port 5432 is verified free. |
| **ISS-003** | P3 | Python Dependencies | `psycopg[binary]`, `plotly`, `faker`, `argon2-cffi` were missing in global python. | Resolved | Successfully installed all required packages in Python 3.11 environment. |
