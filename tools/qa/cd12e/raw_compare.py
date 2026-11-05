"""Exact raw equality; only reproduce.py's provenance/timing exclusions."""
import gzip,json,hashlib,re
from pathlib import Path
E=Path('/work/evidence');floor=Path('/work/attach/CD10/cd9/src-own')
def read(p):
 with gzip.open(p,'rt') as f:return json.load(f)
excluded={'root','revision','sourceHashes','source','wallS'}
def differences(a,b,path=''):
 if type(a)!=type(b):yield path,a,b;return
 if isinstance(a,dict):
  for k in sorted(a.keys()|b.keys()):
   if k in excluded or k=='ms' and path.endswith('.fleet'):continue
   if k not in a or k not in b:yield path+'.'+k,a.get(k),b.get(k)
   else:yield from differences(a[k],b[k],path+'.'+k)
 elif isinstance(a,list):
  if len(a)!=len(b):yield path+'.length',len(a),len(b)
  for i,(u,v) in enumerate(zip(a,b)):yield from differences(u,v,f'{path}[{i}]')
 elif a!=b:yield path,a,b
rows=[];unknown=0;total=0
with gzip.open(E/'analysis/raw-differences.jsonl.gz','wt') as output:
 for reference,root in [('cd9',floor),('base-repro',E/'base-repro')]:
  files=sorted((E/'e1c-final').glob('matrix-*/*.json.gz'))+sorted((E/'e1c-final/harness').glob('*.json.gz'))
  for p in files:
   rel=p.relative_to(E/'e1c-final');q=root/rel
   if not q.exists():
    assert reference=='base-repro',(reference,rel)
    continue
   n=bad=0;prefixes={}
   for path,a,b in differences(read(q),read(p)):
    # Frozen junction observer's pedestrian snapshots are the sole whitelist.
    walker=bool(re.search(r'\.pedestrians\[|\.pedestrians\.length$',path))
    n+=1;bad+=not walker
    prefix=re.sub(r'\[\d+\]','[]',path);prefixes[prefix]=prefixes.get(prefix,0)+1
    output.write(json.dumps({'reference':reference,'file':str(rel),'path':path,'before':a,'after':b,'walkerOnly':walker})+'\n')
   rows.append({'reference':reference,'file':str(rel),'differences':n,'nonWalkerDifferences':bad,'paths':prefixes,'beforeSHA256':hashlib.sha256(q.read_bytes()).hexdigest(),'afterSHA256':hashlib.sha256(p.read_bytes()).hexdigest()});unknown+=bad;total+=n
result={'exclusions':sorted(excluded)+['results[].fleet.ms'],'files':rows,'differences':total,'nonWalkerDifferences':unknown,'pass':unknown==0}
with gzip.open(E/'analysis/raw-comparison.json.gz','wt') as f:json.dump(result,f)
print(json.dumps({'files':len(rows),'differences':total,'nonWalkerDifferences':unknown,'changedFiles':sum(r['differences']>0 for r in rows)}));assert not unknown
