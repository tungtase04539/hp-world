"""Compare the same physical simulation with and without the drawn-pose filter."""
from shared import *
import argparse
p=argparse.ArgumentParser();p.add_argument('before');p.add_argument('after');a=p.parse_args()
rows=[]
for seed in [1,2,3]:
    paths=[OUT/f'motion/{label}-t3-s{seed}.json.gz' for label in [a.before,a.after]]
    x,y=map(read,paths)
    rows.append({'seed':seed,'beforeLabel':a.before,'afterLabel':a.after,'hashSamples':len(x['hashes']),
        'allHashesEqual':x['hashes']==y['hashes'],'before':x['drawn'],'after':y['drawn'],
        'physicalBefore':x['simulation'],'physicalAfter':y['simulation'],'framesAfter':y['frames'],'lag':y['lag'],
        'inputs':{str(p):digest(p) for p in paths}})
save(OUT/'analysis/cd11-motion.json.gz',rows)
print([{'seed':r['seed'],'hashes':r['allHashesEqual'],'drawnBackwards':r['after']['bike']['negative'],'frameBackwards':r['framesAfter']['bike']['negative']} for r in rows])
