"""Compare every deterministic replay field with the imported CD11 final floor."""
import argparse, gzip, hashlib, json
from pathlib import Path

EXCLUDED = {'root', 'revision', 'sourceHashes', 'source', 'wallS'}
FILES = [f'harness/t{t}-b{b}.json.gz' for t,b in [(3,25),(1,25),(1,10),(3,10),(1,22)]]
FILES += [f'matrix-15/t{t}-s{s}{suffix}.json.gz' for t,s in [(3,3),(1,1)] for suffix in ['', '.diag']]
def read(p):
    with gzip.open(p, 'rt') as f: return json.load(f)
def norm(x, path=''):
    if isinstance(x, dict):
        return {k:norm(v,path+'.'+k) for k,v in x.items() if k not in EXCLUDED and not (k=='ms' and path.endswith('.fleet'))}
    if isinstance(x,list): return [norm(v,path+'[]') for v in x]
    return x
def differences(a,b,path=''):
    if type(a)!=type(b): return [dict(path=path,before=a,after=b)]
    if isinstance(a,dict):
        rows=[]
        if a.keys()!=b.keys(): rows.append(dict(path=path+'.keys',before=sorted(a),after=sorted(b)))
        for k in a.keys()&b.keys(): rows.extend(differences(a[k],b[k],path+'.'+k))
        return rows
    if isinstance(a,list):
        rows=[] if len(a)==len(b) else [dict(path=path+'.length',before=len(a),after=len(b))]
        for i,(x,y) in enumerate(zip(a,b)): rows.extend(differences(x,y,f'{path}[{i}]'))
        return rows
    return [] if a==b else [dict(path=path,before=a,after=b)]
def compare(before,after):
    rows=[]
    for rel in FILES:
        a,b=before/rel,after/rel
        if not a.exists() or not b.exists(): rows.append(dict(file=rel,equal=False,missing=True)); continue
        delta=differences(norm(read(a)),norm(read(b)))
        rows.append(dict(file=rel,equal=not delta,differences=delta,beforeSHA256=hashlib.sha256(a.read_bytes()).hexdigest(),afterSHA256=hashlib.sha256(b.read_bytes()).hexdigest()))
    return dict(excluded=sorted(EXCLUDED)+['results[].fleet.ms'],files=rows,passed=all(r['equal'] for r in rows))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--before',default='/work/attach/E2a-in/cd11-final');p.add_argument('--after',default='/work/evidence/base-repro');p.add_argument('--out',default='/work/evidence/e2a/reproduction.json.gz');a=p.parse_args()
    result=compare(Path(a.before),Path(a.after));Path(a.out).parent.mkdir(parents=True,exist_ok=True)
    with gzip.open(a.out,'wt') as f:json.dump(result,f)
    print(json.dumps({'pass':result['passed'],'files':[{k:r.get(k) for k in ['file','equal','missing']} for r in result['files']]}));raise SystemExit(0 if result['passed'] else 1)
