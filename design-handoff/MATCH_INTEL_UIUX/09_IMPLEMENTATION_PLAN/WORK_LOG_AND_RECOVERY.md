# Persistent agent work ledger + recovery

In the real app repo, create `docs/uiux-implementation-ledger.md` and append on each phase:

```md
## Phase 04 — Rating history
Started (UTC): …
Changed files: …
Design decisions: …
APIs verified against running backend: …
Commands actually run: …
Pass evidence: …
Failures / screenshots: …
Repair details and reruns: …
Unresolved external blockers: …
Phase status: NOT STARTED | IN PROGRESS | BLOCKED | VERIFIED
```

Maintain `docs/uiux-visual-audit.md` with before/after actual viewport captures and specific findings; `docs/uiux-release-readiness.md` with gate outcomes. On context loss, use `02_MASTER_PROMPTS/PHASE_RESUME.md`. If Antigravity can't interact with UAC/credentials/deployment, STOP only that blocked action, avoid destructive workaround, and keep progressing independently where safe.

## Design decision record
For any screenshot element unsupported by real data, write: element, source status, choice (derived accurately/N/A/hidden/disabled), reason, future backend work if requested. Required entries: avatar/photo rights, radar metrics, ACS, clutch/entry success, numerical rank place, verified badge, watchlist persistence, Pro badge and Live match indicator.

## Final deliverable checklist
- Code and changelog; actual screenshots and test logs; no private tokens/images in artifacts.
- SVG/chart/table assets and token sources committed; static reference images kept under developer docs only.
- Correct backend dependency and environment instructions; no mock-mode false pass.
- User workflows and new UI routes documented; keyboard shortcuts listed.
- Auth, privacy, exports and review audit remain secure.
- Clear link to runnable app and final release archive where available.
