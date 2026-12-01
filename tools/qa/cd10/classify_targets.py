"""Read original episodes and first-cause chains before changing target routes."""
from common import *
import gzip,json,collections

result={}
for bubble in (7,9):
    cell=json.load(gzip.open(ATTACH/f'cd9/src-own/harness/t3-b{bubble}.json.gz'))['cells'][0]
    episodes=sorted(cell['episodes'],key=lambda x:x['max'],reverse=True)
    old=[]
    with gzip.open(ATTACH/'cd8/src-own/locks/episodes.jsonl.gz','rt') as stream:
        for line in stream:
            row=json.loads(line)
            if row['tier']==3 and row['bubble']==bubble:old.append(row)
    causes=collections.Counter()
    for row in episodes:
        for cause,seconds in row.get('causes',{}).items():causes[cause]+=seconds
    result[str(bubble)]={'center':cell['center'],'max':cell['maxStationaryAnywhere'],
       'episodesOver120':sum(x['max']>120 for x in episodes),'causeSeconds':dict(causes),
       'largest':episodes[:12],'cd8Classes':dict(collections.Counter(x['classification'] for x in old)),
       'cd8Largest':sorted(old,key=lambda x:x['max'],reverse=True)[:12]}
save(OUT/'analysis/target-classification.json.gz',result)
for bubble,row in result.items():
    print('bubble',bubble,'causes',row['causeSeconds'],'CD8 classes',row['cd8Classes'])
    for e in row['cd8Largest'][:3]:
        print({k:e.get(k) for k in ['id','edge','dir','max','hold','classification','basis','next','firstTrace']})
