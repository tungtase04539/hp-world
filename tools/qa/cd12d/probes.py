"""Bounded P probes: frozen harness, headline and a separate walk sidecar."""
import argparse,concurrent.futures,json,os,subprocess,sys,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import ROOT,OUT,SOURCES,save
from traffic_cd9_run import snapshot,jobs,launch
p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('--timeout-min',type=float,default=25);p.add_argument('--workers',type=int,default=4);a=p.parse_args();assert 1<=a.workers<=4
source=snapshot(a.label)
queue=jobs(a.label,source,'headline',['15,3,3','15,1,1','15,3,2','15,1,2'])+jobs(a.label,source,'harness',['3,25','1,25','1,10','3,10','1,22'])
wsource=snapshot(a.label+'-walk');walk=jobs(a.label+'-walk',wsource,'headline',['15,3,3','15,1,1','15,3,2','15,1,2'])
for j in walk:
 f=Path(j['env']['ROOT'])/'js/traffic.js';s=f.read_text()
 if 'observeWalk(' not in s:
  s=s.replace('return observe(baseCreateTraffic(...args));','return observeWalk(observe(baseCreateTraffic(...args)));')+'\nimport {observeWalk} from '+json.dumps((ROOT/'tools/qa/cd10/walk_queue.mjs').as_uri())+';\n';f.write_text(s)
 j['env']['CD10_WALK_DIAG']=str(OUT/(a.label+'-walk')/'walk-queues'/(Path(j['prefix']).parent.name+'-'+Path(j['prefix']).name+'.json.gz'))
queue+=walk;save(OUT/a.label/'probe-queue.json',queue);deadline=time.time()+a.timeout_min*60
def bounded(j):return launch({**j,'command':['timeout','--signal=TERM','--kill-after=10s',str(max(1,int(deadline-time.time())))+'s',*j['command']]})
with concurrent.futures.ThreadPoolExecutor(max_workers=a.workers) as pool:r=list(pool.map(bounded,queue))
save(OUT/a.label/'probe-complete.json',{'jobs':len(queue),'failures':[v for v in r if v and v['exit']]})
subprocess.run(['python3','tools/qa/cd10/analyze.py','compare','cd9',a.label],cwd=ROOT,check=True)
