"""Compare all deterministic fields, using CD10 reproduce exclusions verbatim."""
import argparse,gzip,json,hashlib
from pathlib import Path
excluded={'root','revision','sourceHashes','source','wallS'}
def read(p):
 with gzip.open(p,'rt') as f:return json.load(f)
def norm(x,path=''):
 if isinstance(x,dict):return {k:norm(v,path+'.'+k) for k,v in x.items() if k not in excluded and not (k=='ms' and path.endswith('.fleet'))}
 if isinstance(x,list):return [norm(v,path+'[]') for v in x]
 return x
def diff(x,y,p='',out=None):
 if out is None:out=[]
 if type(x)!=type(y):out.append({'path':p,'before':str(x)[:160],'after':str(y)[:160]})
 elif isinstance(x,dict):
  if x.keys()!=y.keys():out.append({'path':p+'.keys','before':sorted(x.keys()-y.keys()),'after':sorted(y.keys()-x.keys())})
  for k in sorted(x.keys()&y.keys()):diff(x[k],y[k],p+'.'+k,out)
 elif isinstance(x,list):
  if len(x)!=len(y):out.append({'path':p+'.length','before':len(x),'after':len(y)})
  for i,(u,v) in enumerate(zip(x,y)):diff(u,v,f'{p}[{i}]',out)
 elif x!=y:out.append({'path':p,'before':x,'after':y})
 return out
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--before',default='/work/attach/E2a-in/cd11-final');p.add_argument('--after',default='/work/evidence/base-repro');p.add_argument('--out',default='/work/evidence/e2aB/reproduction.json.gz');p.add_argument('--partial',action='store_true');a=p.parse_args()
 files=[f'harness/t{t}-b{b}.json.gz' for t,b in [(3,25),(1,25),(1,10),(3,10),(1,22)]]+[f'matrix-15/t{t}-s{s}{ext}.json.gz' for t,s in [(3,3),(1,1)] for ext in ['', '.diag']]
 rows=[]
 for rel in files:
  before=Path(a.before)/rel;after=Path(a.after)/rel
  if not after.exists():
   rows.append({'file':rel,'missing':True});continue
  x,y=norm(read(before)),norm(read(after));d=diff(x,y)
  rows.append({'file':rel,'equal':not d,'differences':d,'beforeSHA256':hashlib.sha256(before.read_bytes()).hexdigest(),'afterSHA256':hashlib.sha256(after.read_bytes()).hexdigest()})
 r={'excluded':sorted(excluded)+['results[].fleet.ms'],'files':rows,'pass':all(x.get('equal') for x in rows)}
 Path(a.out).parent.mkdir(parents=True,exist_ok=True)
 with gzip.open(a.out,'wt') as f:json.dump(r,f)
 print(json.dumps([{'file':x['file'],'equal':x.get('equal'),'missing':x.get('missing',False),'differences':len(x.get('differences',[])),'first':x.get('differences',[])[:3]} for x in rows]))
 raise SystemExit(0 if r['pass'] or a.partial and all(x.get('equal',x.get('missing')) for x in rows) else 1)
