"""Bind the final verdict to complete source-bound evidence; export every commit."""
import gzip,hashlib,json,re,subprocess,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import ROOT,OUT,BASE,save,digest
from traffic_cd9_analyze import read
def maybe(p,default=None):return read(OUT/p) if (OUT/p).exists() else default
def tap(label):
 p=OUT/f'focused/cd12e-{label}.tap.gz'
 if not p.exists():return None
 s=gzip.open(p,'rt').read()
 return {'counts':{k:int(v) for k,v in re.findall(r'^# (tests|pass|fail|skipped|todo) (\d+)$',s,re.M)},
  'failed':re.findall(r'^not ok \d+ - (.+)$',s,re.M),'assertionsOnly':"ERR_MODULE_NOT_FOUND" not in s and 'SyntaxError' not in s,'hash':digest(p)}
pieces=OUT/'pieces';pieces.mkdir(exist_ok=True)
commits=subprocess.check_output(['git','rev-list','--reverse',BASE+'..HEAD'],cwd=ROOT,text=True).splitlines()
exported=[]
for i,commit in enumerate(commits,1):
 p=pieces/f'{i:02d}-{commit[:8]}.patch.gz'
 if not p.exists():
  with gzip.open(p,'wb') as out:
   proc=subprocess.Popen(['git','format-patch','-1',commit,'--stdout'],cwd=ROOT,stdout=subprocess.PIPE)
   while chunk:=proc.stdout.read(65536):out.write(chunk)
   assert proc.wait()==0
 exported.append({'commit':commit,'file':str(p.relative_to(OUT)),'sha256':digest(p)})
files=[p for p in OUT.rglob('*') if p.is_file() and not p.is_symlink() and p!=OUT/'analysis/package.json']
size=sum(p.stat().st_size for p in files)
badPaths=[str(p.relative_to(OUT)) for p in files if len(str(p.relative_to(OUT)).encode())>240 or any(len(part.encode())>99 or part in ['.git'] or part.rstrip(' .')!=part for part in p.relative_to(OUT).parts)]
package={'badPaths':badPaths,'bytes':size,'files':len(files),'capBytes':200_000_000,'pass':size<=200_000_000 and not badPaths,
 'patches':exported,'manifest':{str(p.relative_to(OUT)):{'bytes':p.stat().st_size,'sha256':digest(p)} for p in files}}
save(OUT/'analysis/package.json',package)
base=tap('base');final=tap('final');proof=maybe('analysis/lockstep-validation.json.gz',{});static=maybe('analysis/static.json',{});flow=maybe('AB-cd9-e1c-final.json.gz',{});raw=maybe('analysis/raw-equality.json.gz',{});suite=maybe('analysis/test-comparison.json',{});strict=maybe('tests/e1c-final-strict.json',{});cpu=maybe('e1c/perf/summary.json.gz',[])
queue=maybe('e1c-final/full-complete.json',{})
census=maybe('analysis/census.json.gz',{})
manifest=maybe('e1c-final/source-manifest.json',{})
quietCPU=maybe('e1c/perf/quiet-start.json',{})
protocol=maybe('e1c/perf/protocol.json',{})
baseline=maybe('analysis/base-reproduction.json',{})
gates={
 'baseline':baseline.get('pass',False),
 'focused':bool(base and final and base['counts'].get('fail')==8 and final['counts'].get('pass')==10 and not final['counts'].get('fail') and base['assertionsOnly']),
 'lockstep':proof.get('pass',False),
 'flow':queue.get('jobs')==66 and not queue.get('failures') and flow.get('counts')=={'harness':54,'headline':36} and all(k in flow and not flow[k] for k in ['changes','gateWorse','DMeanFailures']),
 'raw':raw.get('pass',False) and sum(r['reference']=='cd9' for r in raw.get('files',[]))==78 and sum(r['reference']=='base-repro' for r in raw.get('files',[]))==4,
 'suites':suite.get('pass',False) and strict.get('complete',False) and not strict.get('failures'),
 'cpu':len(cpu)==2 and all(r['pairs']==2 and r['pass'] for r in cpu) and quietCPU.get('activeSimulations')==[] and protocol.get('pairs')=={'1':2,'2':2},
 'files':static.get('pass',False) and manifest.get('files',{}).get('js/traffic.js')==digest(ROOT/'js/traffic.js'),
 'census':census.get('pass',False) and census.get('afterHash')==digest(ROOT/'js/traffic.js') and bool(census.get('rows')) and all(r['baseStillFrozen'] and r['finalRetiredAt']<=61 for r in census['rows']),
 'evidence':package['pass']}
if all(gates.values()):status='STATUS: GO'
elif all(gates[k] for k in ['baseline','focused','lockstep','flow','raw','files','census','evidence']) and (not suite or not strict.get('complete') or not cpu):
 status='STATUS: PARTIAL: chưa hoàn tất '+', '.join(k for k in ['suites','cpu'] if not gates[k])
else:status='STATUS: NO-GO: chưa đạt '+', '.join(k for k,v in gates.items() if not v)
save(OUT/'analysis/acceptance.json',{'gates':gates,'focusedBase':base,'focusedFinal':final,'status':status,'head':commits[-1] if commits else BASE,'runtimeHash':digest(ROOT/'js/traffic.js')})
print(json.dumps({'status':status,'gates':gates,'evidenceBytes':size},ensure_ascii=False))
