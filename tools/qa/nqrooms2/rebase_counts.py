"""NQROOMS2: one final shared-census rebase with exact before/after receipts."""
from pathlib import Path
import hashlib
import json
import re

base = [12718, 12772, 29133, 32621]
rows = [json.loads(Path(f'E/nqrooms2-final-T{t}.json').read_text()) for t in range(4)]
counts = [r['triangles'] for r in rows]
delta = [n - old for n, old in zip(counts, base)]
assert delta == [2370, 2370, 2212, 2212]
assert all(r['calls'] == 8 and not r['overlaps'] for r in rows)
assert all(all(r['geometry'][key] == 0 for key in ['invalid', 'badNormals', 'degenerate', 'duplicates', 'outside']) for r in rows)
caps = [counts[1] + 150, counts[3] + 500]
replacements = dict(zip(map(str, base), map(str, counts)))
replacements.update({str(old): str(old + delta[t]) for old, t in [
    (12922, 1), (33121, 3), (4757, 1), (17346, 3), (4984, 1), (17655, 3),
    (137943, 1), (323176, 3), (3874, 1), (12652, 1), (32249, 3)]})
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
        p.write_bytes((sep.join(lines) + sep).encode())
        receipt.append({'file': name, 'changes': changes})

def replace(file, old, new):
    p = Path(file)
    raw = p.read_bytes()
    assert raw.count(old.encode()) == 1, (file, old)
    p.write_bytes(raw.replace(old.encode(), new.encode()))

replace('js/lm/registry.js', '  thptnq: { 3: 33121, 1: 12922, calls: 8 },',
        f'  // NQROOMS2 A-D: +2370 T1 / +2212 T3; measured {counts[1]}/{counts[3]}, caps = measured +150/+500.\n  thptnq: {{ 3: {caps[1]}, 1: {caps[0]}, calls: 8 }},')
replace('tests/nq/integ2_shell.test.mjs', 'windows[t]+[213,213,383,383][t]',
        'windows[t]+[213,213,383,383][t]+[2370,2370,2212,2212][t]')
replace('tests/cvhflag1_runtime.test.mjs', 'total-(tier===3?383:213),',
        'total-(tier===3?383:213)-(tier===3?2212:2370),')
replace('tests/nqwin2_budget.test.mjs', 's.triangles-base-[213,213,383,383][s.tier]<=',
        's.triangles-base-[213,213,383,383][s.tier]-[2370,2370,2212,2212][s.tier]<=')

pins = Path('tests/nqfence1_preserved_features.json')
data = json.loads(pins.read_text())
previous = data['tiers']
data['tiers'] = {str(t): r['preserved'] for t, r in enumerate(rows)}
data['nqrooms2Provenance'] = {'base': 'c56fea63b2c73df179fdf26025cb42eb161b53e4', 'previous': previous,
                            'delta': delta, 'cause': 'NQROOMS2 furnished opening layers, phone frame colours and inward narrow leaves. Exact-hunk beforeNQROOMS2 restores every pinned-base source byte; boundary, roof and stair-camera source unchanged. Ordered attributes quantised at 1e-5 through tools/qa/integ2/census.mjs.', 'windowsVerified': False}
pins.write_text(json.dumps(data, indent=2) + '\n')
for t, old in [(1, '1a53de71954ab3872790d891d70b0ba14ab10d8ca545b7ce966488878f173547'),
               (3, 'fb9adf527f234404943b9889ebf1b58f131b278fc83623035dcfcc149384c839')]:
    replace('tests/nq/flaggame.test.mjs', old, rows[t]['rest'])
p = Path('tools/qa/i1_offgraph.mjs')
s = p.read_text()
s = re.sub(r"('js/lm/registry.js':')[a-f0-9]{64}", lambda m: m[1] + hashlib.sha256(Path('js/lm/registry.js').read_bytes()).hexdigest(), s)
p.write_text(s)
Path('E/nqrooms2-count-changes.json').write_text(json.dumps(receipt, indent=2) + '\n')
Path('tools/qa/nqrooms2/census.json').write_text(json.dumps({'base': base, 'final': counts, 'delta': delta,
    'caps': {'1': caps[0], '3': caps[1]}, 'landmarks': {'1': 137943 + delta[1], '3': 323176 + delta[3]},
    'hashes': [{k: r[k] for k in ['tier', 'geometryHash', 'preserved', 'rest', 'collisionHash']} for r in rows],
    'method': 'tools/qa/integ2/census.mjs; ordered attributes; 1e-5 quantisation', 'windowsVerified': False}, indent=2) + '\n')
print(json.dumps({'base': base, 'delta': delta, 'final': counts, 'caps': caps}))
