"""Seal a copy with read-only reversal/wait wrappers, then use CD9 jobs/launch."""
import argparse, concurrent.futures, json, shutil
from pathlib import Path
from shared import ROOT, OUT, SOURCES, save, digest, snapshot, verify_snapshot, jobs, launch, HEADLINE, HARNESS

p = argparse.ArgumentParser(description=__doc__)
p.add_argument('source')
p.add_argument('--cells-headline', default=HEADLINE)
p.add_argument('--cells-harness', default=HARNESS)
p.add_argument('--workers', type=int, default=3)
a = p.parse_args()
assert 1 <= a.workers <= 4
base = snapshot(a.source)
verify_snapshot(base)
label = a.source + '-diag'
source = SOURCES / label
sidecar = ROOT / 'tools/qa/e1b/reversal.mjs'
waits = ROOT / 'tools/qa/cd12d/queue_wait.mjs'
sidecars = {str(p): digest(p) for p in [sidecar, waits]}
if not (source / 'manifest.json').exists():
    shutil.copytree(base / 'js', source / 'js')
    path = source / 'js/traffic.js'
    code = path.read_text()
    anchor = 'export function createTraffic('
    assert code.count(anchor) == 1
    code = code.replace(anchor, 'function e1bCreateTraffic(')
    code += '\nimport {observeReversals} from ' + json.dumps(sidecar.as_uri()) + ';\n'
    code += 'export function createTraffic(...args){return observeReversals(e1bCreateTraffic(...args));}\n'
    path.write_text(code)
    manifest = {'label': label, 'base': a.source, 'sidecars': sidecars,
                'baseFiles': json.loads((base / 'manifest.json').read_text())['files'],
                'files': {str(p.relative_to(source)): digest(p) for p in (source / 'js').rglob('*.js')}}
    save(source / 'manifest.json', manifest)
    save(OUT / label / 'source-manifest.json', manifest)
assert json.loads((source / 'manifest.json').read_text())['sidecars'] == sidecars, 'Sidecar changed after sealing'
verify_snapshot(source)
queue = []
for kind, cells in [('headline', a.cells_headline), ('harness', a.cells_harness)]:
    if cells:
        queue += jobs(label, source, kind, cells.split(';'))
for job in queue:
    prefix = Path(job['prefix'])
    directory = OUT / 'e1b/diag' / a.source / prefix.parent.name
    directory.mkdir(parents=True, exist_ok=True)
    job['env']['E1B_DIAG'] = str(directory / (prefix.name + '-reversals.json.gz'))
    job['env']['CD12D_WAITS'] = str(directory / (prefix.name + '-waits.json.gz'))
save(OUT / label / 'diag-queue.json', queue)
with concurrent.futures.ThreadPoolExecutor(max_workers=a.workers) as pool:
    results = list(pool.map(launch, queue))
failures = [r for r in results if r and r['exit'] != 0]
save(OUT / label / 'diag-complete.json', {'jobs': len(queue), 'failures': failures, 'sidecars': sidecars})
raise SystemExit(bool(failures))
