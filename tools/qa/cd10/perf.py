"""Quiet, adjacent alternating CD10 CPU cohorts; every declared pair is retained."""
from common import *
from traffic_cd9_analyze import read
from traffic_cd9_perf import summarize
import argparse,subprocess,time,fcntl,gzip,statistics
p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('--before',required=True);p.add_argument('--after',required=True);p.add_argument('--tiers',default='1,2');p.add_argument('--pairs',default='4,8');p.add_argument('--frames',type=int,default=48000);p.add_argument('--declare',action='store_true');a=p.parse_args()
tiers=list(map(int,a.tiers.split(',')));counts=list(map(int,a.pairs.split(',')));assert len(tiers)==len(counts)
dest=OUT/a.label/'perf';dest.mkdir(parents=True,exist_ok=True)
plan={'before':a.before,'after':a.after,'tiers':tiers,'pairs':dict(zip(map(str,tiers),counts)),'frames':a.frames,'warmupFrames':600,'centers':[[-5,72],[150,-455],[260,450]],'seed':1,'order':'AB,BA alternating; adjacent fresh processes; no exclusions','measurement':'update() CPU user+system and wall; hashes outside timing; all five shared slots held'}
planfile=dest/'protocol.json'
if planfile.exists():assert read(planfile)==plan
else:save(planfile,plan)
if a.declare:print(plan);raise SystemExit()
processes=subprocess.check_output(['ps','-eo','args'],text=True).splitlines()
active=[x for x in processes if x.startswith('node ') and any(s in x for s in ['traffic_jam_metrics','harness.mjs','motion','--test','perf.mjs','boot.mjs'])]
assert not active,active
locks=[]
for i in range(5):
 f=Path('/work/cd9-sim-slots',str(i)).open('a+');fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB);locks.append(f)
save(dest/'quiet-start.json',{'time':time.time(),'activeSimulations':active,'locks':5})
pairs=[]
for tier,count in zip(tiers,counts):
 for pair in range(count):
  order=['before','after'] if pair%2==0 else ['after','before'];data={}
  for version in order:
   source=getattr(a,version);prefix=dest/f't{tier}-p{pair}-{version}'
   if not Path(str(prefix)+'.run.json').exists():
    start=time.time();cmd=['node','--max-old-space-size=512','--import','./tests/net/register.mjs','--import','./tools/qa/traffic_cd8_seed_register.mjs','tools/qa/traffic_cd9_perf.mjs',source,str(prefix)+'.json.gz',str(a.frames)]
    with open(str(prefix)+'.log','w') as log:code=subprocess.call(cmd,cwd=ROOT,env={**os.environ,'HP_TIER':str(tier),'CD8_HARNESS_SEED':'1'},stdout=log,stderr=subprocess.STDOUT)
    save(str(prefix)+'.run.json',{'command':cmd,'start':start,'end':time.time(),'exit':code});assert code==0
   assert read(str(prefix)+'.run.json')['exit']==0
   data[version]=read(str(prefix)+'.json.gz')
  pairs.append({'tier':tier,'pair':pair,'order':order,'areas':[{'center':x['center'],'beforeCPU':x['cpuMs'],'afterCPU':y['cpuMs'],'ratio':y['cpuMs']['mean']/x['cpuMs']['mean'],'stateEqual':x['stateHash']==y['stateHash'],'beforeHash':x['stateHash'],'afterHash':y['stateHash']} for x,y in zip(data['before']['results'],data['after']['results'])]})
  save(dest/'pairs.json.gz',pairs);print(tier,pair,[round(x['ratio'],4) for x in pairs[-1]['areas']],flush=True)
summary=[]
for tier in tiers:
 subset=[r for r in pairs if r['tier']==tier];ratios=[sum(x['afterCPU']['mean'] for x in r['areas'])/sum(x['beforeCPU']['mean'] for x in r['areas']) for r in subset]
 areas=[]
 for i in range(3):
  rows=[r['areas'][i] for r in subset];rs=[r['ratio'] for r in rows]
  areas.append({'center':rows[0]['center'],'meanRatio':statistics.mean(rs),'medianRatio':statistics.median(rs),'ratios':rs,'beforeMeanMs':statistics.mean(r['beforeCPU']['mean'] for r in rows),'afterMeanMs':statistics.mean(r['afterCPU']['mean'] for r in rows),'allStateHashesEqual':all(r['stateEqual'] for r in rows)})
 summary.append({'tier':tier,'pairs':len(subset),'meanRatio':statistics.mean(ratios),'medianRatio':statistics.median(ratios),'ratios':ratios,'pass':statistics.mean(ratios)<=1.05,'areas':areas})
save(dest/'summary.json.gz',summary);save(dest/'complete.json',{'time':time.time(),'pairs':len(pairs)})
print(summary)
