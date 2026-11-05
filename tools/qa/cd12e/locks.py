"""Serial two-slot locality proof; initial pair is a mandatory stop-on-failure gate."""
import argparse,contextlib,gzip,json,os,subprocess,sys,threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import ROOT,OUT,save
from traffic_cd9_run import simulation_slot
p=argparse.ArgumentParser();p.add_argument('--stage',choices=['first','rest'],required=True);p.add_argument('--workers',type=int,choices=[1,2],default=1);a=p.parse_args()
plan=json.load(gzip.open(OUT/'plan.json.gz','rt'))['plan']
jobs=[('target',[-211,116],3,None),('centre',[-5,72],3,1)]
rest=[('centre',[-5,72],tier,seed) for tier in [1,3] for seed in [1,2,3] if (tier,seed)!=(3,1)]
rest += [(name,center,tier,None) for name,center in [('target',[-211,116]),('southwest',[-541,-470])]+[(f'b{i}',plan[i]['center']) for i in [13,25,8]] for tier in [1,3] if (name,tier)!=('target',3)]
def output(j):return OUT/'lockstep'/f'{j[0]}-t{j[2]}-s{j[3] if j[3] is not None else "default"}.json.gz'
if a.stage=='rest':
 for j in jobs:assert json.load(gzip.open(output(j),'rt'))['first'] is None
 jobs=rest
failed=threading.Event()
def run(j):
 if failed.is_set():return False
 out=output(j);out.parent.mkdir(parents=True,exist_ok=True)
 env={**os.environ,'HP_TIER':str(j[2]),'CEN':json.dumps(j[1]),'NODE_OPTIONS':'--max-old-space-size=1024'}
 if j[3] is not None:env['E1C_SEED']=str(j[3])
 cmd=['node','--max-old-space-size=1024','--import','./tests/net/register.mjs','tools/qa/cd12e/lockstep.mjs','/work/base-wt',str(ROOT),'900',str(out)]
 with contextlib.ExitStack() as stack:
  stack.enter_context(simulation_slot());stack.enter_context(simulation_slot())
  with out.with_suffix('.log').open('w') as log:r=subprocess.run(cmd,cwd=ROOT,env=env,stdout=log,stderr=subprocess.STDOUT)
 row=json.load(gzip.open(out,'rt')) if out.exists() else None
 print(j,'exit',r.returncode,'first',row and row['first'],flush=True)
 if r.returncode:failed.set();return False
 return True
assert a.stage!='first' or a.workers==1
with ThreadPoolExecutor(max_workers=a.workers) as pool:results=list(pool.map(run,jobs))
if not all(results):raise SystemExit(1)
save(OUT/'lockstep'/f'{a.stage}-complete.json',{'jobs':len(jobs),'pass':True})
