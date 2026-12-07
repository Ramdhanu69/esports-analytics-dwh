# Permanent repo instructions: MATCH/INTEL UI/UX implementation

Read `01_START_HERE/README_FIRST.md` and the full referenced docs first. **The reference is the user's player-profile screenshot**, not a generic inspiration board. Match the overall shell, compact density, location of important data, sports/esports identity and rich player analytics. Maintain V3 backend/API/security contracts, tests and academic ADBMS obligations.

## Execution sequence (do not skip)
DISCOVER EXISTING APP → RECORD BASELINE → MAP SCREENSHOT TO UI COMPONENTS → BUILD TOKENS → BUILD RESPONSIVE APP SHELL → BUILD PLAYER PROFILE → VERIFY VISUAL FIDELITY → BUILD OTHER ROUTES → REAL API INTEGRATION → ALL STATES → A11Y → MOTION → CROSS-BROWSER → PERF → SECURITY/REGRESSION → CAPTURE PROOF → FINAL HANDOFF.

## Rules
- Prefer TypeScript strict, Next.js as already used by V3, server/API boundary and tested, accessible primitives. Existing repo's tooling takes precedence where compatible. Never silently replace backend or framework.
- Preserve all preexisting working capabilities; apply small, reversible changes; do not rewrite migrations without a separate approved reason.
- Use server data only. The offline prototype and screenshots use **invented demo values**, never production fixtures in a customer space. No invisible mock fallback on failed API.
- No proprietary player images or publisher artwork copied from the screenshot into shipping product without verified rights. Use authorized assets or neutral product-safe fallback. Brand symbols may require rights clearance.
- Do not convert statistical anomalies into accusations of cheating. Preserve reviewer audit and authorization.
- No inaccessible styling or fake button affordances. Always handle hover, focus, press, disabled, busy, error, success and empty where applicable.
- Optimize for legibility and analytical utility, not maximal visual effects. Use motion only for transitions, feedback and attention hierarchy, with reduced-motion and fallback rules.
- Automated tests must execute in a **real browser** and against the **actual backend**. Visual mockups are supplemental evidence only.
- Record every changed file, command, result, screenshot and unresolved blocker in `docs/uiux-implementation-ledger.md` inside the real app repo.
- If local installs require UAC/security permission, honor it. Never bypass OS controls, never remove unrelated data or disable system safeguards.
- If a tool is unavailable, substitute an evidence-equivalent or report the exact blocker; no fabricated checks.

## Source of truth precedence
1. V3 project's **correctness, authorization, database and public API contracts**.
2. User-provided reference screenshot for player-profile **layout and visual style**.
3. This package's new **interaction, accessibility, responsiveness, data correctness and motion contracts**.
4. Offline HTML prototype as optional **design behavior illustration**, never as canonical business logic.
5. Agent judgement for unpictured routes within the established system. When ambiguous, favor simpler and more usable.

## Standalone-pack startup rule
If only this handoff archive is present and no actual product source exists, extract `14_EXTRAS/ORIGINAL_PROJECT_V3_SPECIFICATION_ARCHIVE.zip`, implement the real V3 software first, then apply this UI. A spec ZIP is NOT proof that the original product has already been built. See `14_EXTRAS/INTEGRATION_AND_STARTUP_MODES.md`.
