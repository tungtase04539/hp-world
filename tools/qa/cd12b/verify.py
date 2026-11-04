"""E2aB evidence checks: observer neutrality, scope, water and immutable sources."""
import gzip,json,hashlib,subprocess,sys
from pathlib import Path
from reproduce import norm,diff
ROOT=Path(__file__).resolve().parents[3];OUT=Path('/work/evidence');BASE='d6f8311'
def read(p):
 with gzip.open(p,'rt') if p.suffix=='.gz' else p.open() as f:return json.load(f)
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
rows=[]
for source,observed in [('base-repro','e2aB-diagnosis-base'),('e2aB-handoff','e2aB-diagnosis-handoff'),('e2aB-storage','e2aB-diagnosis-storage')]:
 for tier,index in [(3,25),(1,25),(1,10),(3,10),(1,22)]:
  rel=f'harness/t{tier}-b{index}.json.gz';a=OUT/source/rel;b=OUT/observed/rel
  if not a.exists() or not b.exists():rows.append({'source':source,'file':rel,'complete':False});continue
  changes=diff(norm(read(a)),norm(read(b)))
  rows.append({'source':source,'file':rel,'complete':True,'equal':not changes,'differences':changes,'beforeSHA256':digest(a),'afterSHA256':digest(b)})
water=[]
for name in ['output.log','water_debug.png']:
 a=OUT/'e2aB/water-base'/name;b=OUT/'e2aB/water-final'/name
 water.append({'file':name,'complete':a.exists() and b.exists(),'equal':a.exists() and b.exists() and a.read_bytes()==b.read_bytes(),'beforeSHA256':digest(a) if a.exists() else None,'afterSHA256':digest(b) if b.exists() else None})
changed=subprocess.check_output(['git','diff','--name-only',BASE],cwd=ROOT,text=True).splitlines()
def allowed(p):return p in ['KNOWLEDGE.md','docs/E2aB_REPORT.md','js/traffic_control.js'] or p.startswith('tools/qa/cd12b/') or p.startswith('tests/net/traffic_cd12b_') and (p.endswith('.test.mjs') or 'fixture' in p)
manifest=read(OUT/'base-repro/source-manifest.json')
runtime=[p for p,h in manifest['files'].items() if not (ROOT/p).is_file() or digest(ROOT/p)!=h]
cd9=read(OUT/'cd9/summary.json.gz');cd11=read(Path('/work/attach/E2a-in/cd11-final/summary.json.gz'))
floor={}
for kind in ['harness','headline']:
 key=(lambda r:(r['tier'],r['index'])) if kind=='harness' else (lambda r:(r['minutes'],r['tier'],r['seed'],r['area']))
 aa={key(r):r for r in cd9[kind]};bb={key(r):r for r in cd11[kind]};floor[kind]={'cells':len(bb),'equal':aa==bb}
snapshotChecks=[]
for label in ['base-repro','e2aB-handoff','e2aB-storage']:
 p=Path('/work/cd9-sources')/label
 if not p.exists():continue
 m=read(p/'manifest.json');bad=[name for name,h in m['files'].items() if digest(p/name)!=h]
 snapshotChecks.append({'label':label,'files':len(m['files']),'bad':bad})
r={'base':BASE,'runtimeMatchesBase':not runtime,'runtimeDifferences':runtime,'scope':{'changed':changed,'disallowed':[p for p in changed if not allowed(p)]},'observerNeutrality':rows,'water':water,'sealedSources':snapshotChecks,'CD9EqualsCD11':floor}
with gzip.open(OUT/'e2aB/verification.json.gz','wt') as f:json.dump(r,f)
print(json.dumps({'runtimeMatchesBase':r['runtimeMatchesBase'],'disallowed':r['scope']['disallowed'],'neutralityComplete':sum(x['complete'] for x in rows),'neutralityEqual':sum(x.get('equal',False) for x in rows),'water':water,'sources':snapshotChecks,'floor':floor}))
raise SystemExit(bool(runtime or r['scope']['disallowed'] or any(not x.get('complete') or not x.get('equal') for x in rows) or any(not x['equal'] for x in water) or any(not x['equal'] for x in floor.values()) or any(x['bad'] for x in snapshotChecks)))
