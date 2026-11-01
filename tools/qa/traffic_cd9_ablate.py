"""Replay each reviewed repair alone, only after the combined 66-job batch.

The selected short headline job already regresses in the combined batch.
All runtime patches come verbatim from the corresponding individual commit.
"""
from concurrent.futures import ThreadPoolExecutor
import json, shutil, subprocess, time
from traffic_cd9_run import ROOT, OUT, SOURCES, snapshot, jobs, launch, save, digest
from traffic_cd9_analyze import summary, compare, read

PIECES = [('owner', 'b32e001'), ('walk', 'cc65de3'),
          ('signals', '0199d9f'), ('exit', '041f69e'),
          ('replan', '93716a5'), ('motion', 'cdadb78')]

def isolate(name, commit):
    label = 'only-' + name
    target = SOURCES / label
    if (target / 'manifest.json').exists():
        return target
    base = snapshot('cd8-base', 'ab6b2ac')
    shutil.copytree(base / 'js', target / 'js')
    patch = subprocess.check_output(['git', 'diff', commit + '^', commit, '--', 'js'], cwd=ROOT)
    subprocess.run(['git', 'apply', '--no-index', '-'], input=patch, cwd=target, check=True)
    manifest = dict(label=label, base='ab6b2ac', repair=commit,
                    files={str(p.relative_to(target)): digest(p) for p in (target / 'js').rglob('*.js')})
    save(target / 'manifest.json', manifest)
    save(OUT / label / 'source-manifest.json', manifest)
    return target

if __name__ == '__main__':
    sources = [(name, isolate(name, commit)) for name, commit in PIECES]
    marker = OUT / 'priority0/full-complete.json'
    while not marker.exists():
        time.sleep(30)
    assert not read(marker)['failures'], 'Finish the combined batch before ablation'
    combined = summary('priority0')
    baseline = read(OUT / 'cd8/summary.json.gz')
    ab = compare(baseline, combined)
    assert ab['gateWorse'], 'No regression requiring ablation'
    queue = []
    for name, source in sources:
        queue += jobs('only-' + name, source, 'headline', ['15,1,1'])
    save(OUT / 'ablation-queue.json', queue)
    with ThreadPoolExecutor(max_workers=5) as pool:
        completed = list(pool.map(launch, queue))
    result = {}
    for name, source in sources:
        ab = compare(baseline, summary('only-' + name))
        result[name] = {k: ab[k] for k in ['counts', 'gateWorse']}
    save(OUT / 'ablation-short.json.gz', result)
    print(json.dumps({name: len(ab['gateWorse']) for name, ab in result.items()}), flush=True)
