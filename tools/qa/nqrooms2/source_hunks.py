"""Record exact reviewed source hunks against the owner-pinned live build."""
import difflib
import hashlib
import json
import subprocess
from pathlib import Path

BASE = 'c56fea63b2c73df179fdf26025cb42eb161b53e4'
rows = []
for file in ['js/lm/thptnq_campus.js', 'js/lm/thptnq_campus_materials.js', 'js/lm/registry.js']:
    before = subprocess.check_output(['git', 'show', BASE + ':' + file], timeout=30)
    after = Path(file).read_bytes()
    a, b = before.decode().splitlines(keepends=True), after.decode().splitlines(keepends=True)
    blocks = []
    for group in difflib.SequenceMatcher(None, a, b, autojunk=False).get_grouped_opcodes(3):
        blocks.append({'before': ''.join(a[group[0][1]:group[-1][2]]), 'after': ''.join(b[group[0][3]:group[-1][4]])})
    rows.append({'file': file, 'baseSha256': hashlib.sha256(before).hexdigest(),
                 'finalSha256': hashlib.sha256(after).hexdigest(), 'blocks': blocks})
Path('tools/qa/nqrooms2/source_hunks.json').write_text(json.dumps({'base': BASE, 'files': rows}, ensure_ascii=False, indent=2) + '\n')
