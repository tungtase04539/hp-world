"""Per-cell observation equality against the complete restored BASE runtime."""
from common import *
from traffic_cd9_analyze import read
import json

def norm(x,path=''):
    if isinstance(x,dict):
        return {k:norm(v,path+'.'+k) for k,v in x.items()
                if k not in {'root','revision','sourceHashes','source','wallS'}
                and not (k=='ms' and path.endswith('.fleet'))}
    if isinstance(x,list):return [norm(v,path+'[]') for v in x]
    return x

rows=[]
for label in ['e1a-signal-v1','e1a-signal-v2']:
    for p in sorted((OUT/label/'matrix-15').glob('t*-s*.json.gz')):
        if '.diag.' in p.name:continue
        a=read(OUT/'e1a-final/matrix-15'/p.name);b=read(p)
        da=read(OUT/'e1a-final/matrix-15'/p.name.replace('.json.gz','.diag.json.gz'))
        db=read(p.with_name(p.name.replace('.json.gz','.diag.json.gz')))
        for i,(x,y) in enumerate(zip(a['results'],b['results'])):
            rows.append({'label':label,'kind':'headline','cell':[15,x['tier'],a['seed'],i],
                'observationsEqual':norm(x)==norm(y),'diagnosticEqual':norm(da[i])==norm(db[i])})
    for p in sorted((OUT/label/'harness').glob('t*-b*.json.gz')):
        a=read(OUT/'e1a-final/harness'/p.name);b=read(p)
        for x,y in zip(a['cells'],b['cells']):
            rows.append({'label':label,'kind':'harness','cell':[a['tier'],x['index']],
                'observationsEqual':norm(x)==norm(y),'diagnosticEqual':True})
save(OUT/'analysis/e1a-raw-equality.json.gz',{'baseline':'e1a-final (runtime byte-identical to BASE)','excluded':['root','revision','sourceHashes','source','wallS','fleet.ms'],'rows':rows})
print(json.dumps({'cells':len(rows),'equal':sum(r['observationsEqual'] and r['diagnosticEqual'] for r in rows)}))
