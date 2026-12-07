# MATCH/INTEL — UI/UX Visual Audit & Screenshot Comparison

## Reference Specification
- **Primary Source Image:** `PLAYER_PROFILE_ORIGINAL_USER_REFERENCE.png` (1672×941)
- **Primary Viewport:** 1672×941 (Desktop Native Reference), 1440×900 (Standard Desktop), 1366×768 (Compact Desktop), 390×844 (Mobile Primary)
- **Color Identity:** Canvas `#071017`, Sidebar `#09131B`, Surface `#101D28`, Elevated `#162631`, Border `#263946`, Teal Accent `#23D8BE`.

---

## Visual Alignment Matrix: Initial vs Reference vs Delivered

| UI Zone | Reference Specification (`1672×941`) | Delivered Implementation Status | Verified Evidence |
|:---|:---|:---|:---|
| **Zone 1: Left Rail** | 238px left rail, categorized overlines (`ANALYTICS`, `INVESTIGATION`, `DATA & SYSTEM`, `MANAGEMENT`), active indicator, user session footer | Exact match: 238px fixed desktop rail, active teal line `#23D8BE`, role badge, data origin tag (`SYNTHETIC_DEMO`), synchronize time | `04_player_profile_1672x941.png` |
| **Zone 2: Top Command Bar** | 58px bar with game dropdown, date range pills, region selector, global search (`⌘K`), notification bell, help link | Exact match: Scoped game filter, 7D/30D/90D/1Y date range pills, region dropdown, modal quick search with debounced 250ms fetch | `04_player_profile_1672x941.png` |
| **Zone 3: Player Hero** | Breadcrumb `Players / Zyrox`, avatar initials, gamer tag, stable `#P-0001`, role tag, country, team, Watchlist toggle, Share action, tabs | Exact match: Initials avatar `ZY`, gamer tag, Duelist tag, Cloud9 team, interactive Watchlist toggle (with toast & localStorage), Share button (copies URL), 5 contextual tabs | `PLAYER_PROFILE_MATCH_INTEL_1672x941.png` |
| **Zone 4: 6 KPI Cards** | 6 dense KPI cells: `Rating`, `Win Rate`, `K/D Ratio`, `ADR`, `Score / Rnd` (ACS eq.), `Matches` with sparklines and sample n | Exact match: Real database metrics (`1.18`, `56.2%`, `1.28`, `148.5`, `234.2`, `64`), SVG sparklines, sample size `n=64` | `PLAYER_PROFILE_MATCH_INTEL_1672x941.png` |
| **Zone 5: Rating History** | 2/3 width dominant line chart, 7D/30D/90D/1Y pills, teal gradient fill, date axis ticks, interactive hover tooltips | Exact match: SVG chronological curve with teal stroke `#23D8BE`, subtle gradient area fill, date ticks, hover crosshair with rating/MA, table toggle | `PLAYER_PROFILE_MATCH_INTEL_1672x941.png` |
| **Zone 6: Performance** | 1/3 width normalized metric bars (Aim/HS%, K/D, Damage, Rating, MVPs), tactical role context note | Exact match: 5 normalized bars, conformed metric note (`Advanced role metrics unavailable for raw source`), 50th percentile top-tier benchmark | `PLAYER_PROFILE_MATCH_INTEL_1672x941.png` |
| **Zone 7: Secondary Row** | 3-column row: Map performance table, Rank history steps + as-of date picker, Recent form last-5 W/L chips | Exact match: Clickable map filter, as-of SCD-2 rank query (`fn_player_rank_as_of`), last-5 W/L chips with ratings | `PLAYER_PROFILE_MATCH_INTEL_1672x941.png` |
| **Zone 8: Match History** | Full-width table with date, tournament, opponent, map, score, stats, slide-out match detail drawer | Exact match: Filterable table, server pagination, slide-out `MatchDetailDrawer` with participant stats | `PLAYER_PROFILE_MATCH_DRAWER_1672x941.png` |

---

## Responsive Viewport Geometry Verification

1. **1672×941 (Exact Reference Geometry):**
   - Zero horizontal overflow.
   - Header, hero, tabs, 6 KPI cards, dominant rating history, secondary modules, and match table are all visible without layout distortion.
   - Captured file: `reports/uiux/screenshots/PLAYER_PROFILE_MATCH_INTEL_1672x941.png`.

2. **1440×900 & 1366×768 (Standard Desktop & Laptop):**
   - Clean column reflow: 2-column dominant rating history + 1-column performance panel.
   - Captured files: `reports/uiux/screenshots/*_1440x900.png` and `*_1366x768.png`.

3. **390×844 (Mobile Viewport):**
   - Left rail collapses to an accessible slide-out drawer triggered by hamburger button.
   - Drawer traps keyboard focus, closes on `Escape` key or backdrop tap, and removes body scroll lock.
   - Dense analytical tables scroll horizontally with sticky identity columns.
   - Captured files: `reports/uiux/screenshots/*_390x844.png`.
