"""Inject read-only wait/locality hooks into a copy; run unchanged frozen jobs."""
from common import *
from traffic_cd9_run import snapshot,jobs,launch,verify_snapshot
from concurrent.futures import ThreadPoolExecutor
import argparse,shutil,json

def instrument(label,source):
    source=Path(source);verify_snapshot(source)
    target=SOURCES/(label+'-walk')
    if (target/'manifest.json').exists():
        verify_snapshot(target);return target
    shutil.copytree(source/'js',target/'js')
    path=target/'js/traffic.js';code=path.read_text()
    substitutions={
      'export function createTraffic(':'function cd12aCreateTraffic(',
      "if (a.type==='walk' && stepCrossing(a,dt)) return;":"if (a.type==='walk' && traceCrossing(a,dt,stepCrossing,junctionControl,trafficNow())) return;",
      'if(replanDue&&a.s<e.L-(a.rb||6)-1) {':'if(replanDue&&a.s<e.L-(a.rb||6)-1) {walkReplan(a,trafficNow());',
    }
    for mouth,need,arm in [('true','2*margin/a.walkV+1','arm'),('false','duration+1','c.a')]:
        candidates=[f'if(!clear)return courtWait(a,c,{mouth});',f'if(!clear)return courtWait(a,c,{mouth},{need});']
        matches=[old for old in candidates if old in code];assert len(matches)==1
        old=matches[0];call=old[len('if(!clear)'):]
        substitutions[old]=f'if(!clear){{walkAttempt(a,c,{mouth},{need},phase,{arm},junctionControl,trafficNow());{call}}}'
    for old,new in substitutions.items():
        assert code.count(old)==1,old
        code=code.replace(old,new)
    code+='\nimport {observeWalk,walkAttempt,walkReplan,traceCrossing} from '+json.dumps((ROOT/'tools/qa/cd10/cd12a_walk_wait.mjs').as_uri())+';\nexport function createTraffic(...args){return observeWalk(cd12aCreateTraffic(...args));}\n'
    path.write_text(code)
    manifest={'label':label,'parent':str(source),'parentManifest':digest(source/'manifest.json'),
      'sidecar':digest(ROOT/'tools/qa/cd10/cd12a_walk_wait.mjs'),
      'files':{str(p.relative_to(target)):digest(p) for p in (target/'js').rglob('*.js')}}
    save(target/'manifest.json',manifest);save(OUT/label/'instrumented-manifest.json',manifest)
    return target

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('label');p.add_argument('--source',required=True)
    p.add_argument('--kind',choices=['headline','harness','diag'],required=True);p.add_argument('--cells');p.add_argument('--workers',type=int,default=4);p.add_argument('--hashes',action='store_true')
    a=p.parse_args();assert 1<=a.workers<=4
    source=instrument(a.label,a.source)
    queue=jobs(a.label,source,'headline' if a.kind=='diag' else a.kind,a.cells.split(';') if a.cells else None)
    for job in queue:
        prefix=Path(job['prefix'])
        job['env']['CD12A_WALK_OUT']=str(prefix)+'.walk.json.gz'
        job['env']['CD12A_HASHES']='1' if a.hashes else '0'
        if a.kind=='diag':
            at=job['command'].index('--centers')+1;job['command'][at]='-211,116'
    save(OUT/a.label/(a.kind+'-queue.json'),queue)
    with ThreadPoolExecutor(max_workers=a.workers) as pool:results=list(pool.map(launch,queue))
    failures=[r for r in results if r and r['exit']!=0]
    save(OUT/a.label/(a.kind+'-complete.json'),{'jobs':len(queue),'failures':failures})
    raise SystemExit(bool(failures))
