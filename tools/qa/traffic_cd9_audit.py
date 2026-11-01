"""Audit final CD9 coverage and gates from retained raw outputs and test logs."""
import argparse, hashlib, re, subprocess
from pathlib import Path
from traffic_cd9_run import ROOT, OUT, ATTACH, save
from traffic_cd9_analyze import read, summary, compare, key

def audit(label):
    baseline=read(OUT/'cd8/summary.json.gz');live=read(OUT/'live/summary.json.gz')
    candidate=summary(label);ab=compare(baseline,candidate);checks={};details={}
    coverage={kind:{key(kind,r) for r in candidate[kind]}=={key(kind,r) for r in baseline[kind]}
              for kind in ['harness','headline']}
    checks['coverage']=all(coverage.values())
    checks['headline']=coverage['headline'] and not any(r['kind']=='headline' for r in ab['gateWorse']) and not ab['DMeanFailures']
    checks['harness']=coverage['harness'] and not any(r['kind']=='harness' for r in ab['gateWorse'])
    safety=[]
    for r in candidate['headline']:
        fields={**r['safety'],**{k:r['check'].get(k,0) for k in ['overlap','wrongWay']},
                **{k:r.get(k,0) or 0 for k in ['uncontrolled','uncontrolledEntries','headDisagreement']}}
        safety.extend({'cell':key('headline',r),'metric':k,'value':v} for k,v in fields.items() if v)
    safety.extend({'cell':key('harness',r),'metric':'overlapSamples','value':r['safety']}
                  for r in candidate['harness'] if r['safety'])
    checks['safety']=checks['coverage'] and not safety;details['nonzeroSafety']=safety
    old={key('harness',r):r for r in live['harness']};new={key('harness',r):r for r in candidate['harness']}
    targets=[]
    for k in [(1,10),(1,13),(1,22),(3,9),(3,13),(3,7)]:
        c=new.get(k);b=old[k]
        targets.append({'cell':k,'met':bool(c and c['max']<=max(120,b['max'])+1e-7 and c['episodes']<=b['episodes'])})
    checks['target']=any(r['met'] for r in targets);details['targets']=targets
    perf=OUT/label/'perf/summary.json.gz'
    rows=read(perf) if perf.exists() else []
    checks['frameCost']={r['tier'] for r in rows}=={1,2} and all(r['pairs']>=4 and r['pass'] for r in rows)
    extension=OUT/label/'perf/extension-plan.json'
    if extension.exists():
        plan=read(extension)
        checks['frameCost']=checks['frameCost'] and (OUT/label/'perf/extension-complete.json').exists() and all(
            r['pairs']==plan['expectedPairs'][str(r['tier'])] for r in rows)
    details['frameCost']=rows
    overlaps=[]
    intervals=[]
    for p in OUT.rglob('*.run.json'):
        record=read(p)
        if record.get('started') is not None and record.get('ended') is not None:
            intervals.append((str(p),record['started'],record['ended']))
    for p in (OUT/label/'perf').glob('*.run.json'):
        record=read(p)
        overlaps.extend({'timing':str(p),'otherRun':name} for name,start,end in intervals
                        if start<record['end'] and end>record['start'])
    checks['frameCost']=checks['frameCost'] and not overlaps
    details['timingOverlaps']=overlaps
    final=OUT/'tests'/f'{label}-all.json';strict=OUT/'tests'/f'{label}-strict.json'
    checks['strictTests']=strict.exists() and read(strict)['complete'] and not read(strict)['failures']
    text=(ATTACH/'reports/TRAFFIC-CD8_REPORT.md').read_text()
    section=text.split('## Inherited test failure names',1)[1].split('## Traffic subset',1)[0]
    normal=lambda s:re.sub('/+','/',s.replace('\\','/'))
    allowed={normal(s) for s in re.findall(r'^\| (tests.*?) \| yes \|',section,re.M)}
    data=read(final) if final.exists() else None
    failures=set(map(normal,data['failures'])) if data else set()
    local=read(OUT/'tests/base-all.json');base_failures=set(map(normal,local['failures']))
    checks['wholeTests']=bool(data and data['complete'] and not failures-allowed)
    details['tests']={'outsideCD8Exceptions':sorted(failures-allowed),'newAgainstLocalBase':sorted(failures-base_failures),
                      'retainedFromLocalBase':sorted(failures&base_failures),'complete':bool(data and data['complete'])}
    frozen=ATTACH/'observer';expected=read(OUT/'observer-hashes.json')
    actual={str(p.relative_to(frozen)):hashlib.sha256(p.read_bytes()).hexdigest() for p in frozen.rglob('*') if p.is_file()}
    checks['frozenObserver']=actual==expected
    manifest=read(OUT/label/'source-manifest.json')
    current={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in (ROOT/'js').rglob('*.js')}
    checks['runtimeMatchesMeasurement']=current==manifest['files']
    changed=subprocess.check_output(['git','diff','--name-only','ab6b2ac'],cwd=ROOT,text=True).splitlines()
    protected=[p for p in changed if p=='js/mapdata.js' or p in ['AGENTS.md','CLAUDE.md'] or
               any(part.lower()=='node_modules' or part.startswith('.git') for part in Path(p).parts) or
               p.split('/')[0] in ['.claude','.codex','.vscode'] or p.lower().endswith('.glb')]
    checks['protectedFiles']=not protected;details['protectedFiles']=protected
    result={'label':label,'rawInputs':candidate['inputs'],'checks':checks,'details':details,'pass':all(checks.values()),
            'gateWorse':ab['gateWorse'],'DMeanFailures':ab['DMeanFailures']}
    save(OUT/label/'acceptance.json.gz',result)
    print({'label':label,'pass':result['pass'],'checks':checks,'fixedTargets':sum(r['met'] for r in targets),
           'unallowedTestFailures':len(details['tests']['outsideCD8Exceptions'])})
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('label');args=parser.parse_args();audit(args.label)
