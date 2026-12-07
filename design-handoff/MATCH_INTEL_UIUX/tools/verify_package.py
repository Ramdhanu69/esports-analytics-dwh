#!/usr/bin/env python3
"""Verify this extracted MATCH/INTEL handoff package, not the production application."""
import csv
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

ROOT=Path(__file__).resolve().parents[1]
manifest=ROOT/'PACKAGE_MANIFEST.json'
if not manifest.exists():
    raise SystemExit('FAIL: package manifest absent')
obj=json.loads(manifest.read_text(encoding='utf-8'))
errors=[]
for entry in obj['files']:
    p=ROOT/entry['path']
    if not p.is_file(): errors.append('MISSING '+entry['path']); continue
    b=p.read_bytes()
    if len(b)!=entry['size']: errors.append('SIZE '+entry['path'])
    if hashlib.sha256(b).hexdigest()!=entry['sha256']: errors.append('SHA256 '+entry['path'])
critical=['START_HERE.md','AGENTS.md','COPY_THIS_INTO_ANTIGRAVITY.txt',
    '10_REFERENCE_IMAGES/PLAYER_PROFILE_ORIGINAL_USER_REFERENCE.png',
    '14_EXTRAS/ORIGINAL_PROJECT_V3_SPECIFICATION_ARCHIVE.zip',
    '13_ACCEPTANCE_AND_EVIDENCE/UIUX_ACCEPTANCE_MATRIX.csv',
    '12_INTERACTIVE_REFERENCE/index.html']
for s in critical:
    if not (ROOT/s).is_file(): errors.append('CRITICAL MISSING '+s)
if (ROOT/'COPY_THIS_INTO_ANTIGRAVITY.txt').read_bytes()!=(ROOT/'02_MASTER_PROMPTS/MASTER_PROMPT_ANTIGRAVITY.md').read_bytes():errors.append('MASTER PROMPT COPY MISMATCH')
with (ROOT/'13_ACCEPTANCE_AND_EVIDENCE/UIUX_ACCEPTANCE_MATRIX.csv').open(newline='',encoding='utf-8') as f: rows=list(csv.DictReader(f))
if len(rows)!=obj['uiux_test_cases'] or len(set(r['id'] for r in rows))!=len(rows): errors.append('TEST MATRIX COUNT/DUPLICATE ID')
with ZipFile(ROOT/'14_EXTRAS/ORIGINAL_PROJECT_V3_SPECIFICATION_ARCHIVE.zip') as z:
    if z.testzip() is not None: errors.append('EMBEDDED V3 ARCHIVE CRC')
if errors:
    for e in errors:print('FAIL:',e)
    raise SystemExit(1)
print('PASS: extracted package integrity verified')
print('FILES:',len(obj['files']),'| UIUX TEST CASES:',len(rows),'| P0:',sum(r['priority']=='P0' for r in rows))
print('Primary user image SHA256:',hashlib.sha256((ROOT/'10_REFERENCE_IMAGES/PLAYER_PROFILE_ORIGINAL_USER_REFERENCE.png').read_bytes()).hexdigest())
print('NOTE: package integrity check is NOT a claim that software builds or passes UI tests.')
