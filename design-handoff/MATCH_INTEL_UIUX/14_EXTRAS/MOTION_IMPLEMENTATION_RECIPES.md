# Motion recipes — use in actual React application with reduced-motion protection

These snippets describe intended behavior, not a pre-tested Next.js module. Prefer CSS for simple color/state transitions and a single motion library (or WAAPI) only where animation clearly improves orientation. Do **not** install heavyweight animation stacks by default.

## Design intent

| Element | Event | Motion | Bounds | Safety |
|---|---|---|---|---|
| Sidebar indicator | route change | background and indicator move | 160ms | no scroll reset |
| Global search | input | focus border tint | 110ms | no zoom or layout shift |
| Dropdown/popover | open | opacity 0→1, translateY(4→0) | 130ms | focus moves inside |
| Drawer | open/close | translateX(16px) and fade | 180–200ms | focus trap and restoration |
| Tabs | change | 2px underline slide | 160ms | panel updates instantly, no delay |
| Charts | new data | subtle 220–280ms line/opacity transition | max 320ms | only after real response, no fake in-between data |
| Table | pagination | loading overlay/skeleton, then stable row swap | <=160ms | no false success |
| Toast | persisted success | fade/translateY 6px | 160ms | announce once, hold long enough |
| Alert review | server success | state badge transition only | 120ms | no optimistic irreversible submission |

## Suggested CSS foundations

```css
:root { --mi-ease: cubic-bezier(.2,.8,.2,1); --mi-t-fast: 110ms; --mi-t-nav: 160ms; --mi-t-drawer: 200ms; --mi-t-chart: 280ms; }
.mi-interactive { transition: background-color var(--mi-t-fast) ease-out,
  border-color var(--mi-t-fast) ease-out, color var(--mi-t-fast) ease-out; }
.mi-popover[data-state="open"] { animation: mi-appear 130ms var(--mi-ease) both; }
@keyframes mi-appear { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) {
  .mi-interactive { transition: none; }
  .mi-popover[data-state="open"] { animation: none; }
}
```

## Implementation discipline

1. Use one coordinated ease/duration vocabulary; do not mix random spring configurations across pages.
2. Animations must never change server values or imply a successful operation until the server confirms.
3. Animate compositor-friendly transform and opacity where practical; avoid relayout, filter blur layers and animated infinite gradients.
4. Measure layout shifts and INP after adding motion. Respect browser paint/CPU budget and user OS motion preferences.
5. Cancel old animations and requests on route change; keep focus/scroll handling deterministic.
6. For charts, don't animate a fake numerical path between noncomparable axes. A short crossfade and explicit loading is safer when scales change.
7. Avoid animation libraries that bloat the bundle just to implement hover color changes. Measure before declaring smooth 60fps.
