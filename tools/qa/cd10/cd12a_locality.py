from common import *
from traffic_cd9_run import launch,prepare
from concurrent.futures import ThreadPoolExecutor
import argparse,gzip,json
p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('--before',required=True);p.add_argument('--after',required=True);p.add_argument('--workers',type=int,default=4);a=p.parse_args()
plan=json.load(gzip.open(prepare(),'rt'))['plan'];queue=[]
for kind,tiers,cells,areas in [('headline',[1,3],[1,2,3],[0,1,2]),('harness',[1,3],[8,13,25],[0])]:
 for tier in tiers:
  for cell in cells:
   for area in areas:
    prefix=OUT/'locality'/a.label/f'{kind}-t{tier}-c{cell}-a{area}'
    cmd=['node','--max-old-space-size=512','--import','./tests/net/register.mjs'];env={'HP_TIER':str(tier)}
    if kind=='headline':cmd+=['--import','./tools/qa/traffic_cd8_seed_register.mjs'];env['CD8_HARNESS_SEED']=str(cell)
    else:env['CD12A_CENTER']=json.dumps(plan[cell]['center'])
    cmd+=['tools/qa/cd10/cd12a_locality.mjs',a.before,a.after,str(prefix)+'.json.gz',kind,str(tier),str(cell),str(area)]
    queue.append({'prefix':str(prefix),'command':cmd,'env':env})
save(OUT/'locality'/a.label/'queue.json',queue)
with ThreadPoolExecutor(max_workers=a.workers) as pool:r=list(pool.map(launch,queue))
save(OUT/'locality'/a.label/'complete.json',{'jobs':len(queue),'failures':[x for x in r if x and x['exit']!=0]})
