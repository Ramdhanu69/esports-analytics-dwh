# UI component catalog with contracts

Build components in existing Next.js/TypeScript source tree. Central CSS variables and accessible headless primitives preferred; do not install an oversized UI framework only to recreate cards. Each component needs Storybook/local gallery when feasible, unit tests, keyboard interaction and responsive variants.

| Component | Props / output | Special behavior |
|---|---|---|
| `AppShell` | `children,principal,dataOrigin,navItems` | sticky bar, collapsible rail, mobile drawer, skip link |
| `GlobalScopeBar` | `gameId,from,to,region,onChange` | validated URL query state; visible applied scope |
| `AppSidebar` | `route,role,collapsed` | categories + active link + count only real; drawer traps focus |
| `EntitySearch` | `q,scope,onPick` | Cmd/Ctrl+K, 250ms debounce, abort, keyboard combobox |
| `BreadCrumbs` | `items[]` | proper `aria-current=page`; valid parent navigation |
| `PlayerHero` | `player,roster,assetOrigin,actions` | no unknown verified badges; legal avatar fallback |
| `RouteTabs` | `tabs,selected,onChange` | real route/section switch; arrows only if tab semantics |
| `MetricStrip`/`MetricCell` | `label,value,unit,sample,delta,series,help` | no fake deltas; accessible number and trend |
| `TimeSeriesChart` | `points,unit,granularity,comparison,loading` | truthful axes, hover+keyboard focus, table alternative |
| `RoleMetricPanel` | `normalizedMetrics,methodology` | radar only if audited normalization; bars fallback |
| `MapPerformanceTable` | `mapStats,onSelect` | sortable; `n` shown; true per-map match denominator |
| `RankHistory` | `intervals,asOf,onDateChange` | tier steps + actual points, no fake numeric place |
| `RecentForm` | `last5[]` | W/L text+rating, chronological, zero-state |
| `MatchTable` | `items,page,total,sort,onOpen` | server pagination, sticky header, details drawer |
| `LeaderboardTable` | `rows,sort,scope,minMatches` | stable ranks, filter-state and permission handling |
| `TeamCompare` | `teamA,teamB,mapStats,timeSeries` | metrics aligned, matchup validity, H2H sample |
| `IntegrityCase` | `case,evidence,audit,canReview` | server-authorized review and immutable history |
| `ImportWizard` | `job,step,validation` | dry-run, idempotent commit, durable job status |
| `ExportJob` | `state,recordCount,result` | safe download/expiry/error conditions |
| `DataSourceBadge` | `origin,asOf,refreshStatus` | no fake live label; date in full tooltip |
| `LoadingState` | `shape` | layout-matched skeleton; reduced-motion static |
| `EmptyState` | `reason,resetAction` | clear cause, not decorative mascot |
| `ErrorState` | `code,requestId,retry` | safe message, copy request ID, never SQL stack |
| `ConfirmationDialog` | `title,consequences,onConfirm` | focus trap, Esc semantics, pending disable |
| `Toast` | `type,message,relatedRecord` | nonblocking, aria-live, not sole success evidence |
| `DataTable` | `columns,sort,pagination,selection` | tabular numerals, scroll labeling, aria-sort |
| `ChartDetailsTable` | `data,labels,units` | actual accessible alternative to graphics |

## Contracts and boundaries
- Components accept typed **view models** rather than raw SQL row shapes; use explicit data adapters in `lib/adapters/`. Keep `null` distinct from `0` and `unknown`.
- Data actions go through existing V3 API clients with auth, CSRF, cancellation and typed error handling; charts never initiate unsecured DB queries.
- A `.ts` types module defines consistent `AsyncState<T> = idle | loading | success | empty | error | unauthorized | stale` (with request context) and `MetricValue {value:number|null,unit,sample,source,computedAt}`.
- Every chart series includes `xUtc`, `y`, `n`, `unit`, and provenance; dates are converted for display once in boundary adapters.
- Design system includes `dense` and `comfortable` modes without breaking reference screenshot's compact default.
- No gratuitous per-card 3D icon/gradient changes. One shadow/token per elevation, one SVG icon set.

## Component gallery required
Create `/_design` local dev-only or Storybook gallery with all states: light? Not required; default dark only is fine. Show default/hover/focus/disabled/loading/error/empty and screenshot sizes; gate it from production public access if sensitive.
