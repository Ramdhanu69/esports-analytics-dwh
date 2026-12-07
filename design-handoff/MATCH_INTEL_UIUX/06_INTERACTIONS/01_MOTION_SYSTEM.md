# Motion system — quiet precision, not showy animation

## Principles
Motion communicates hierarchy, preserves context and confirms real state. A clear 60fps target on supported hardware is desirable but **must be measured**, not promised. Prefer CSS `transform`/`opacity` to layout/paint-intensive animations. No animation on every chart hover re-render; no endless progress pulse; no fake live tickers.

| Interaction | Duration | Easing / choreography |
|---|---:|---|
| Button hover tint | 110ms | `ease-out`; color/border only |
| Button press | 80ms | small background/state; no elastic bounce |
| Sidebar active indicator | 160ms | `cubic-bezier(.2,.8,.2,1)` |
| Sidebar collapse/expand | 180ms | transform/width only when measurable; preserve focus |
| Tab underline | 160ms | move/resize on selected tab, no full view opacity delay |
| Popup/dropdown entrance | 130ms | translateY(4px)→0, opacity 0→1 |
| Dialog/drawer enter | 200ms | opacity + translateY(8px)/translateX(16px) |
| Dialog/drawer exit | 150ms | reverse with immediate focus restoration |
| Toast entrance | 160ms | opacity/translateY(6px); dismiss manually or timed >4s |
| Filter response | <=180ms UI feedback | query begins immediately or after ~250ms search debounce |
| Chart series initial reveal | 220–360ms | only once after actual data available; avoid lying interpolations |
| Chart range change | 160–240ms | safe crossfade between data only; axis stays truthful |
| KPI sparkline | <=220ms | only if data changed; no perpetual glow |
| Table sort/paginate | 100–160ms | loading cue, no artificial delay |
| Skeleton shimmer | optional 1.5s | low contrast; **static** under reduced motion |

**Easing tokens:** `--ease-standard:cubic-bezier(.2,.8,.2,1)`, `--ease-emphasized:cubic-bezier(.16,1,.3,1)`. Never exceed ~400ms for normal route interactions.

## Micro-interaction details
- Hover player table row: gentle background tint + visible text link underline; no raising whole row.
- Hover chart point: increase dot radius by 1–2px and show contextual tooltip after <80ms; keyboard focus has same content.
- Charts on hover need no interpolation beyond marker; sticky header must not jitter.
- Selected game/date: state token changes immediately, affected panels enter true busy state, old request canceled; new values swap when the right response arrives. Do not briefly show mismatched KPIs and chart dates.
- Copy/share/export: feedback after actual operation succeeds; download error clear with retry. Avoid confetti/toasts before backend reply.
- Watchlist: if backed by API, optimistic state requires rollback on failure and labels correct result.
- Review case: no optimistic irreversible review; wait for server audit ID, disable while submitting, then reload persisted case.

## Reduced motion
`@media(prefers-reduced-motion: reduce)` must zero out transitions/animations except essential instantaneous feedback; SVG chart data remains legible, focus remains visible, no smooth scrolling required. Also offer a Settings override if product already has preferences; OS preference takes precedence for reducing effects.

## Performance pitfalls
No large backdrop-filter panes, 10+ CSS box-shadow layers, animated mesh gradients, opacity transitions of 60k data points, JS scroll listeners without throttling, mousemove setState for whole page, unbounded chart paths, or animating `height:auto` on huge datasets. Use React suspense/loading states carefully and code split heavy chart modules. Run performance traces on throttled CPU and log actual long tasks/layout shifts.
