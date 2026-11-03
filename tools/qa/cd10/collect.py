"""Compact, raw-derived motion, queue and probe analyses."""
from common import *
from traffic_cd9_analyze import read
from analyze import summary,compare
import json,argparse
p=argparse.ArgumentParser();p.add_argument('--motion-label',default='p05');p.add_argument('--queue-label',action='append',default=[]);args=p.parse_args()
motion=[]
for seed in [1,2,3]:
 a=read(OUT/f'motion/base-t3-s{seed}.json.gz');b=read(OUT/f'motion/{args.motion_label}-t3-s{seed}.json.gz')
 motion.append({'seed':seed,'hashSamples':len(a['hashes']),'allHashesEqual':a['hashes']==b['hashes'],
   'before':a['drawn'],'after':b['drawn'],'physicalBefore':a['simulation'],'physicalAfter':b['simulation'],'framesAfter':b['frames'],'lag':b['lag'],
   'inputs':{str(p):digest(p) for p in [OUT/f'motion/base-t3-s{seed}.json.gz',OUT/f'motion/{args.motion_label}-t3-s{seed}.json.gz']}})
save(OUT/'analysis/motion.json.gz',motion)
queues=[]
for label in ['base-queues','p01-p04','p04-solo',*args.queue_label]:
 root=OUT/label
 for p in root.glob('matrix-*/*.walk.json.gz'):
  run=p.with_name(p.name.replace('.walk.json.gz','.run.json'))
  if run.exists() and read(run).get('exit')==0:
   dest=root/'walk-queues'/(p.parent.name+'-'+p.name);dest.parent.mkdir(exist_ok=True);p.rename(dest)
for candidate in ['p01-p04','p04-solo',*args.queue_label]:
 paths=[];queues=[]
 for label in ['base-queues',candidate]:
  candidates=list((OUT/label/'walk-queues').glob('matrix-15-t1-s1*.json.gz'))
  if len(candidates)==1:paths.append(candidates[0])
 if len(paths)!=2:continue
 a,b=map(read,paths)
 for area,(x,y) in enumerate(zip(a,b)):
  refs=sorted(set(x['crossings'])|set(y['crossings']),key=int)
  queues.append({'area':area,'beforeWaiterSeconds':x['totalWaiterSeconds'],'afterWaiterSeconds':y['totalWaiterSeconds'],
    'crossings':[{'ref':ref,'before':x['crossings'].get(ref),'after':y['crossings'].get(ref)} for ref in refs]})
 name='walk-queues' if candidate=='p01-p04' else 'walk-queues-'+candidate
 save(OUT/f'analysis/{name}.json.gz',{'label':candidate,'inputs':{str(p):digest(p) for p in paths},'areas':queues})
print(json.dumps({'motion':[{'seed':r['seed'],'hashes':r['allHashesEqual'],'negative':r['after']['bike']['negative'],'material':r['after']['bike']['material']} for r in motion],
 'queues':[{k:v for k,v in r.items() if k!='crossings'} for r in queues]}))
