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
checks['frameCost']={r['tier'] for r in rows}=={1,2} and all(r['pairs']>=(8 if r['tier']==2 else 4) and r['pass'] and all(x['meanRatio']<=1.05 for x in r['areas']) for r in rows)
strict=OUT/'tests'/f'{a.label}-strict.json';final=OUT/'tests'/f'{a.label}-all.json'
checks['strictTests']=strict.exists() and read(strict)['complete'] and not read(strict)['failures']
comparison=tests('base-all',a.label+'-all') if final.exists() else None
checks['wholeTests']=bool(comparison and comparison['pass'])
frozen=ATTACH/'observer';expected=read(OUT/'observer-hashes.json');checks['frozenObserver']={str(p.relative_to(frozen)):digest(p) for p in frozen.rglob('*') if p.is_file()}==expected
manifest=OUT/a.label/'source-manifest.json';current={str(p.relative_to(ROOT)):digest(p) for p in (ROOT/'js').rglob('*.js')}
checks['runtimeMatchesMeasurement']=manifest.exists() and read(manifest)['files']==current
changed=subprocess.check_output(['git','diff','--name-only',BASE],cwd=ROOT,text=True).splitlines()
protected=[p for p in changed if p=='js/mapdata.js' or p in ['AGENTS.md','CLAUDE.md','.npmrc','.gitattributes','.gitmodules'] or any(part.lower()=='node_modules' or part.startswith('.git') for part in Path(p).parts) or p.split('/')[0] in ['.claude','.codex','.vscode'] or p.lower().endswith('.glb')]
checks['protectedFiles']=not protected
ledger=read(OUT/'pieces.json');fixed=sorted({d for piece in ledger if piece['status']=='kept' for d in piece.get('fixedDefects',[])})
checks['atLeastTwoP0']=len(fixed)>=2
motion=read(OUT/'analysis/motion.json.gz')
checks['motion']=len(motion)==3 and all(r['allHashesEqual'] and r['after']['bike']['material']==0 and r['after']['bike']['negative']<r['before']['bike']['negative'] for r in motion)
result={'label':a.label,'checks':checks,'pass':all(checks.values()),'details':{'fixedPriority0':fixed,'safety':safety,'protectedFiles':protected,'testComparison':comparison},'gateWorse':ab['gateWorse'],'DMeanFailures':ab['DMeanFailures']}
save(OUT/a.label/'acceptance.json.gz',result);print({'pass':result['pass'],'checks':checks})
