# Reference hierarchy and usage permissions

## Primary binding screenshot
`PLAYER_PROFILE_ORIGINAL_USER_REFERENCE.png` (1672×941) — the **exact image uploaded in the current request, preserved byte-for-byte**. Highest visual priority for the **Player Profile** route. Its original digest is recorded in the package manifest. The entire application should inherit its compact sidebar, dark technical surfaces, teal focus color, chart/table density and overall visual hierarchy, but apply improvements demanded by accessibility, responsive behavior and data truthfulness.

`REFERENCE_ZONE_MAP_ANNOTATED.png` identifies prominent sections without altering the primary source. `crops/` has eight reference fragments for close layout examination, not assets to put directly into a working webpage.

`COLOR_DIRECTION_REFERENCE.png` shows an indicative extracted palette; use `11_DESIGN_TOKENS/tokens.json` for actual proposed token values and verify color contrast during implementation.

## Additional conceptual visual references (not production screenshots)

These five are **earlier illustrative design concepts produced in this conversation**, included to guide the look of unpictured routes, not to dictate data, page counts, game-specific branding or exact figures. Prioritize the primary screenshot for Player Profile.

| File | Intended guidance | Not authoritative for |
|---|---|---|
| `supplemental_views/01_OVERVIEW_STYLE_CONCEPT.png` | Overview hierarchy, wide trend chart, meaningful KPIs | Current counts, actual data providers, brand artwork |
| `supplemental_views/02_LEADERBOARDS_CONCEPT.png` | Compact sorting/filtering, numerical alignment and leaderboard density | Synthetic player ranking numbers, names and licensed portraits |
| `supplemental_views/03_TEAM_COMPARISON_CONCEPT.png` | Side-by-side comparative metrics, map win-rate heatmap | Underlying match totals and unsupported game-specific metrics |
| `supplemental_views/04_INTEGRITY_INVESTIGATION_CONCEPT.png` | Case evidence organization, review history and clear actions | 'Model confidence', fabricated risk scores, proof of cheating |
| `supplemental_views/05_PLAYER_PROFILE_ALTERNATE_CONCEPT.png` | Supporting treatment of chart/table hierarchy | Main screenshot's layout or unsupported radar categories |

**Do not ship any extracted screenshot pixel art or visual composites as the frontend.** Implement real HTML/React components with interactive actual API data. Copyright-sensitive player portraits, team emblems, publisher logos, game maps and images are to be used only if license/permission exists; otherwise substitute original SVG marks, initials or authorized neutral assets.

**Potential mismatch warning:** the mockups depict Valorant/CS2/BGMI and data thousands of players. The academic seed specification is 300–400 synthetic players and may use fictional games. Follow the actual API records and accurately label demo source and sample size. Never hardcode the images' numbers into customer pages.
