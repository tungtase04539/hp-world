"""Exact deterministic baseline replay, excluding only run provenance/timing."""
from common import *
from traffic_cd9_analyze import read
import json
rows=[]
for rel in ['matrix-15/t1-s1.json.gz','matrix-15/t1-s1.diag.json.gz','harness/t1-b13.json.gz','harness/t3-b25.json.gz']:
    a=read(ATTACH/'cd9/src-own'/rel);b=read(OUT/'base-repro'/rel)
    # Do not omit any traffic observation. Only wall-clock and source paths vary.
    excluded={'root','revision','sourceHashes','source','wallS'}
    def norm(x,path=''):
        if isinstance(x,dict):return {k:norm(v,path+'.'+k) for k,v in x.items() if k not in excluded and not (k=='ms' and path.endswith('.fleet'))}
        if isinstance(x,list):return [norm(v,path+'[]') for v in x]
        return x
    x,y=norm(a),norm(b);diff=[]
    def walk(x,y,p=''):
        if type(x)!=type(y):diff.append(p);return
        if isinstance(x,dict):
            if x.keys()!=y.keys():diff.append(p+'.keys')
            for k in x.keys()&y.keys():walk(x[k],y[k],p+'.'+k)
        elif isinstance(x,list):
            if len(x)!=len(y):diff.append(p+'.length')
            for i,(u,v) in enumerate(zip(x,y)):walk(u,v,f'{p}[{i}]')
        elif x!=y:diff.append(p)
    walk(x,y)
    rows.append({'file':rel,'equal':x==y,'differingPaths':diff,'beforeSHA256':digest(ATTACH/'cd9/src-own'/rel),'afterSHA256':digest(OUT/'base-repro'/rel)})
save(OUT/'analysis/base-reproduction.json',{'excludedProvenanceAndTiming':sorted(excluded)+['results[].fleet.ms'],'files':rows,'pass':all(r['equal'] for r in rows)})
print(json.dumps([{'file':r['file'],'equal':r['equal'],'differences':len(r['differingPaths']),'first':r['differingPaths'][:10]} for r in rows]));assert all(r['equal'] for r in rows)
