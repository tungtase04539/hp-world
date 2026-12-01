"""Exact raw comparison with only reproduce.py's provenance/timing exclusions.

Every differing scalar path is retained, with both values. Pedestrian snapshots
are the sole permitted differences; vehicle diagnostics remain exact.
"""
import gzip,json,shutil,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import OUT,ATTACH,save,digest
from traffic_cd9_analyze import read
excluded={'root','revision','sourceHashes','source','wallS'}
reference=OUT/'reference/cd9'
for p in (ATTACH/'cd9/src-own').glob('**/*.json.gz'):
 if p.parent.name not in ['matrix-15','matrix-30','harness']:continue
 dest=reference/p.relative_to(ATTACH/'cd9/src-own');dest.parent.mkdir(parents=True,exist_ok=True)
 if not dest.exists():shutil.copyfile(p,dest)
def differences(a,b,p=''):
 if type(a)!=type(b):
  yield {'path':p,'before':a,'after':b};return
 if isinstance(a,dict):
  for k in sorted(a.keys()|b.keys()):
   if k in excluded or k=='ms' and p.endswith('.fleet'):continue
   q=p+'.'+k
   if k not in a or k not in b:yield {'path':q,'before':a.get(k),'after':b.get(k),'missing':True}
   else:yield from differences(a[k],b[k],q)
 elif isinstance(a,list):
  if len(a)!=len(b):yield {'path':p+'.length','before':len(a),'after':len(b)}
  for i,(x,y) in enumerate(zip(a,b)):yield from differences(x,y,f'{p}[{i}]')
 elif a!=b:yield {'path':p,'before':a,'after':b}
rows=[]
for label,root in [('cd9',reference),('base-repro',OUT/'base-repro')]:
 for p in sorted((OUT/'e1c-final').glob('**/*.json.gz')):
  rel=p.relative_to(OUT/'e1c-final')
  if rel.parts[0] not in ['matrix-15','matrix-30','harness']:continue
  baseline=root/rel
  if not baseline.exists():
   if label=='cd9':raise FileNotFoundError(baseline)
   continue
  paths=list(differences(read(baseline),read(p)))
  # The frozen junction observer's pedestrians[] snapshot consists only of walkers.
  bad=[d for d in paths if '.pedestrians[' not in d['path'] and not d['path'].endswith('.pedestrians.length')]
  row={'reference':label,'file':str(rel),'beforeSHA256':digest(baseline),'afterSHA256':digest(p),'differingPaths':paths,'nonWalkerPaths':bad}
  rows.append(row)
  print(label,str(rel),'diff',len(paths),'nonWalker',len(bad),flush=True)
save(OUT/'analysis/raw-equality.json.gz',{'excluded':sorted(excluded)+['results[].fleet.ms'],'files':rows,'pass':all(not r['nonWalkerPaths'] for r in rows)})
if any(r['nonWalkerPaths'] for r in rows):raise SystemExit(1)
