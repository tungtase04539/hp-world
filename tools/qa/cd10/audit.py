"""CD10 acceptance from full raw coverage, actual base tests and exact sources."""
from common import *
from analyze import summary,compare,tests
from traffic_cd9_analyze import read,key
import argparse,subprocess
p=argparse.ArgumentParser();p.add_argument('label');a=p.parse_args()
candidate=summary(a.label);base=read(OUT/'cd9/summary.json.gz');cd8=read(OUT/'cd8/summary.json.gz')
ab=compare(base,candidate);old=compare(cd8,candidate)
coverage={kind:{key(kind,r) for r in candidate[kind]}=={key(kind,r) for r in base[kind]} for kind in ['headline','harness']}
checks={'coverage':all(coverage.values()),'headline':coverage['headline'] and not any(r['kind']=='headline' for r in ab['gateWorse']) and not ab['DMeanFailures'],
        'harness':coverage['harness'] and not any(r['kind']=='harness' for r in ab['gateWorse']),
        'cd8Floor':not old['gateWorse'] and not old['DMeanFailures'] and all(coverage.values())}
safety=[]
for r in candidate['headline']:
 fields={**r['safety'],**{k:r['check'].get(k,0) for k in ['overlap','wrongWay']},**{k:r.get(k,0) or 0 for k in ['uncontrolled','uncontrolledEntries','headDisagreement']}}
 safety.extend({'cell':key('headline',r),'metric':k,'value':v} for k,v in fields.items() if v)
safety.extend({'cell':key('harness',r),'metric':'overlap','value':r['safety']} for r in candidate['harness'] if r['safety'])
checks['safety']=checks['coverage'] and not safety
perf=OUT/a.label/'perf/summary.json.gz';rows=read(perf) if perf.exists() else []
# Preserve CD9's tier-level pooled CPU gate. Per-area outliers remain visible
# in the report/details; they must not silently become an additional gate.
checks['frameCost']={r['tier'] for r in rows}=={1,2} and all(r['pairs']>=(8 if r['tier']==2 else 4) and r['pass'] for r in rows)
checks['performanceStateHashes']={r['tier'] for r in rows}=={1,2} and all(x['allStateHashesEqual'] for r in rows for x in r['areas'])
area_costs=[{'tier':r['tier'],'center':x['center'],'meanRatio':x['meanRatio'],'medianRatio':x['medianRatio']} for r in rows for x in r['areas'] if x['meanRatio']>1.05]
strict=OUT/'tests'/f'{a.label}-strict.json';final=OUT/'tests'/f'{a.label}-all.json'
checks['strictTests']=strict.exists() and read(strict)['complete'] and not read(strict)['failures']
comparison=tests(BASE_TESTS,a.label+'-all') if final.exists() else None
checks['wholeTests']=bool(comparison and comparison['pass'])
focused_path=OUT/'analysis/focused-tests.json';focused=read(focused_path) if focused_path.exists() else []
checks['focusedRegressions']=len(focused)==4 and all(r.get('pass') and all(Path(r[k]['path']).exists() and digest(Path(r[k]['path']))==r[k]['sha256'] for k in ['base','candidate']) for r in focused)
frozen=ATTACH/'observer';expected=read(OUT/'observer-hashes.json');checks['frozenObserver']={str(p.relative_to(frozen)):digest(p) for p in frozen.rglob('*') if p.is_file()}==expected
checks['frozenPlan']=read(OUT/'plan.json.gz')==read(ATTACH/'cd9/plan.json.gz')
manifest=OUT/a.label/'source-manifest.json';current={str(p.relative_to(ROOT)):digest(p) for p in (ROOT/'js').rglob('*.js')}
checks['runtimeMatchesMeasurement']=manifest.exists() and read(manifest)['files']==current
changed=subprocess.check_output(['git','diff','--name-only',BASE],cwd=ROOT,text=True).splitlines()
protected=[p for p in changed if p=='js/mapdata.js' or p in ['AGENTS.md','CLAUDE.md','.npmrc','.gitattributes','.gitmodules'] or any(part.lower()=='node_modules' or part.startswith('.git') for part in Path(p).parts) or p.split('/')[0] in ['.claude','.codex','.vscode'] or p.lower().endswith('.glb')]
checks['protectedFiles']=not protected
ledger=read(OUT/'pieces.json');fixed=sorted({d for piece in ledger if piece['status']=='kept' for d in piece.get('fixedDefects',[])})
checks['atLeastTwoP0']=len(fixed)>=2
motion=read(OUT/'analysis/motion.json.gz')
checks['motion']=len(motion)==3 and all(r['allHashesEqual'] and r['after']['bike']['material']==0 and r['after']['bike']['negative']<r['before']['bike']['negative'] for r in motion)
checks['motionSource']=all(str(OUT/f'motion/{a.label}-t3-s{r["seed"]}.json.gz') in r['inputs'] and all(Path(p).exists() and digest(Path(p))==h for p,h in r['inputs'].items()) for r in motion)
result={'label':a.label,'checks':checks,'pass':all(checks.values()),'details':{'fixedPriority0':fixed,'safety':safety,'protectedFiles':protected,'testComparison':comparison,'cpuAreasAboveFivePercent':area_costs},'gateWorse':ab['gateWorse'],'DMeanFailures':ab['DMeanFailures']}
inputs=[OUT/'pieces.json',manifest,OUT/'observer-hashes.json',OUT/'plan.json.gz',OUT/'analysis/motion.json.gz',focused_path,perf,strict,final,OUT/'tests'/f'{BASE_TESTS}.json']
result['cellInputs']=candidate['inputs']
result['inputs']={str(p):digest(p) for p in inputs if p.exists()}
save(OUT/a.label/'acceptance.json.gz',result);print({'pass':result['pass'],'checks':checks})
