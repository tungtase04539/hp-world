"""Two locksteps at most; each reserves two shared CD9 slots (four total)."""
import sys,os,json,gzip,subprocess,time
from pathlib import Path
from contextlib import ExitStack
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import ROOT,OUT,save
from traffic_cd9_run import simulation_slot
plan=json.load(gzip.open(OUT/'plan.json.gz','rt'))['plan']
rows=[dict(name=f'centre-t{tier}-s{seed}',center=[-5,72],tier=tier,seed=seed) for tier in [1,3] for seed in [1,2,3]]
for name,center in [('target',[-211,116]),('west',[-541,-470])]+[(f'b{i}',plan[i]['center']) for i in [13,25,8]]:
 for tier in [1,3]:rows.append(dict(name=f'{name}-t{tier}',center=center,tier=tier,seed=None))
rows.sort(key=lambda r: (r['name'] not in ['target-t3','centre-t3-s1'],r['name']))
save(OUT/'lockstep/plan.json',rows)
def run(r):
 out=OUT/'lockstep'/(r['name']+'.json.gz')
 if out.exists():
  d=json.load(gzip.open(out,'rt'))
  assert d['first'] is None and d['frames']==18000 and d['newOverlaps']==0 and d['final']['visibleMaxAtTarget']<=61 and d['infeasibleLongWaits']==0 and d['otherLongWaitsIdentical'],r['name']
  return
 with ExitStack() as stack:
  stack.enter_context(simulation_slot());stack.enter_context(simulation_slot())
  cmd=['node','--max-old-space-size=1024','--import','./tests/net/register.mjs','tools/qa/cd12e/lockstep.mjs','/work/base-wt',str(ROOT),'900',str(out)]+([] if r['seed'] is None else [str(r['seed'])])
  start=time.time()
  with (out.with_suffix('.log')).open('w') as f:p=subprocess.run(cmd,cwd=ROOT,env={**os.environ,'HP_TIER':str(r['tier']),'CEN':json.dumps(r['center'])},stdout=f,stderr=subprocess.STDOUT)
  save(out.with_suffix('.run.json'),{'command':cmd,'seconds':time.time()-start,'exit':p.returncode})
  print(r['name'],p.returncode,round(time.time()-start,1),flush=True)
  assert p.returncode==0,r['name']
for r in rows[:2]:run(r)
with ThreadPoolExecutor(max_workers=2) as pool:list(pool.map(run,rows[2:]))
save(OUT/'lockstep/complete.json',{'runs':len(rows),'complete':True})
