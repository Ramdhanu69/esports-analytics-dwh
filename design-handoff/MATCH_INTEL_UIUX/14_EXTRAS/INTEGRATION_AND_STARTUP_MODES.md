# Integration model: supports existing code OR a fresh workspace

This ZIP is designed to work whether the user already has a functional V3 application or gives only this UI/UX package to Antigravity. **Do not treat the bundled V3 specification archive as completed working code.**

## Mode A — existing application (preferred when code exists)

1. Locate repository root by checking `package.json`, Next.js app routes, FastAPI entrypoint, migrations, compose files, tests and git metadata. If multiple candidates exist, identify the genuine current one from code/tests; do not overwrite unrelated folders.
2. Capture baseline: git status/commit, existing tests, screenshots of routes, DB/API health and known defects. Do not wipe or force-reset local work.
3. Add this handoff to `design-handoff/MATCH_INTEL_UIUX/` or use as a separate workspace reference. Implement in small commits with no unrelated file mutations.
4. Inspect actual OpenAPI and data models. V3 written contracts are planning references; **running code and actual migrations take precedence on implementation specifics** unless contradicting verified correctness/security requirements.
5. Build tokens/components, the exact Player Profile, then all routes and responsive states. Never replace backend/database to simplify a UI requirement. Add API fields only when needed and validated by tests.
6. Run existing regression suite after each shared component change; never silently remove working features.

## Mode B — fresh folder / application not yet built

1. Inspect the package and find `14_EXTRAS/ORIGINAL_PROJECT_V3_SPECIFICATION_ARCHIVE.zip`. It contains the previously prepared 82-file V3 **build specification**, not production source code.
2. Extract that reference archive into a safe work directory (for example, `specs/v3_original/`) and read `PRODUCT_EDITION_READ_FIRST.md`, `MASTER_PROMPT_FOR_ANTIGRAVITY.md`, `docs/16_PRODUCT_SCOPE_ARCHITECTURE.md`, `contracts/product_api_contract.md`, `contracts/PRODUCT_RELEASE_GATES.md` and the 21 development phases.
3. **Build the V3 product first** following those requirements: PostgreSQL warehouse, actual data loader, synthetic data generation, SQL/PLpgSQL/OLAP/temporal/active DB functions, protected FastAPI, session/auth, actual imports, Next.js customer product, Streamlit academic dashboard, deployment and documentation.
4. Apply this UI/UX package as the **binding visual/experience implementation** of the Next.js customer product. Do not defer it until a cosmetic final week; build tokens/shell alongside app foundations.
5. Do all academic and commercial acceptance tests from V3 **plus** `13_ACCEPTANCE_AND_EVIDENCE/UIUX_ACCEPTANCE_MATRIX.csv`; tests are specifications, not passes.
6. Result may remain a release candidate if tests and deployment gates pass. If external credentials, software permissions or security review block completion, report blockers accurately rather than claiming unattended success.

## Routing and data source-of-truth precedence

1. **Security, RBAC, privacy, actual schema invariants and API semantics** validated against working implementation and V3 specification.
2. User's latest exact Player Profile screenshot for visual direction (`10_REFERENCE_IMAGES/PLAYER_PROFILE_ORIGINAL_USER_REFERENCE.png`).
3. This UI/UX package's component, motion, accessibility, states, product consistency and release contracts.
4. Five supplemental screenshot concepts as inspiration only for unpictured pages.
5. Offline demo prototype as interactive design sketch only, never as actual source of user data.

## Do not do these things

Do not assume there is already a complete V3 app just because the V3 ZIP is bundled. Do not claim V3 tests have passed. Do not blindly replace package versions/migrations/compose, delete user content, bypass admin approvals, submit personal secrets to public services or copy copyrighted art into shipping files. Do not hardcode numbers from image references into production. Do not create a fake 'live' match data feed or fabricate advanced radar metrics.

## Contract fidelity

V3's `GET /api/v1/players/{player_id}` and `rating-trend`, `matches`, `rank-as-of` endpoints provide the base player view; `GET /api/v1/overview`, `/leaderboard`, `/teams/compare`, `/alerts` etc cover the rest. Paths listed in this package are *expected V3 design contracts*; inspect actual OpenAPI and implement missing endpoints properly instead of silently faking responses. The academy dashboard stays independently usable and ADBMS-specific SQL reports must remain reproducible.
