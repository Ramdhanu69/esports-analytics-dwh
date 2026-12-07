# Interaction map, keyboard behavior, and focus recovery

## Global
- `Ctrl/Cmd+K` opens global player/team/match search as accessible combobox; Esc closes; Up/Down choose results; Enter opens; initial focus search field; old focus restored on close.
- `Alt+←` / browser Back preserves route, filters, selected tab and scroll where practical. All filter and tab state must be URL-deep-linkable.
- Sidebar collapse keyboard operable (Enter/Space); collapsed icon tooltip accessible on focus; selected route has `aria-current=page`; document skip-to-content link appears on focus.
- Date picker labels a single active date range, validates inclusive start / exclusive end at API boundary, explicitly says timezone; invalid range produces field-level error.
- Search never reveals cross-role/private data through autocomplete.

## Player profile
- `Overview` default tab; each tab key accessible. If using WAI-ARIA tabs, arrow keys move between tabs and Home/End move to ends; if using links, conventional link semantics are fine.
- Date range chips 7D/30D/90D/1Y update chart and optionally KPI scope; do not silently have mismatched periods. Loading state appears in chart only, no page-wide flash.
- Chart points keyboard focusable or provide `View data table` toggle. Tooltip with data value, unit, n and date can be reached without mouse.
- Map row click filters match history; filter chip appears with clear/remove. Press Back restores prior map selection. No data if map has 0 matches.
- Match row `View details` opens dialog/drawer; initial focus heading/close; Esc closes (unless irreversible pending action); return focus to triggering row. Drawer content uses real match ID and data.
- Rank history as-of picker reveals matched `[valid_from,valid_to)` interval, if any. User can pick earlier date and see correct absence. Do not overwrite 'current' with arbitrary history.

## Team comparison
Choose game → select Team A → choose Team B with game-compatible options → compare. Two selectors must not choose same team. Swap updates all chart colors/labels and URL deterministically. Heatmap cell opens map-specific matches; accessible table equivalent.

## Integrity reviewer
Choose case → examine signals and match evidence → select `Keep under review / Escalate / Dismiss` → enter mandatory rationale → confirm → await real server persisted audit. On 403/409 display actionable error and reread server state. Do not treat 'High risk' as conviction.

## Imports
Upload → validate → preview row rejects → explicit commit confirmation → job processing → verified finished job. Browser refresh maintains server job ID and state. Danger cancel or overwrite requires confirmation. Unauthorized accounts see access denied rather than upload affordances.

## Global state behavior
A pending operation: visible spinner/text and `aria-busy`; an empty dataset: explanatory callout and reset filter; network failure: safe request ID + Retry; stale data: exact age + manual refresh only if authorized; session expiry: protected content disappears and safe login redirect.
