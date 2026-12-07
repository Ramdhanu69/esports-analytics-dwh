# Senior designer visual review rubric — acceptance is earned, not asserted

Score each **real-app** route from 0–4 for every criterion with screenshot evidence and a short rationale. 0 = absent/broken, 1 = weak, 2 = usable but inconsistent, 3 = strong professional, 4 = distinctive and exceptionally clear. Score is advisory; even a high average does not override a security, a11y or data-correctness failure.

| Criterion | What expert review checks | Common weak pattern |
|---|---|---|
| Information hierarchy | Key question/task obvious within 3 seconds | Equal-weight KPI cards everywhere |
| Layout & density | Dense but not cramped, aligned edges, thoughtful proportions | Giant blank zones or too many small cards |
| Typography | Readable 12–32px hierarchy, numerical alignment | Mixed fonts, random boldness, tiny labels |
| Color semantics | Teal for interaction, green/red for outcomes, adequate contrast | Neon gradients used for everything |
| Chart truthfulness | Axes, units, time ranges, sample sizes explicit | Mystery radar/illegible graph or invented stats |
| Table usability | Sorting/filter/paging state, stable rows and readable columns | Endless client-side list without columns |
| Identity & originality | Esports-specific, consistent brand with minimal gimmicks | Generic finance/AI admin template |
| Interaction choreography | 100–280ms feedback improves understanding | Perpetual shimmer, bouncing cards |
| Loading and failure states | Honest errors and retry, stable skeletons | Fabricated fallback numbers or dead spinners |
| Keyboard & focus | Every important action reachable and focus-managed | Mouse-only hover menus and missing focus |
| Responsive adaptation | Phone/tablet purposely recomposed, no invisible controls | Desktop squeezed to mobile size |
| Component consistency | Same forms, popovers, table controls across routes | Each screen looks like separate generated concept |
| Data provenance & ethics | Synthetic/real clear, statistical alert caveats clear | Fake live, fake 'pro', verdicts as proof |

**Required reviews:** initial design system, after screenshot-profile route, after all route integrations, after responsive pass, final independent design review. Document each defect, priority, correction and before/after screenshot. Do not merely declare 'looks professional'.

## Actionable defect examples

- If the 1672×941 Player screen shows only two match rows due to oversized hero, tighten modules before shrinking text below 12px.
- If radar depends on unavailable events, use sourced bars rather than drawing five arbitrary numbers.
- If rank history falsely draws `#1` from tier/points, replace with a tier+points timeline.
- If many page buttons appear without endpoints, wire real backend actions or remove them; never attach a success toast as a substitute.
- If phone view clips top filters, collapse noncritical filters into an accessible dialog; keep scope visible.
- If graph highlights cannot be read via keyboard, provide point focus or adjacent data table.
