# Route inventory and persona-based information architecture

Use existing routes when present; paths below are **suggested**, not authorization to break existing deep links. Keep a central route map and link to working handlers. Each route maintains game/date/source context in a validated URL state, unless semantically inapplicable.

| Route label | Suggested path | Main purpose | Roles |
|---|---|---|---|
| Sign in | `/login` | secure session creation/recovery | Public |
| Overview | `/overview` | global pulse of actual data | Viewer+ |
| Leaderboards | `/leaderboards` | filter, sort, inspect competitors | Viewer+ |
| Player directory | `/players` | find entity by name/team/game | Viewer+ |
| Player profile | `/players/[id]` | featured screenshot design | Viewer+ |
| Teams | `/teams` | discovery / performance | Viewer+ |
| Team comparison | `/teams/compare` | tactical side-by-side | Viewer+ |
| Tournaments | `/tournaments` and `/tournaments/[id]` | drilldown to matches | Viewer+ |
| Time analysis | `/time-analysis` | roll-up/cube/trends | Viewer+ |
| Integrity alerts | `/integrity` and `/integrity/[id]` | review statistical anomalies | Viewer+ read; Reviewer+ write |
| Data imports | `/imports` | validate / preview / commit | Admin |
| Warehouse / OLAP | `/warehouse` | data lineage/query performance | Analyst+/admin per V3 permissions |
| Exports / API | `/exports` | authorized exports/API documentation | Analyst+ |
| Settings | `/settings` | account, timezone and scope | Logged-in |
| Administration | `/admin` | users, audit, operational status | Admin |
| Help/About | `/help` | glossary, limitations, provenance | Viewer+ |

**Personas:** analyst scouts players/maps; team manager compares strategies; integrity reviewer investigates anomalies; admin operates ingestion and users; academic evaluator examines authentic OLAP, partitioning, temporal history and trigger behavior. The academic eight-page Streamlit app must stay intact if it exists; this handoff primarily redesigns the Next.js customer interface.

**Shell behaviors:** fixed header/rail on desktop, real breadcrumb in detail routes, command-K entity search, user account menu, clear data origin and last-refreshed text. No fake plan badge, fake upgrade control or fake live match unless corresponding features exist.

**State contract on every route:** loaded, loading, no data, zero filters, empty search, invalid URL, offline, rate limited, stale, permission denied, server error, refresh, reduced motion, mobile. At least one test case per state or documented justified exception.
