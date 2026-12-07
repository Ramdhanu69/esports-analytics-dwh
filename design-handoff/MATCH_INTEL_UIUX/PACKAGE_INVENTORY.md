# Package inventory (design-only handoff)

The authoritative byte-by-byte list is `PACKAGE_MANIFEST.json`, generated at packaging time and verified by `tools/verify_package.py`.

## Key deliverables

- **One exact 1672×941 source image:** `10_REFERENCE_IMAGES/PLAYER_PROFILE_ORIGINAL_USER_REFERENCE.png`, unchanged from the latest supplied user attachment.
- **Visual guidance:** annotated zone map, eight region crops, original color direction reference and five supplemental mockup concepts (Overview, Leaderboards, Team Comparison, Integrity Investigation, alternate Player Profile).
- **Product design and implementation docs:** design system, page-by-page UI spec, components, motion, full interaction journeys, data-binding and metric correctness, accessibility, responsive, QA and a phased agent execution plan.
- **Copyable tokens:** `11_DESIGN_TOKENS/tokens.css` and `tokens.json`.
- **Offline interactive reference:** `12_INTERACTIVE_REFERENCE/index.html`, `demo.css`, `demo.js`, desktop/mobile example screenshots, with an unmistakable demo-data notice.
- **252 specified acceptance tests** in CSV and JSON, **66 P0**, with evidence and release-gate requirements; they must be executed on the real implementation, not assumed to pass.
- **Original V3 customer-grade project specification archive** embedded in `14_EXTRAS/`, so Antigravity can work even without an existing codebase. It is an instruction archive, not compiled/product source.
- **Master prompt:** `COPY_THIS_INTO_ANTIGRAVITY.txt` and `02_MASTER_PROMPTS/MASTER_PROMPT_ANTIGRAVITY.md` (identical content).
- **Package-integrity tool:** `tools/verify_package.py` (hash/size/CRC/tests count), and an optional offline demo smoke script.

## Verification status

This handoff itself is checked for file completeness, PNG preservation, archive validity and offline demo JavaScript/smoke interactions. **No finished customer application has been built, deployed or certified by this package, and no real V3 regression suite has been run.**
