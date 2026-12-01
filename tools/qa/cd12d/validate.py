"""Record final checks and named-test comparison without inventing missing jobs."""
import argparse,gzip,hashlib,importlib.util,json,re,subprocess,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3];E=Path('/work/evidence');D=E/'e2b'
sys.path.insert(0,str(ROOT/'tools/qa'))
from traffic_cd9_tests import compare_runs
p=argparse.ArgumentParser();p.add_argument('--candidate',default='e2b-p1');a=p.parse_args()
def read(p):
 p=Path(p)
 if not p.exists():return None
 with (gzip.open(p,'rt') if p.suffix=='.gz' else p.open()) as f:return json.load(f)
suites={k:read(E/'tests'/(k+'.json')) for k in ['base-e2b-all','e2b-final-all','e2b-final-strict']}
comparison=compare_runs(suites['base-e2b-all'],suites['e2b-final-all']) if suites['base-e2b-all'] and suites['e2b-final-all'] else None
result={'tests':{k:{f:v[f] for f in ['complete','completed','files','counts','failures']} if v else None for k,v in suites.items()},'testComparison':comparison,'waterbfs':read(D/'waterbfs/comparison.json'),'safetyInvariant':'not run: no kept repair','CPU':'not run: no kept repair','fullAB':'not run: P1 probe gate failed','runtimeEqualsBase':subprocess.run(['git','diff','--quiet','fcc93c8','--','js','KNOWLEDGE.md'],cwd=ROOT).returncode==0}
result['focused']={}
for p in sorted((D/'tests').glob('*.tap.gz')):
 text=gzip.open(p,'rt').read();result['focused'][p.name]={k:int(m.group(1)) if (m:=re.search(r'^# '+k+r' (\d+)\s*$',text,re.M)) else None for k in ['tests','pass','fail','skipped','todo']}
result['observer']={}
for label,path in [('CD11 floor',Path('/work/attach/E2a-in/cd11-final')),('base-repro',E/'base-repro'),(a.candidate,E/a.candidate)]:
 d=read(path/'summary.json.gz')
 if d:result['observer'][label]={'harnessCells':len(d['harness']),'headlineCells':len(d['headline']),'harnessSafety':sum(r['safety'] for r in d['harness']),'headlineSafety':{k:sum(r['safety'][k] for r in d['headline']) for k in d['headline'][0]['safety']}}
result['changedFiles']=subprocess.check_output(['git','diff','--name-only','fcc93c8'],cwd=ROOT,text=True).splitlines()
allowed=lambda p:p=='docs/E2b_REPORT.md' or p.startswith('tools/qa/cd12d/') or p.startswith('tests/net/traffic_cd12d_')
result['allowedFilesOnly']=all(map(allowed,result['changedFiles']))
(D/'validation.json').write_text(json.dumps(result,indent=2,ensure_ascii=False))
if comparison:
 with gzip.open(D/'test-comparison.json.gz','wt') as f:json.dump(comparison,f)
print(json.dumps({'runtimeEqualsBase':result['runtimeEqualsBase'],'allowedFilesOnly':result['allowedFilesOnly'],'suites':{k:v['complete'] if v else None for k,v in suites.items()},'newFailures':len(comparison['new']) if comparison else None}))
