# MATCH/INTEL — Complete Antigravity Senior UI/UX Handoff

**Start here.** This archive is a comprehensive design-and-implementation **instruction package** anchored to the user's exact `1672 × 941` Player Profile screenshot. It is NOT the finished, verified application.

## 60-second setup

1. Extract the entire ZIP. **Keep subfolders intact** (do not paste individual markdown files without images/tokens/tests).
2. Open the extracted folder in Google Antigravity. If a working esports project repo exists, open that in Antigravity too and point the agent to this directory; otherwise the archive contains the earlier V3 build specification for a fresh full-product build.
3. Paste the **complete contents of `COPY_THIS_INTO_ANTIGRAVITY.txt`** into the agent chat (same text as `02_MASTER_PROMPTS/MASTER_PROMPT_ANTIGRAVITY.md`).
4. Agent first reads `AGENTS.md`, `01_START_HERE/README_FIRST.md` and `14_EXTRAS/INTEGRATION_AND_STARTUP_MODES.md` and selects its build mode. It must inspect the exact Player screenshot and all page specs before coding.
5. Agent implements a real customer-facing Next.js UI using real V3/FastAPI data, preserves the academic Streamlit dashboard and ADBMS behavior, runs the acceptance matrix and provides screenshots/logs/release evidence.

## Package structure

| Folder | Content |
|---|---|
| `01_START_HERE/` | Operating instructions and source-of-truth rules |
| `02_MASTER_PROMPTS/` | Complete Antigravity master prompt and context-resume prompt |
| `03_DESIGN_SYSTEM/` | Visual language, screenshot geometry, component and state tokens |
| `04_PAGE_SPECS/` | Specifications for all screens, not just the player page |
| `05_COMPONENTS/` | Reusable component contracts and ownership |
| `06_INTERACTIONS/` | Precise smooth motion rules and end-to-end journeys |
| `07_DATA_BINDINGS/` | V3 API wiring, formulas, limits, metric correctness |
| `08_ACCESSIBILITY_QA/` | Accessibility, responsive behavior and visual/no-dead-controls audit |
| `09_IMPLEMENTATION_PLAN/` | 14 integration phases and recovery ledger |
| `10_REFERENCE_IMAGES/` | Exact original screenshot, annotated zones, eight close-up crops, palette and five additional concept images |
| `11_DESIGN_TOKENS/` | Copyable CSS custom properties and JSON design token model |
| `12_INTERACTIVE_REFERENCE/` | Offline responsive HTML/CSS/JS reference with local interactions + its desktop/mobile previews |
| `13_ACCEPTANCE_AND_EVIDENCE/` | 252 individually specified UI/UX acceptance tests and execution rules |
| `14_EXTRAS/` | Original V3 spec ZIP for greenfield cases, integration modes, rights/review/motion/release checklists |

## Two hard rules

- The uploaded screenshot is a **visual reference**. Invented stats, copyrighted portraits, team emblems and game art appearing inside screenshots are *not* a data source and must not be copied into production without authorization.
- The test matrix is a list of **requirements, not executed passes**. Antigravity must test the running customer product and classify readiness based on evidence. No realistic project can be guaranteed bug-free by an instruction package.

## Useful starting links within the extraction

- Primary image: `10_REFERENCE_IMAGES/PLAYER_PROFILE_ORIGINAL_USER_REFERENCE.png`
- Image guidance: `10_REFERENCE_IMAGES/REFERENCE_GUIDE.md`
- Main visual spec: `04_PAGE_SPECS/01_PLAYER_PROFILE_PIXEL_LEVEL.md`
- Offline sample UI: `12_INTERACTIVE_REFERENCE/index.html`
- Integration mode: `14_EXTRAS/INTEGRATION_AND_STARTUP_MODES.md`
- Master prompt: `COPY_THIS_INTO_ANTIGRAVITY.txt`
- QA: `13_ACCEPTANCE_AND_EVIDENCE/UIUX_ACCEPTANCE_MATRIX.csv`

**Expected result:** actual integrated Next.js frontend + secure API, all required customer pages/states, polished design/motion, responsive desktop/mobile, real data provenance, independent QA evidence and a clearly documented release decision.
