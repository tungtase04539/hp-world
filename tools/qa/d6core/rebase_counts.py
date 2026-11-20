"""D6CORE1: one final shared-census rebase with exact before/after receipts."""
from pathlib import Path
import hashlib
import json
import re

base = [15088, 15142, 31345, 34833]
rows = [json.loads(Path(f'E/accepted-T{t}.json').read_text()) for t in range(4)]
counts = [r['triangles'] for r in rows]
delta = [n - old for n, old in zip(counts, base)]
assert delta == [578, 578, 812, 812]
assert all(r['calls'] == 8 and not r['overlaps'] for r in rows)
assert all(all(r['geometry'][key] == 0 for key in ['invalid', 'badNormals', 'degenerate', 'duplicates', 'outside']) for r in rows)
caps = [counts[1] + 150, counts[3] + 500]
replacements = dict(zip(map(str, base), map(str, counts)))
replacements.update({str(old): str(old + delta[t]) for old, t in [
    (15292, 1), (35333, 3), (7127, 1), (19558, 3), (7354, 1), (19867, 3),
    (140313, 1), (325388, 3), (6244, 1), (15022, 1), (34461, 3)]})
files = ['tests/nqcampus4c_detail.test.mjs', 'tests/nqcampus4_layout.test.mjs',
         'tests/nqcampus_geometry.test.mjs', 'tests/nx142_lm_budget.test.mjs',
         'tests/lm/nhaken2g_caps.test.mjs', 'tests/nq/nqflagfix.test.mjs',
         'tests/nq/nqgate1fufu.test.mjs', 'tests/nq/flaggame.test.mjs',
         'tests/trong1_drum.test.mjs', 'tests/nq/integ2_shell.test.mjs',
         'tests/nqwall1_stairwell_closed.test.mjs', 'tests/nq/nqgate1.test.mjs',
         'tests/nqroof1_envelope.test.mjs', 'tools/qa/nqcampus/probe.mjs']
receipt = []
for name in files:
    p = Path(name)
    raw = p.read_bytes()
    sep = '\r\n' if b'\r\n' in raw else '\n'
    lines, changes = [], []
    for n, line in enumerate(raw.decode().splitlines(), 1):
        code, delimiter, comment = line.partition('//')
        new = re.sub(r'\b(' + '|'.join(replacements) + r')\b', lambda m: replacements[m[0]], code) + delimiter + comment
        if new != line:
            changes.append({'line': n, 'before': line, 'after': new})
        lines.append(new)
    if changes:
        first = 1 if lines[0].startswith('await import') else 0
        lines.insert(first, '// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.')
        p.write_bytes((sep.join(lines) + sep).encode())
        receipt.append({'file': name, 'changes': changes})

def replace(file, old, new):
    p = Path(file)
    raw = p.read_bytes()
    assert raw.count(old.encode()) == 1, (file, old)
    p.write_bytes(raw.replace(old.encode(), new.encode()))

replace('js/lm/registry.js', '  thptnq: { 3: 35333, 1: 15292, calls: 8 },',
        f'  // D6CORE1: owner 20/11: D6 corridor section and central stair; +578 T1 / +812 T3; measured {counts[1]}/{counts[3]}, caps = measured +150/+500.\n  thptnq: {{ 3: {caps[1]}, 1: {caps[0]}, calls: 8 }},')
replace('tests/nq/integ2_shell.test.mjs', 'windows[t]+[213,213,383,383][t]+[2370,2370,2212,2212][t]',
        'windows[t]+[213,213,383,383][t]+[2370,2370,2212,2212][t]+[578,578,812,812][t]')
replace('tests/cvhflag1_runtime.test.mjs', 'total-(tier===3?383:213)-(tier===3?2212:2370),',
        'total-(tier===3?383:213)-(tier===3?2212:2370)-(tier===3?812:578),')
replace('tests/nqwin2_budget.test.mjs', 's.triangles-base-[213,213,383,383][s.tier]-[2370,2370,2212,2212][s.tier]<=',
        's.triangles-base-[213,213,383,383][s.tier]-[2370,2370,2212,2212][s.tier]-[578,578,812,812][s.tier]<=')

pins = Path('tests/nqfence1_preserved_features.json')
data = json.loads(pins.read_text())
previous = data['tiers']
data['tiers'] = {str(t): r['preserved'] for t, r in enumerate(rows)}
data['d6coreProvenance'] = {'base': '64498e7c743af6537978c7196cd4a4b5567064bb', 'previous': previous,
                            'delta': delta, 'cause': 'owner 20/11: D6 corridor section and central stair. Exact-hunk beforeD6CORE1 restores every pinned-base source byte; boundary, roof and camera solver unchanged. Ordered attributes quantised at 1e-5 through tools/qa/integ2/census.mjs.', 'windowsVerified': False}
pins.write_text(json.dumps(data, indent=2) + '\n')
old_census = json.loads(Path('tools/qa/nqrooms2/census.json').read_text())
for t, old in [(t, old_census['hashes'][t]['rest']) for t in (1, 3)]:
    replace('tests/nq/flaggame.test.mjs', old, rows[t]['rest'])
p = Path('tools/qa/i1_offgraph.mjs')
s = p.read_text()
s = re.sub(r"('js/lm/registry.js':')[a-f0-9]{64}", lambda m: m[1] + hashlib.sha256(Path('js/lm/registry.js').read_bytes()).hexdigest(), s)
p.write_text(s)
Path('E/d6core-count-changes.json').write_text(json.dumps(receipt, indent=2) + '\n')
Path('tools/qa/d6core/census.json').write_text(json.dumps({'base': base, 'final': counts, 'delta': delta,
    'caps': {'1': caps[0], '3': caps[1]}, 'landmarks': {'1': 140313 + delta[1], '3': 325388 + delta[3]},
    'hashes': [{k: r[k] for k in ['tier', 'geometryHash', 'preserved', 'rest', 'collisionHash', 'walking', 'physical', 'fullCollision']} for r in rows],
    'method': 'tools/qa/integ2/census.mjs; ordered attributes; 1e-5 quantisation', 'windowsVerified': False}, indent=2) + '\n')
print(json.dumps({'base': base, 'delta': delta, 'final': counts, 'caps': caps}))
