# Layout mapping from the exact supplied screenshot

**Raster source:** `10_REFERENCE_IMAGES/PLAYER_PROFILE_ORIGINAL_USER_REFERENCE.png` is 1672×941. Coordinates are visual approximations, **not rigid CSS absolute-position targets**.

| Screenshot feature | Approx. rectangle in pixels | Implementation |
|---|---|---|
| Left sidebar | x0–238, y0–941 | expanded rail 238px; independently scrollable |
| Top command bar | x239–1672, y0–59 | height 58px: game, date, region, search, profile |
| Main content | x255–1632, y64–923 | padding 18px, 12-col CSS grid |
| Player hero and tabs | x256–1631, y81–221 | identity 99px + tabs 40px |
| KPI strip | x256–1630, y234–299 | 6 equal blocks with protected min-width |
| Rating history | x256–941, y310–528 | dominant chart; date-axis, legend, units |
| Profile + role analysis | x950–1630, y310–526 | normalized bars/radar and meaningful facts |
| Map + rank + form | x256–1631, y535–703 | 4/5/3 column secondary row |
| Recent matches | x256–1631, y715–912 | whole-width paginated table |

**Grid:** 12 columns; 14px desktop gaps; main content `minmax(0, 1fr)`; no absolute positioning for runtime. App bar 58px; content padding 18–24px; panel radius 10px; border 1px; table row 40–44px; focus ring 2px plus offset 2px; reusable spacer scale 4,8,12,16,20,24,32px.

### Responsive contracts
- >=1440px: rail 238px, 6 KPIs, primary data row 6/3/3, second row 4/5/3, full-width table.
- 1280–1439: optional collapsed rail 72px, KPIs 3×2 if any truncation.
- 1024–1279: collapsed rail, chart full width, radar/playstyle split, KPI 3×2.
- 768–1023: drawer nav, 2–3 KPI columns, top charts stacked or two-up only if labels fit.
- 360–767: single column; 2×3 KPI, short player header, date/filter drawer, semantically scrollable or card-form match history. Touch targets >=44px.
- Test at 360×800, 390×844, 768×1024, 1024×768, 1366×768, 1440×900, 1672×941, 1920×1080.

### Visual reference fragments
Inspect `10_REFERENCE_IMAGES/crops/` alongside `10_REFERENCE_IMAGES/REFERENCE_ZONE_MAP_ANNOTATED.png`. Use screenshot crops for **comparison**, not as raster UI elements. The page must remain semantic and interactive.
