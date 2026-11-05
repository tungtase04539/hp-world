"""Read-only sidecars on independent sealed copies; bounded wall time, four slots."""
import argparse, concurrent.futures, gzip, json, os, shutil, signal, subprocess, sys, time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import ROOT,OUT,SOURCES,save
from traffic_cd9_run import jobs,launch,snapshot,observed,simulation_slot,_launch
p=argparse.ArgumentParser();p.add_argument('--label',default='base-repro');p.add_argument('--tag',default='v2');p.add_argument('--workers',type=int,default=3);p.add_argument('--guards',action='store_true');p.add_argument('--harness-only',action='store_true');p.add_argument('--headline-only',action='store_true');p.add_argument('--timeout-min',type=float,default=30);a=p.parse_args()
label=a.label+'-attribution-'+a.tag;destination=a.label+'-'+a.tag;source=SOURCES/label
if not source.exists():
 shutil.copytree(SOURCES/a.label,source)
 # This independent copy has the exact runtime hashes; the sealed observed wrapper
 # alone imports the read-only sidecar, just like CD9's own diagnostic wrapper.
obs=observed(source);traffic=obs/'js/traffic.js';code=traffic.read_text()
if 'observePedestrians' not in code:
 code=code.replace('return observe(baseCreateTraffic(...args));','return observePedestrians(observe(baseCreateTraffic(...args)));')
 code=code.replace('junctionControl.ownersTowards(c,arm)', 'junctionControl.ownersTowards(c,arm,a)').replace('junctionControl.ownersTowards(c,c.a)', 'junctionControl.ownersTowards(c,c.a,a)')
 code+='\nimport {observePedestrians} from '+json.dumps((ROOT/'tools/qa/cd12d/attribution.mjs').as_uri())+';\n';traffic.write_text(code)
queue=[] if a.harness_only else jobs(label,source,'headline',['15,3,3','15,1,1','15,3,2','15,1,2'])
for j in queue:
 j['env']['CD12D_ATTR']=str(OUT/'e2b'/destination/(Path(j['prefix']).name+'-attribution.json.gz'))
 j['env']['CD12D_WAITS']=str(OUT/'e2b'/destination/(Path(j['prefix']).name+'-waits.json.gz'))
for tier,index in ([] if a.headline_only else ([(3,25),(1,25),(1,10),(3,10),(1,22)] if a.guards else [(3,25),(1,10)])):
 queue.insert(0,dict(prefix=str(OUT/'e2b'/destination/f't{tier}-b{index}-stalls'),command=['node','--max-old-space-size=512','--import','./tests/net/register.mjs','tools/qa/cd12d/stalls.mjs',str(SOURCES/a.label),str(OUT/'e2b'/destination/f't{tier}-b{index}-stalls.json.gz'),str(index)],env={'HP_TIER':str(tier)}))
save(OUT/'e2b'/destination/'diagnosis-queue.json',queue)
deadline=time.time()+a.timeout_min*60
def bounded(job):
 with simulation_slot() as slot:
  remaining=deadline-time.time()
  if remaining<=0:return {'prefix':job['prefix'],'exit':124,'reason':'deadline before slot became available'}
  return _launch({**job,'slot':slot,'command':['timeout','--signal=TERM','--kill-after=10s',str(max(1,int(remaining)))+'s',*job['command']]})

with concurrent.futures.ThreadPoolExecutor(max_workers=a.workers) as pool:results=list(pool.map(bounded,queue))
save(OUT/'e2b'/destination/'diagnosis-complete.json',{'jobs':len(queue),'failures':[r for r in results if r and r['exit']]})
