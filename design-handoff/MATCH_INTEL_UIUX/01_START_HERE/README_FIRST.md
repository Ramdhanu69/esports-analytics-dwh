# MATCH/INTEL — Senior Product UI/UX Handoff, edition 1

## Purpose
This is a **design-and-frontend-implementation handoff** for Google Antigravity. It is based on the **exact player analytics screenshot supplied by the project owner**, preserved unmodified at `10_REFERENCE_IMAGES/PLAYER_PROFILE_ORIGINAL_USER_REFERENCE.png`. It provides a senior-grade UI implementation layer for the **Esports Match Analytics ADBMS customer-grade V3 application**. If working V3 code exists, preserve and improve it; if it does not, the original V3 build specification is included so Antigravity can build the complete project first. Do not assume the specification is executable source code.

**Use case:** Build a distinctive, highly usable, smooth, premium esports analytics product that reads as the work of a senior product design and frontend engineering team. The player screen in the screenshot is the visual anchor for every other route.

## First actions in Antigravity
1. Open the actual application repository in Antigravity if it exists. If not, open a new empty workspace and use the embedded V3 specification in `14_EXTRAS/` to build the application before wiring the production UI. See `14_EXTRAS/INTEGRATION_AND_STARTUP_MODES.md`. Preserve any existing functionality, migrations, APIs, data, role permissions, audit logs, and tests.
2. Copy the entire contents of this package into the repository at `design-handoff/MATCH_INTEL_UIUX/` (or keep it adjacent and point Antigravity to the absolute path). Do not put it inside build output.
3. Paste **`02_MASTER_PROMPTS/MASTER_PROMPT_ANTIGRAVITY.md`** into the Antigravity chat. A shorter pasteable copy is `COPY_THIS_INTO_ANTIGRAVITY.txt`.
4. Agent reads `AGENTS.md`, `09_IMPLEMENTATION_PLAN/IMPLEMENTATION_SEQUENCE.md`, `03_DESIGN_SYSTEM/*`, `04_PAGE_SPECS/*`, `06_INTERACTIONS/*`, `07_DATA_BINDINGS/*`, `08_ACCESSIBILITY_QA/*`, and the source screenshot **before coding**.
5. Open `12_INTERACTIVE_REFERENCE/index.html` in a local browser for a **working offline visual design reference**. Its example data are deliberately simulated and must never be used in the real product.
6. Agent executes design-system-first implementation, then real-data integrations, real-user journeys, visual/functional/a11y/performance tests and iterations. It must deliver screenshots and test evidence.

## Navigation and file index
- `AGENTS.md`: permanent implementation contract.
- `02_MASTER_PROMPTS/MASTER_PROMPT_ANTIGRAVITY.md`: single orchestration prompt.
- `03_DESIGN_SYSTEM/`: design language, tokens, layout metrics, exact screenshot mapping and visual anti-patterns.
- `04_PAGE_SPECS/`: detailed routes, individual sections, interactions and state behavior.
- `05_COMPONENTS/`: components and code contracts.
- `06_INTERACTIONS/`: motion, keyboard, pointer, responsive, navigation and forms.
- `07_DATA_BINDINGS/`: connection to V3 API, formulas and provenance correctness.
- `08_ACCESSIBILITY_QA/`: WCAG, design QA and real app screenshots.
- `09_IMPLEMENTATION_PLAN/`: phased delivery, CI, failure handling and stop criteria.
- `10_REFERENCE_IMAGES/`: **exact original uploaded screenshot + annotated zone map + region crops + color direction + 5 supplemental conceptual screen references**.
- `11_DESIGN_TOKENS/`: machine-readable design tokens and base CSS.
- `12_INTERACTIVE_REFERENCE/`: dependency-free, offline **design reference prototype, not a backend-connected application**.
- `13_ACCEPTANCE_AND_EVIDENCE/`: **252 specified UI/UX test cases (66 P0)**, execution contract and evidence requirements; the previous V3 tests are additional.

## Non-negotiable quality rules
1. **Screenshot fidelity:** retain the source layout's recognizable information hierarchy, visual proportions and functional features; improve spacing, readability and usability rather than blindly duplicating screenshot artifacts.
2. **Product consistency:** all pages share one rail, top command bar, type scale, color semantics, table/charts system and motion rules; no one-off AI-styled UI per route.
3. **Correctness before decoration:** use actual API/DB values, dates, ranks, matching grains and sources. Never fabricate customer data, alert results, ratings, verified badges or esports images.
4. **No fake success:** every visible control works or is explicitly disabled with an explanation; use real loading/empty/error/permission/slow-connection states.
5. **Performance:** smooth navigation, virtualized or paginated large data, reduced re-renders and measured interactions; animations never conceal latency.
6. **Accessible:** keyboard-only use, focus rings, sensible tab order, readable contrast and reduced motion.
7. **Continuous checks:** lint → types → unit → integration → real browser E2E → visual screenshot comparison → accessibility → performance → regression → evidence.
8. **Release truthfulness:** do not claim production ready without passing gates and documenting any exceptions; do not promise 100% absence of defects.

## Important source-vs-example distinction
The reference screenshot shows **illustrative** esports names, photos, labels, times and values; the actual ADBMS dataset was specified as synthetic with roughly 300–400 players, 6,000+ matches, and 60,000+ performances. This screenshot's values and player portraits must NOT be hardcoded as real records. Actual stats must come from the backend or be labeled demo.

## Packaging
This handoff ZIP contains **design instructions, original reference art, reference prototype, token sources and test contracts**. It does not contain a completed, verified customer product. Antigravity must implement, test and document that output in the real repo.

## Source pack bundling
The single handoff ZIP includes the original V3 build-specification archive at `14_EXTRAS/ORIGINAL_PROJECT_V3_SPECIFICATION_ARCHIVE.zip` for a greenfield workspace. This is a *reference specification* only. See `10_REFERENCE_IMAGES/REFERENCE_GUIDE.md` for primary-vs-supplemental image precedence. The offline interactive example is a visual design artifact, not an implemented product.
