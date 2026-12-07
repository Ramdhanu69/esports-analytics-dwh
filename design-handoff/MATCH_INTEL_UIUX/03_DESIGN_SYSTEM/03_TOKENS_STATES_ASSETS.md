# Tokens, component states, and image rights

## Base palette
See `11_DESIGN_TOKENS/tokens.json` and `tokens.css`; proposed canvas `#071017`, rail `#09131B`, panel `#101D28`, raised `#162631`, border `#263946`, primary text `#F2F7F9`, subdued `#B4C6CD`, accent `#23D8BE`, positive `#4DDBA3`, negative `#FF727D`, caution `#E9BD69`, comparison purple `#A88AF0`. Adjust semantic pairs if contrast evaluation fails; don't randomly diverge among routes.

## Semantic motion/color
Teal = selection/action, not blanket good news. Green = positive direction; coral = loss/critical; amber = needs attention; gray = missing/neutral. A win/loss is *also* explicitly marked W/L with a textual label for accessibility.

## Controls and states
Inputs 36–40px desktop; touch targets 44px; tabs 38–42px; subtle selected underline; panel borders low contrast but visible. Every active control needs **default, hover, focus-visible, active, disabled with reason, loading, resolved, error, empty, unauthorized**; where applicable, pending and roll-back state. Use `aria-busy` and real in-flight state, never loading by fixed timer.

## Data formatting
`font-variant-numeric:tabular-nums`; rating 2 decimals, percentage 1 decimal, count integer with locale grouping, timeframe always identified, datetime with timezone. The screenshot's `+8.4%` growth must not appear unless comparison range is real. Tooltip shows formula and denominator.

## Real art policy
The screenshot's player photo, fantasy character illustration, game/map thumbnails and esports team emblems are **design reference only**. Shipping imagery requires permission/license from rights holders, not a crop from this PNG. Use authorized photos/assets; otherwise initials avatar with restrained geometric pattern and neutral map glyph. Never impersonate a real competitor or show a fabricated `verified` badge.

## Typography
`Inter`, `Geist`, or system `Segoe UI` fallbacks; no font files included. Page heading 30–36px/700, section 15px/650, metric 22–26px/700, body 14–15px, metadata 12–13px. Every key field meets contrast targets and remains legible at 100% browser zoom; 200% zoom tested.
