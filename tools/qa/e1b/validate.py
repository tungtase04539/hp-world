"""Check the completed NO-GO evidence and compare strict failures by test name."""
import gzip, hashlib, json, re, subprocess
from pathlib import Path
from shared import ROOT, OUT, BASE, save
from traffic_cd9_tests import compare_runs

E=OUT/'e1b'
def read(p):
    with gzip.open(p,'rt') if str(p).endswith('.gz') else open(p) as f:return json.load(f)
def tap(label):
    with gzip.open(E/'tests'/(label+'.tap.gz'),'rt') as f:s=f.read()
    return {k:int(re.findall(r'^# '+k+r' (\d+)$',s,re.M)[-1]) for k in ['tests','pass','fail','skipped','todo']},s

proof=read(E/'same-base-repro-base-repro-diag.json.gz')
assert proof['pass'] and len(proof['files'])==8
sidecar=read(E/'sidecar-final.json')
assert sidecar['sha256']==hashlib.sha256((ROOT/'tools/qa/e1b/reversal.mjs').read_bytes()).hexdigest()
assert sidecar['releaseCallSites']==1
counts={}
for label in ['base-repro','e1b-v1','e1b-v2']:
    complete=read(OUT/(label+'-diag')/'diag-complete.json')
    assert complete['jobs']==6 and not complete['failures']
    assert complete['sidecars'][str(ROOT/'tools/qa/e1b/reversal.mjs')]==sidecar['sha256']
    rows=[]
    for p in (E/'diag'/label).rglob('*-reversals.json.gz'):
        rows += [r for r in read(p)['rows'] if r['frames']]
    assert len(rows)==10
    counts[label]={'cells':len(rows),'replan':sum(sum(r['reversals']['replan'].values()) for r in rows),
                   'replanPassThrough':sum(r['reversals']['replan']['passThrough'] for r in rows),
                   'pacingReplan':sum(r['pacing']['replan'] for r in rows),
                   'pacingReplanPassThrough':sum(r['pacing']['replanByClass']['passThrough'] for r in rows),
                   'markerOnlyChoices':sum(r['markerOnlyChoices'] for r in rows)}
    if label=='e1b-v1':assert all(sum(r['reversals']['replan'].values())==0 and r['pacing']['replan']==0 for r in rows)
    if label=='e1b-v2':assert all(r['reversals']['replan']['passThrough']==0 and r['pacing']['replanByClass']['passThrough']==0 for r in rows)
    if label!='base-repro':
        p=E/f'same-e1b_initial-marker_{label}-diag-{label}-diag.json.gz'
        same=read(p);assert same['pass'] and len(same['files'])==8
gates={}
for label in ['null-300','null-450','e1b-v1-diag','e1b-v2-diag']:
    d=read(OUT/('AB-cd9-'+label+'.json.gz'))
    assert d['counts']=={'harness':4,'headline':6}
    gates[label]=len(d['gateWorse'])
assert gates['e1b-v1-diag']>0 and gates['e1b-v2-diag']>0
setup=E/'null-300-setup-error'
setup_abort={'startedJobs':len(list(setup.rglob('*.run.json'))),'completedRaw':len(list(setup.glob('matrix-*/*.json.gz')))+len(list(setup.glob('harness/*.json.gz')))}
assert setup_abort['completedRaw']==0
null_changes={}
base_manifest=read(OUT/'base-repro/source-manifest.json')['files']
for seconds in [300,450]:
    manifest=read(OUT/f'null-{seconds}/source-manifest.json')['files']
    changed=[p for p,sha in manifest.items() if base_manifest.get(p)!=sha]
    assert changed==['js/traffic.js']
    null_changes[str(seconds)]=changed
tests={}
for label in ['base','v1','v2','final']:
    tests[label],s=tap(label)
    expected={'base':(2,2,0,0),'v1':(4,0,0,0),'v2':(3,0,0,1),'final':(2,0,2,0)}[label]
    assert tuple(tests[label][k] for k in ['pass','fail','skipped','todo'])==expected
    if label=='base':
        assert re.search(r'^not ok \d+ - E1b \(a\):',s,re.M)
        assert re.search(r'^not ok \d+ - E1b \(b\):',s,re.M)
    if label in ['base','final']:
        assert re.search(r'^ok \d+ - E1b \(c\):',s,re.M)
        assert re.search(r'^ok \d+ - E1b \(d\):',s,re.M)
base=read(OUT/'tests/e1b-base-all.json');strict=read(OUT/'tests/e1b-final-strict.json')
assert base['complete'] and strict['complete'] and strict['counts']['fail']==0
records=[r for r in base['records'] if Path(r['file']).name.startswith('traffic')]
paths={r['file'] for r in records}
old={**base,'records':records,'failures':[s for s in base['failures'] if s.split(' :: ')[0] in paths],
     'counts':{k:sum(r['counts'][k] for r in records) for k in base['counts']}}
comparison=compare_runs(old,strict)
assert comparison['pass']
required=['traffic_cd9_court.test.mjs','traffic_cd10_wait_clock.test.mjs','traffic_cd11_shape.test.mjs','traffic_cd9_signals.test.mjs']
green=[r for r in strict['records'] if Path(r['file']).name in required]
assert len(green)==len(required) and all(r['exit']==0 and r['counts']['fail']==0 for r in green)
assert subprocess.run(['git','diff','--quiet',BASE,'--','js'],cwd=ROOT).returncode==0
result={'verdict':'NO-GO','runtimeEqualsBase':True,'gateWorse':gates,'sidecar':counts,'TAP':tests,
        'strictComparison':comparison,'nullSetupAbort':setup_abort,'nullChangedFiles':null_changes,
        'requiredTests':[{k:r[k] for k in ['file','exit','counts']} for r in green]}
save(E/'validation.json',result)
print(json.dumps(result,ensure_ascii=False))
