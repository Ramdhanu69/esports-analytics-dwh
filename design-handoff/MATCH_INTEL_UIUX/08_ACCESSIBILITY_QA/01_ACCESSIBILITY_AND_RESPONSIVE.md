# Accessibility and responsive acceptance (WCAG 2.2 AA target)

## Semantic and keyboard requirements
- One `h1` per page, ordered headings, named landmarks (`header`, `nav`, `main`, `aside`, `footer` as applicable), visible skip link.
- Sidebar links use actual anchors and `aria-current=page`, no clickable divs without keyboard semantics.
- Label each filter; combobox follows ARIA combobox pattern; modal has labelled heading, focus trap, Esc exit and focus return. Side drawer never leaves focus behind overlay.
- Chart has text description and reachable data-table alternative. Tooltip shown on pointer, keyboard focus and touch where possible; cannot rely only on color/hover.
- Data tables use `<table>` headers, scopes, `aria-sort`, caption/accessible name and meaningful pagination. Horizontal scroll container is keyboard reachable with instructions.
- Ensure colored results also have text W/L; warnings have severity word and icon. Do not rely on color alone.
- Buttons are real buttons, navigations real links, disabled actions have reason, busy states inform screen reader via `aria-busy`, toast is polite `aria-live` except critical errors.
- No unexpected focus jumps after filters or data updates; focus returns to trigger on closed dialog; route change moves focus to title or announces new title.
- Reduced motion preference turns off nonessential animation and smooth scrolling; icons and information remain clear.
- 200% zoom and larger default text must not obscure controls; don't prevent browser zoom.

## Contrast and legibility
Check **actual computed foreground/background pairs** with automated and manual tools. Target WCAG 2.2 AA (normal text >=4.5:1, large >=3:1, meaningful UI graphics >=3:1). Muted text, chart axes, placeholders, disabled state communications, focus rings and badges need explicit review. Do not claim contrast based on color hex alone.

## Breakpoint matrix
| Size | Required proof |
|---|---|
| 360×800 | no page horizontal overflow, menu drawer, 2×3 KPIs, readable charts/table |
| 390×844 | profile hero, form layout, 44px touch controls, scroll table |
| 768×1024 | tablet nav drawer, chart resize, dialog no clipping |
| 1024×768 | rail collapsed, no cut off command controls |
| 1366×768 | dense desktop, vertical body scroll, every control reachable |
| 1440×900 | reference-like profile, correct grid alignment |
| 1672×941 | main screenshot visual comparison; no rasterized interface |
| 1920×1080 | no excessive empty whitespace or stretched lines |

## Required interactive states to capture
`player-loaded`, `player-no-matches`, `player-no-portrait`, `player-loading`, `player-backend-down`, `player-invalid-as-of-date`, `leaderboard-empty-filters`, `team-insufficient-data`, `integrity-review-forbidden`, `import-rejected-file`, `session-expired`, `global-search-no-results`, `reduced-motion-active`.

## Browser / assistive technology
Chromium/Chrome, Firefox and WebKit where available via Playwright; Chrome/Edge Windows target important. Run axe-based checks, manual keyboard journey, NVDA+Edge/Firefox smoke on Windows if available. `prefers-reduced-motion` tests should assert actual computed animation/transition durations.
