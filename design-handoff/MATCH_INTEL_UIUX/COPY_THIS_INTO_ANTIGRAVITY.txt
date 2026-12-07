# MASTER PROMPT — MATCH/INTEL Full Senior-Grade UI/UX Implementation

You are Antigravity acting as a coordinated **senior product designer, staff frontend engineer, accessibility lead, performance engineer, and independent QA engineer** working on **MATCH/INTEL — Tactical Intelligence for Esports**, part of my Esports Match Analytics ADBMS project. If a working application already exists, upgrade it in place; if the user supplied only this package, use the bundled original V3 specification to first construct the complete functional application and then implement this UI/UX.

## Mission
Using the UI/UX design handoff package **and my uploaded `PLAYER_PROFILE_ORIGINAL_USER_REFERENCE.png`** as binding visual references, **complete the frontend design and UX of the application end to end**. Do not stop at a static mockup, prototype, CSS-only redesign, or one redesigned page. Preserve every existing backend, warehouse, API, authentication, security boundary, data accuracy and ADBMS capability; if they have not yet been implemented, build the necessary V3 foundations before connecting the UI. Make all customer-facing pages feel like one professionally authored, cohesive esports intelligence product.

The visual standard is a boutique senior product design studio's work: purposeful information hierarchy, contemporary but restrained esports styling, dense analytical tables that remain readable, precise charts, carefully designed iconography, polished states and smooth motion. **Absolutely avoid generic AI-generated dashboard patterns**, gratuitous boxes/cards, neon floods, gradients, stock cyberpunk styling, blurry glass everywhere, indiscriminate icons, glowing fake statistics or decorative movement.

## Required files to read before changing code
1. `AGENTS.md`, `01_START_HERE/README_FIRST.md` and `14_EXTRAS/INTEGRATION_AND_STARTUP_MODES.md` (decide Mode A existing repo or Mode B from bundled V3 specification).
2. `10_REFERENCE_IMAGES/PLAYER_PROFILE_ORIGINAL_USER_REFERENCE.png` visually, then `REFERENCE_ZONE_MAP_ANNOTATED.png`, the eight region crops, `REFERENCE_GUIDE.md` and five supplemental concept screenshots (concepts are non-binding).
3. `03_DESIGN_SYSTEM/` every Markdown file, `11_DESIGN_TOKENS/` token files.
4. `04_PAGE_SPECS/` every route spec.
5. `05_COMPONENTS/` and `06_INTERACTIONS/` every file.
6. `07_DATA_BINDINGS/` contracts and the V3 backend's actual API/schema.
7. `08_ACCESSIBILITY_QA/` and **all 252** `13_ACCEPTANCE_AND_EVIDENCE/` UI tests (66 P0), in addition to V3 academic/product tests; do NOT confuse specified tests with tests that have passed.
8. `09_IMPLEMENTATION_PLAN/IMPLEMENTATION_SEQUENCE.md` and `09_IMPLEMENTATION_PLAN/WORK_LOG_AND_RECOVERY.md`.
9. `12_INTERACTIVE_REFERENCE/index.html` as an **offline behavioral/design reference only** (plain HTML/CSS/JS, no connection to the actual product); its invented values and simplified route wireframes are NOT acceptable final application functionality.

Where the handoff location differs, discover its actual root and keep internal relative paths valid.

## Startup decision: do not skip
First inspect workspace for actual source code. **Mode A:** upgrade existing repo without deleting any working feature; record baseline. **Mode B:** if actual code is absent, extract `14_EXTRAS/ORIGINAL_PROJECT_V3_SPECIFICATION_ARCHIVE.zip` and build the V3 application (academic ADBMS plus customer Next.js/FastAPI product) per its original phases; **that ZIP is a specification, not implementation**. Implement these UI specs while building frontend, run V3 tests and this UI matrix. Do not stop after creating design docs, routes with mock data or a beautiful prototype. Do not ask for files already inside this package. Respect system permission approvals and credentials when necessary.

## Critical requirements
- **Preserve and enhance exact reference page design:** left categorized nav, compact top control bar, player hero with identity and tabs, six contextual KPI blocks, rating history, performance overview, role/playstyle, map performance, rank history, recent form and match history. Follow the image's layout hierarchy closely; fix illegible details, overlaps, inconsistent charts, invalid labels and unhelpful empty surfaces.
- **Complete ALL product pages:** login/session states (where V3 exists), Overview, Leaderboards, Players (index + profile), Teams + Comparison, Tournaments, Time Analysis, Integrity Alerts + case review, Imports/warehouse, API & Exports, Settings/Admin, Help/About. Follow every route spec and RBAC. Every working navigation link, filter, chart, tab, table, pagination, search, sort, export, save, review or refresh control must perform a real action; unsupported features must be omitted or clearly disabled with honest explanation.
- **Build one cohesive design system:** versioned tokens, semantic colors, spacing, typography, dense/comfortable table options, accessible primitives, no arbitrary per-page styling, clear component ownership and reusable chart/table configurations.
- **Implement polished motion as specified:** 120–240 ms feedback/navigation and restrained 220–400 ms data transitions only when appropriate, no layout jank, no fake progress, no perpetual pulse, no motion under reduced-motion. Prefer transform/opacity; add exit/enter focus management and cancel obsolete request animations.
- **Connect real data:** use existing FastAPI/Next.js APIs; never insert synthetic screenshot values into real product or silently show mock data if API fails; make source provenance visible. Use backend-specific exact canonical metrics and correct grains. Honor current role, permission, private data and audit rules.
- **Responsive and accessible:** 360×800, 390×844, 768×1024, 1024×768, 1366×768, 1440×900 and 1920×1080. No clipped graph/table/controls; tables must be intentionally scrollable and labelled. Keyboard-only, visible focus, semantic structures, captions/alternative table views for charts, WCAG AA targets and reduced motion.
- **Performance:** target stable 60fps for UI-only motion on supported desktop, avoid client-side 60k-row data tables, implement server pagination/filtering, request cancellation/debounce, skeleton loading without layout shift, measure actual runtime/Core Web Vitals and report measured values. Never advertise benchmark targets as achieved without logs.
- **Professional states:** no-data, insufficient sample size, invalid filters, stale data, unauthorized, backend offline, slow request, partially available metric, failed export, optimistic action conflict, success and rollback, session expiration, confirmation for impactful actions.
- **Product integrity:** no fake 'live match' indicator unless true live data; no fake 'verified' player badge; no fake subscription tier or upgrades if no billing; no invented AI intelligence or risk scores; no automatic bans; data source labels for demo vs customer data. The screenshot is illustrative. Use only licensed or original artwork in the shipping app.

## Execution, with no routine user interruptions
Run a repo inventory and capture a regression baseline, make an implementation plan, then work sequentially through the implementation phases. Make ordinary technical decisions independently; do not ask repetitive clarifications. Use locally available free tools where possible. **Do not bypass permissions, modify unrelated user files, or make unauthorized external service purchases/deployments.** User intervention may be necessary for system approval, secrets, accounts or credentials; record such external blockers exactly.

At each phase: PLAN → IMPLEMENT → TEST UNIT → API/INTEGRATION TEST → REAL-BROWSER TEST → RESPONSIVE/VISUAL CAPTURE → ACCESSIBILITY → PERFORMANCE WHERE RELEVANT → REGRESSION → DOCUMENT → FREEZE. If any test fails, diagnose and fix it before advancing; do not replace a failing test with a weaker assertion. Verify real post-action persisted state, not just toast messages. Maintain a progress ledger and resume support if context is lost.

## Visual acceptance gate
For the Player Profile page, first produce actual 1440×900 and 1672×941 screenshots from the **running app with authorized seeded demo data**, compare visually to the source image, and fix alignment, density, color, type, iconography, chart shapes, labels and responsive overflow. Do not use the screenshot itself as the page background or as a rasterized interface. Then apply the same rigorous visual review to every screen at required breakpoints; verify action/state behavior.

## Independent final verification
Run typecheck, lint, component/unit, API contract/integration, database smoke, relevant auth/RBAC, keyboard and screen-reader smoke, Playwright E2E, axe accessibility, screenshot comparison, reduced-motion and mobile tests, production build, browser console checks, no-dead-control audit, and measured load/interaction performance. Capture failing screenshots and rerun after repairs. Never claim a test passed unless actually executed and logs were saved.

## Required delivery into existing repo
- Working frontend changes and documented integration; existing backend intact.
- Updated design tokens and component library/gallery.
- All completed routes and correct live API bindings.
- Screenshots of final **running product** for every route, 1366×768 + 390×844 and Player Profile 1672×941.
- Route and UI-state test results, a11y/keyboard/reduced-motion evidence, actual performance results, complete regression results.
- `docs/uiux-implementation-ledger.md`, `docs/uiux-visual-audit.md`, `docs/uiux-release-readiness.md`, a list of external blockers, and a final clean release ZIP/build where appropriate.
- If material gates are blocked, state **NOT CUSTOMER READY** clearly, with exact reasons. Otherwise only describe a tested release candidate, not a mythical zero-defect guarantee.

**Begin now. Inspect what code is actually present, choose Mode A or Mode B, read all handoff materials, then execute the relevant V3 phases plus all 14 UI/UX phases. Deliver an integrated, running application with test evidence, not merely a plan, fake data dashboard or prototype.**
