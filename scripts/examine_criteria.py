import json
from pathlib import Path

p = Path("contracts/product_acceptance_criteria.json")
data = json.loads(p.read_text(encoding="utf-8"))

print(f"Total cases: {len(data['cases'])}")
for idx, c in enumerate(data['cases'], 1):
    print(f"[{idx:03d}] {c['id']} | {c['area']} | {c['scenario']}")
