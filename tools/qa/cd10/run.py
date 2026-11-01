"""Immutable CD10 replay; the original seeds, plan, observer and five slots."""
from common import *
from traffic_cd9_run import snapshot,jobs,launch
from concurrent.futures import ThreadPoolExecutor
import argparse,gzip,subprocess,fcntl
p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('--revision');p.add_argument('--source');p.add_argument('--kind',choices=['full','headline','harness'],default='full');p.add_argument('--cells');p.add_argument('--seed',type=int);p.add_argument('--walk-queues',action='store_true');p.add_argument('--workers',type=int,default=5)
a=p.parse_args();assert 1<=a.workers<=5
SOURCES.mkdir(parents=True,exist_ok=True)
with (SOURCES/(a.label+'.snapshot.lock')).open('a+') as snapshot_lock:
    fcntl.flock(snapshot_lock,fcntl.LOCK_EX)
    already_sealed=(SOURCES/a.label/'manifest.json').exists()
    source=Path(a.source) if a.source else snapshot(a.label,a.revision)
    if not a.source and not already_sealed:
        with gzip.open(OUT/a.label/'source.patch.gz','wb') as f:
            baseline=SOURCES/'base-repro'
            if baseline.exists():
                diff=subprocess.run(['git','diff','--no-index','--',str(baseline/'js'),str(source/'js')],capture_output=True)
                assert diff.returncode in (0,1),diff.stderr
                f.write(diff.stdout.replace((str(baseline)+'/').encode(),b'').replace((str(source)+'/').encode(),b''))
            else:f.write(subprocess.check_output(['git','diff',BASE,a.revision or 'HEAD','--','js'],cwd=ROOT))
queue=jobs(a.label,source,a.kind,a.cells.split(';') if a.cells else None,a.seed)
if a.walk_queues:
    for job in queue:
        if 'ROOT' not in job['env']:continue
        p=Path(job['env']['ROOT'])/'js/traffic.js';code=p.read_text()
        if 'observeWalk(' not in code:
            code=code.replace('return observe(baseCreateTraffic(...args));','return observeWalk(observe(baseCreateTraffic(...args)));')
            code+="\nimport {observeWalk} from '"+(ROOT/'tools/qa/cd10/walk_queue.mjs').as_uri()+"';\n"
            p.write_text(code)
        job['env']['CD10_WALK_DIAG']=str(OUT/a.label/'walk-queues'/(Path(job['prefix']).parent.name+'-'+Path(job['prefix']).name+'.json.gz'))
save(OUT/a.label/f'{a.kind}-queue.json',queue)
with ThreadPoolExecutor(max_workers=a.workers) as pool:r=list(pool.map(launch,queue))
save(OUT/a.label/f'{a.kind}-complete.json',{'jobs':len(queue),'failures':[x for x in r if x and x['exit']!=0]})
