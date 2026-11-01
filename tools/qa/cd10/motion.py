from common import *
from traffic_cd9_run import launch
from concurrent.futures import ThreadPoolExecutor
import argparse
p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('--source',required=True);a=p.parse_args()
queue=[]
for seed in [1,2,3]:
 prefix=OUT/'motion'/f'{a.label}-t3-s{seed}'
 queue.append({'prefix':str(prefix),'command':['node','--max-old-space-size=512','--import','./tests/net/register.mjs','--import','./tools/qa/traffic_cd8_seed_register.mjs','tools/qa/cd10/pose_motion.mjs',a.source,str(prefix)+'.json.gz','120'],'env':{'HP_TIER':'3','CD8_HARNESS_SEED':str(seed)}})
with ThreadPoolExecutor(max_workers=3) as pool:r=list(pool.map(launch,queue))
save(OUT/'motion'/f'{a.label}-complete.json',{'failures':[x for x in r if x and x['exit']!=0]})
