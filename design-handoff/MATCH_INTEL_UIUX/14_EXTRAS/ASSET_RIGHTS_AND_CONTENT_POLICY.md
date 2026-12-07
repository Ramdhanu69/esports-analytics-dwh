# UI asset integrity & legal handoff

The screenshots contain invented or illustrative portraits, team marks, map thumbnails and game symbols. Their presence inside the reference pack **does not grant the right to ship them as product assets**. Treat all reference screenshots and crops as design guidance only.

## Production asset policy

- Use original vector monogram/abstract icons for MATCH/INTEL and fictional teams, with documented creator/origin and license.
- For player images: use assets explicitly owned/licensed by a customer, or a consistent initials/avatar fallback; never scrape profiles without consent/rights.
- For publisher logos, game names, game map art: use only with documented trademark/content permissions or appropriate authorized use; otherwise use descriptive labels and neutral map thumbnails.
- Decorative photographic esports banners should not obscure content, compete with charts or destroy contrast. Prefer a tasteful vector/tinted abstract background in profile hero.
- Do not display a real official verification badge without a provenance-backed property in API. Use trust indicators for platform data provenance instead.
- Do not add subscription promotion, payments, live status or automatic AI insights absent actual implementation and permissions.
- All icons must have accessible labels (when actionable) or be marked decorative (when redundant).

## Tracking ledger

Agent must create `docs/uiux-asset-register.csv` with `asset_name,source,owner_or_license,customer_permission,path,usage,alternative_if_unlicensed`. Every image in production must map to this ledger. Unlicensed items fail the release gate; replace or omit them.
