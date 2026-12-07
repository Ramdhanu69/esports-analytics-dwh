# Offline interactive design reference

Open `index.html` in any modern browser. This is a dependency-free, self-contained **visual/interaction sketch**, NOT the production app. It deliberately displays an explicit `DESIGN REFERENCE ONLY` banner and invented esports player/team/sample values.

Use it to inspect layout density, visual hierarchy, keyboard behavior, motion restraint, responsiveness, player tab emphasis, date-range switching, table-row detail dialog, watchlist feedback, sidebar navigation and a few representative route patterns.

**Not implemented in this demo:** live API/database, actual authentication/RBAC, real reports or imports, persistent watchlists, verified esports statistics, official artist/game artwork, real analytics/audits, tested browser support, production security and complete page-level functionality. Remaining routes are labelled route wireframes and are comprehensively specified in `04_PAGE_SPECS/`.

The original uploaded screenshot in `10_REFERENCE_IMAGES/PLAYER_PROFILE_ORIGINAL_USER_REFERENCE.png` is the **stronger visual source** for the player profile. The real V3 project contracts outrank this sample where data/scoring and access-control rules are concerned. Implement the frontend in the existing Next.js/TypeScript codebase, not by copying this illustrative HTML as production code.

Optional offline prototype smoke: `python ../tools/smoke_offline_prototype.py` (requires Python Playwright and Chromium). This is only a prototype sanity check; it does not test the actual production application.
