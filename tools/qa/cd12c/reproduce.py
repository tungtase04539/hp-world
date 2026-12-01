"""Compare every deterministic field against the supplied CD11 final raw floor."""
import gzip,json,pathlib,hashlib
ROOT=pathlib.Path('/work/evidence/e3');floor=pathlib.Path('/work/attach/E2a-in/cd11-final')
EXCLUDE={'root','revision','sourceHashes','source','wallS'}
def norm(x,path=''):
 if isinstance(x,dict):return {k:norm(v,path+'.'+k) for k,v in x.items() if k not in EXCLUDE and not (k=='ms' and path.endswith('.fleet'))}
 if isinstance(x,list):return [norm(v,path+'[]') for v in x]
 return x
def diff(a,b,p=''):
 if type(a)!=type(b):return [p]
 if isinstance(a,dict):return ([p+'.keys'] if a.keys()!=b.keys() else [])+sum((diff(a[k],b[k],p+'.'+k) for k in a.keys()&b.keys()),[])
 if isinstance(a,list):return ([p+'.length'] if len(a)!=len(b) else [])+sum((diff(x,y,f'{p}[{i}]') for i,(x,y) in enumerate(zip(a,b))),[])
 return [] if a==b else [p]
files=[f'harness/t{t}-b{b}.json.gz' for t,b in [(3,7),(3,9),(1,7),(1,9),(1,10),(1,22),(3,10),(3,22)]]
files += [f'matrix-15/t{t}-s{s}{suffix}.json.gz' for t,s in [(1,1),(3,3)] for suffix in ['', '.diag']]
rows=[]
for rel in files:
 a=floor/rel;b=ROOT/'base-repro'/rel
 if not a.exists() or not b.exists():rows.append({'file':rel,'missing':True,'equal':False});continue
 x,y=norm(json.load(gzip.open(a))),norm(json.load(gzip.open(b)));ds=diff(x,y)
 rows.append({'file':rel,'equal':x==y,'differingPaths':ds,'beforeSHA256':hashlib.sha256(a.read_bytes()).hexdigest(),'afterSHA256':hashlib.sha256(b.read_bytes()).hexdigest()})
r={'excluded':sorted(EXCLUDE)+['results[].fleet.ms'],'files':rows,'pass':all(x['equal'] for x in rows)}
(ROOT/'base-reproduction.json').write_text(json.dumps(r,indent=2));print(json.dumps([{'file':r['file'],'equal':r['equal'],'first':r.get('differingPaths',[])[:5]} for r in rows]));assert r['pass']
