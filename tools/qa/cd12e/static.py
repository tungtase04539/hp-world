"""Verify the explicitly permitted runtime hunks and append-only notebook."""
import subprocess,re,json,hashlib
from pathlib import Path
root=Path(__file__).resolve().parents[3];E=Path('/work/evidence');base=subprocess.check_output(['git','rev-list','--max-parents=0','HEAD'],cwd=root,text=True).strip()
def git(*args):return subprocess.check_output(['git',*args],cwd=root,text=True)
a=git('show',base+':js/traffic.js');b=(root/'js/traffic.js').read_text()
files=git('diff','--name-only',base).splitlines()
allowed=lambda p:p in ['js/traffic.js','KNOWLEDGE.md','docs/E1c_REPORT.md'] or p.startswith('tools/qa/cd12e/') or p.startswith('tests/net/traffic_cd12e_')
checks={'allowedPaths':all(map(allowed,files)),'rndCalls':b.count('rnd()')==a.count('rnd()')==33,'mathRandom':b.count('Math.random')==a.count('Math.random')==1,'notebookAppendOnly':(root/'KNOWLEDGE.md').read_text().startswith(git('show',base+':KNOWLEDGE.md'))}
for start,end in [('  function courtWait(','  function stepCrossing('),('    if (a.type===\'walk\' && stepCrossing(a,dt)) return;','  function writeInstances(')]:
 old=a[a.index(start):a.index(end)];new=b[b.index(start):b.index(end)]
 if 'courtWait' in start:new=new[:len(old)]
 checks['unchanged:'+start.strip()]=old==new
protected=['js/traffic_control.js','js/roadnet.js','js/npc4.js','js/mapdata.js','js/buildings_real.js']
checks['protectedIdentical']=not git('diff',base,'--',*protected)
# Deletions/insertions must lie inside allowed original-line intervals.
spans=[(479,497),(555,560),(659,680),(799,847),(861,864),(1095,1096),(1195,1201),(1209,1209),(1335,1335)]
hunks=[]
for line in git('diff','-U0',base,'--','js/traffic.js').splitlines():
 m=re.match(r'@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@',line)
 if m:
  start=int(m[1]);count=int(m[2] or 1);end=start+max(0,count-1);ok=any(lo<=start and end<=hi for lo,hi in spans);hunks.append({'line':line,'pass':ok})
checks['runtimeHunks']=all(r['pass'] for r in hunks)
r={'base':base,'files':files,'checks':checks,'hunks':hunks,'trafficSHA256':hashlib.sha256(b.encode()).hexdigest(),'pass':all(checks.values())}
(E/'analysis/static.json').write_text(json.dumps(r,indent=1));print(json.dumps(checks));assert r['pass']
