"""Audit the final allowed diff and stream reviewable kept patches to evidence."""
import gzip, hashlib, json, subprocess
from shared import ROOT, OUT, BASE, save

def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)

paths = git('diff', '--name-only', BASE).decode().splitlines()
allowed = lambda p: p in ['js/traffic.js', 'KNOWLEDGE.md', 'docs/E1b_REPORT.md'] or p.startswith('tools/qa/e1b/') or p.startswith('tests/net/traffic_e1b_') and p.endswith('.mjs')
assert all(map(allowed, paths)), paths
before = git('show', BASE + ':KNOWLEDGE.md')
after = (ROOT / 'KNOWLEDGE.md').read_bytes()
assert after.startswith(before)
appended = after[len(before):]
assert appended.count(b'## E1b (2026-11-05)') == 1
assert not any(line.startswith(b'## ') for line in appended.splitlines() if line != b'## E1b (2026-11-05)')
old = git('show', BASE + ':js/traffic.js').decode()
new = (ROOT / 'js/traffic.js').read_text()
start = '    if(replanDue&&a.s<e.L-(a.rb||6)-1) {'
end = '    const frozenSeconds=trafficNow();'
assert old.split(start)[0] == new.split(start)[0]
assert old.split(end)[1] == new.split(end)[1]
assert old.count('rnd()') == new.count('rnd()') == 33
for p in paths:
    assert not (ROOT / p).is_symlink()
    assert not any(part.lower() == 'node_modules' for part in p.split('/'))
forbidden = ['js/traffic_*.js','js/roadnet.js','js/mapdata.js','tools/qa/cd10','tools/qa/cd12d','tests/net/traffic_cd9_court.test.mjs']
assert subprocess.run(['git','diff','--quiet',BASE,'--',*forbidden],cwd=ROOT).returncode == 0
groups = [('qa', ['tools/qa/e1b']),('tests', [p for p in paths if p.startswith('tests/')]),
          ('runtime', ['js/traffic.js']),('knowledge', ['KNOWLEDGE.md']),('report', ['docs/E1b_REPORT.md'])]
pieces = OUT / 'pieces';pieces.mkdir(exist_ok=True)
patches = []
for name, files in groups:
    if not files: continue
    patch = git('diff', '--binary', BASE, '--', *files)
    if not patch: continue
    path = pieces / f'{len(patches)+1:02d}-e1b-{name}.patch.gz'
    with gzip.open(path, 'wb') as f: f.write(patch)
    patches.append({'file':str(path),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'patchBytes':len(patch)})
source_manifests = {}
for label in ['base-repro','e1b-v1','e1b-v2','e1b-final']:
    p = OUT / label / 'source-manifest.json'
    if p.exists():source_manifests[label] = json.loads(p.read_text())['files']
runtime_equal = old == new
audit = {'base':BASE,'head':git('rev-parse','HEAD').decode().strip(),'paths':paths,'runtimeEqualsBase':runtime_equal,
         'onlyReplanBlock':True,'rndCount':new.count('rnd()'),'knowledgeAppendOnly':True,'forbiddenDiffEmpty':True,
         'stat':git('diff','--stat',BASE).decode(),'patches':patches,
         'finalMatchesVariants':{label:source_manifests.get('e1b-final') == files for label,files in source_manifests.items() if label not in ['base-repro','e1b-final']}}
save(OUT/'e1b/final-audit.json',audit)
print(json.dumps({k:v for k,v in audit.items() if k not in ['patches','stat']},ensure_ascii=False))
print(audit['stat'])
