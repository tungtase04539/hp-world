"""Five alternating cold pairs per profile, with retained GC heap observations."""
from common import *
import argparse,subprocess,time,gzip,json,re,statistics,fcntl
p=argparse.ArgumentParser();p.add_argument('--before',required=True);p.add_argument('--after',required=True)
p.add_argument('--label',default='boot');p.add_argument('--declare',action='store_true');a=p.parse_args()
dest=OUT/a.label;dest.mkdir(exist_ok=True)
plan={'before':a.before,'after':a.after,'pairs':5,'profiles':['TIER1','LITE'],
      'order':'AB,BA alternating, fresh node for each sample; all pairs retained',
      'heap':'Maximum V8 heap at trace-gc-nvp collection boundaries and import/roads/traffic stage boundaries',
      'scope':'module import, buildRoadNet and createTraffic; no updates, node CPU functional proxy, no browser claim',
      'profileNote':'Production TIER1 implies LITE=true. Both requested five-pair cohorts use that same effective profile, recorded in every sample.'}
protocol=dest/'protocol.json'
if protocol.exists():assert json.loads(protocol.read_text())==plan
else:save(protocol,plan)
if a.declare:print(plan);raise SystemExit()
locks=[]
for i in range(5):
    f=Path('/work/cd9-sim-slots',str(i)).open('a+');fcntl.flock(f,fcntl.LOCK_EX);locks.append(f)
results=[]
for profile in plan['profiles']:
    for pair in range(5):
        for version in (['before','after'] if pair%2==0 else ['after','before']):
            prefix=dest/f'{profile}-p{pair}-{version}';out=str(prefix)+'.json'
            cmd=['node','--max-old-space-size=512','--trace-gc-nvp','--import','./tests/net/register.mjs',
                 'tools/qa/cd10/boot.mjs',getattr(a,version),out,profile]
            begin=time.time();heap=[];measuring=True
            with gzip.open(str(prefix)+'.log.gz','wt') as log:
                proc=subprocess.Popen(cmd,cwd=ROOT,env={**os.environ,'HP_TIER':'1','HP_LITE':'1' if profile=='LITE' else '0'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
                for line in proc.stdout:
                    log.write(line)
                    if 'CD10_BOOT_READY_FOR_HASH' in line:measuring=False
                    if measuring:heap.extend(int(x) for x in re.findall(r'total_size_(?:before|after)=(\d+)',line))
                code=proc.wait()
            assert code==0,(prefix,code)
            row=json.loads(Path(out).read_text());row.update(pair=pair,version=version,processWallMs=(time.time()-begin)*1000,
                 observedPeakHeap=max([row['peakStageHeap'],*heap]))
            save(out,row);results.append(row)
rows=[]
for profile in plan['profiles']:
    sides=[[r for r in results if r['profile']==profile and r['version']==v] for v in ['before','after']]
    avg=lambda side,key:statistics.mean(r[key] for r in side)
    equal=all(x['hashes']==y['hashes'] for x,y in zip(*sides))
    rows.append([profile,*[avg(s,'wallMs') for s in sides],*[avg(s,'observedPeakHeap')/1048576 for s in sides],5,equal])
save(OUT/'analysis/boot.json.gz',{'rows':rows,'runs':results,'protocol':plan});print(rows)
