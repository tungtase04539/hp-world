"""Exact reviewed D6CORE1 source deltas against the owner-pinned live base."""
import difflib
import hashlib
import json
import subprocess
from pathlib import Path

BASE = '64498e7c743af6537978c7196cd4a4b5567064bb'
files = ['js/lm/thptnq_campus.js', 'js/lm/thptnq_campus_materials.js',
         'js/lm/thptnq_plan.js', 'tools/nq/plan_from_v2b.mjs',
         'tools/nq/data/nq_plan_v2b.min.json', 'content/nq/entries.json', 'js/lm/registry.js']
rows = []
for file in files:
    before = subprocess.check_output(['git', 'show', BASE + ':' + file], timeout=30)
    after = Path(file).read_bytes()
    if before == after:
        continue
    a, b = before.decode().splitlines(keepends=True), after.decode().splitlines(keepends=True)
    blocks = [{'before': ''.join(a[g[0][1]:g[-1][2]]), 'after': ''.join(b[g[0][3]:g[-1][4]])}
              for g in difflib.SequenceMatcher(None, a, b, autojunk=False).get_grouped_opcodes(3)]
    rows.append({'file': file, 'baseSha256': hashlib.sha256(before).hexdigest(),
                 'finalSha256': hashlib.sha256(after).hexdigest(), 'blocks': blocks})
Path('tools/qa/d6core/source_hunks.json').write_text(json.dumps({'base': BASE, 'files': rows}, ensure_ascii=False, indent=2) + '\n')
