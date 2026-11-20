"""Record exact NQROOMS3 interior-only hunks against the pinned hotfix."""
import difflib
import hashlib
import json
import subprocess
from pathlib import Path

BASE = '3ccafb054ab0d186c07e144c8a522bf6812123b1'
rows = []
for file in ['js/lm/thptnq_campus.js', 'js/lm/thptnq_campus_materials.js']:
    before = subprocess.check_output(['git', 'show', BASE + ':' + file], timeout=30)
    after = Path(file).read_bytes()
    a, b = before.decode().splitlines(keepends=True), after.decode().splitlines(keepends=True)
    blocks = [{'before': ''.join(a[g[0][1]:g[-1][2]]), 'after': ''.join(b[g[0][3]:g[-1][4]])}
              for g in difflib.SequenceMatcher(None, a, b, autojunk=False).get_grouped_opcodes(3)]
    rows.append({'file': file, 'baseSha256': hashlib.sha256(before).hexdigest(),
                 'finalSha256': hashlib.sha256(after).hexdigest(), 'blocks': blocks})
Path('tools/qa/nqrooms3/source_hunks.json').write_text(json.dumps({'base': BASE, 'files': rows}, ensure_ascii=False, indent=2) + '\n')
