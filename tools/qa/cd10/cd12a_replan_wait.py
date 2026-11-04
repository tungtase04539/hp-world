"""M-3 replay using immutable product bytes and a separate read-only hook."""
from common import *
from traffic_cd9_run import jobs,launch,verify_snapshot
from concurrent.futures import ThreadPoolExecutor
import argparse,shutil,json

p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('--source',required=True)
p.add_argument('--kind',choices=['headline','harness'],default='headline');p.add_argument('--cells',required=True)
p.add_argument('--workers',type=int,default=4);a=p.parse_args();assert 1<=a.workers<=4
source=Path(a.source);verify_snapshot(source);target=SOURCES/(a.label+'-m3')
if not (target/'manifest.json').exists():
    shutil.copytree(source/'js',target/'js');path=target/'js/traffic.js';code=path.read_text()
    old='if(replanDue&&a.s<e.L-(a.rb||6)-1) {';assert code.count(old)==1
    code=code.replace(old,old+'noteReplan(a,junctionControl,trafficNow());')
    code=code.replace('export function createTraffic(','function cd12aCreateTraffic(')
    code+='\nimport {noteReplan,observeReplan} from '+json.dumps((ROOT/'tools/qa/cd10/cd12a_replan_wait.mjs').as_uri())+';\nexport function createTraffic(...args){return observeReplan(cd12aCreateTraffic(...args));}\n'
    path.write_text(code)
    manifest={'parent':str(source),'parentManifest':digest(source/'manifest.json'),
      'sidecar':digest(ROOT/'tools/qa/cd10/cd12a_replan_wait.mjs'),
      'files':{str(p.relative_to(target)):digest(p) for p in (target/'js').rglob('*.js')}}
    save(target/'manifest.json',manifest);save(OUT/a.label/'instrumented-manifest.json',manifest)
queue=jobs(a.label,target,a.kind,a.cells.split(';'))
for job in queue:job['env']['CD12A_M3_OUT']=job['prefix']+'.m3.json.gz'
save(OUT/a.label/(a.kind+'-queue.json'),queue)
with ThreadPoolExecutor(max_workers=a.workers) as pool:results=list(pool.map(launch,queue))
failures=[r for r in results if r and r['exit']!=0]
save(OUT/a.label/(a.kind+'-complete.json'),{'jobs':len(queue),'failures':failures})
raise SystemExit(bool(failures))
