"""Finalize a complete measured composition; never promote a failed CPU cohort."""
from common import *
from analyze import summary,compare,tests
from traffic_cd9_analyze import read,key
import argparse

p=argparse.ArgumentParser();p.add_argument('label');a=p.parse_args()
root=OUT/a.label
assert (root/'full-complete.json').exists() and (root/'perf/complete.json').exists(),'finish the declared matrix and CPU cohort first'
perf=read(root/'perf/summary.json.gz')
assert {r['tier'] for r in perf}=={1,2} and all(r['pass'] and r['pairs']>=(8 if r['tier']==2 else 4) and all(x['allStateHashesEqual'] for x in r['areas']) for r in perf),'CPU cost or sampled state gate failed'
data=summary(a.label);base=read(OUT/'cd9/summary.json.gz');ab=compare(base,data)
assert len(data['headline'])==36 and len(data['harness'])==54 and not ab['gateWorse'] and not ab['DMeanFailures'],'flow retention failed'
assert tests(BASE_TESTS,a.label+'-all')['pass'],'new whole-suite failure or incomplete coverage'
assert all(r['pass'] for r in read(OUT/'analysis/focused-tests.json')),'focused baseline/candidate regressions incomplete'
assert all(r[-1] and r[-2]>=5 for r in read(OUT/'analysis/boot.json.gz')['rows']),'boot output equivalence incomplete'
display=read(OUT/'analysis/oneway-display.json.gz')
assert all(display[k] for k in ['controlsEqual','polesEqual','trianglesEqual']),'display invariants failed'
assert read(OUT/'analysis/cityx-oneway.json')['verifiedMeshes']==223,'CITYX extension verification incomplete'

ledger=read(OUT/'pieces.json')
kept={'p05','m03-boot','m02-clock','p05-exact','m05-display'}
for row in ledger:
    if row.get('label') in kept or row['name']=='Stopped walker idle animation (inherited)':
        row['status']='kept'
        row['finalValidation']=a.label
        row['note']=row.get('note','').replace('Final CPU pending.','Final selected-source CPU passes.').replace('Full final retention pending.','Full final retention passes.').replace('Final simulation hash pending.','Final sampled simulation hashes match CD9.')
        validation=' Final composition retains every CD9 headline/harness observation, passes the declared CPU cohort and adds no whole-suite failure.'
        if validation not in row['note']:row['note']+=validation
    if row['commit']=='source-only pending probe':row['commit']='source snapshot '+row['label']
save(OUT/'pieces.json',ledger)

live={key('harness',r):r for r in read(OUT/'live/summary.json.gz')['harness']}
now={key('harness',r):r for r in data['harness']}
unmet=[]
for cell in [(1,10),(1,22),(3,9),(3,7)]:
    before,after=live[cell],now[cell]
    if after['max']>max(120,before['max']) or after['episodes']>before['episodes']:
        unmet.append(f'T{cell[0]} b{cell[1]}: {after["max"]:g}s/{after["episodes"]} episodes; live threshold {max(120,before["max"]):g}s/{before["episodes"]}')
open_items=[
    'P0-1: the single-phase crossing at (-211,116) can still freeze. Waiting walkers now idle, but the movement defect remains open after rejected bounded-return and crossing proposals.',
    'P0-2: stale junction ownership remains. Margin agreement and whole-body off-route release proposals failed b25 retention.',
    'P0-3: directional exit-arm selection remains. The graph/swept-lane audit is retained; all physical-exit exclusion proposals failed headline retention.',
    'P0-4: walkers still enter the vehicle replan. Independent pavement routing and corner timeouts failed headline retention; queue reductions were not monotonic across areas.',
    'Ref42 admission still stops at its previous position. Both the broad member-mouth and ref42-only proposals failed retention; the kept full-width white-road stop is display-only.',
    'Unsignalised Phố Ga courts retain the previous one-cycle timeout. The old edge clock is cleared, but both shorter deadlines failed b13 retention.',
    *unmet,
    'Cold boot has no demonstrated consistent peak-heap reduction; measurements are Node cold-process results, with both requested cohorts recording their actual TIER1/LITE flags.',
    'Host screenshots remain to be taken at (-211,116), Phố Ga (684,13), and ref42/(-33.6,165.2). Review drawn-pose lag and one-way paint there; no browser or GPU is available in this container.'
]
for cohort in perf:
    for area in cohort['areas']:
        if area['meanRatio']>1.05:
            open_items.append(f'TIER{cohort["tier"]} area {area["center"]} CPU mean increases {100*(area["meanRatio"]-1):.2f}% (median {100*(area["medianRatio"]-1):.2f}%). The unchanged pooled tier gate passes, but this local cost increase remains an explicit limitation.')
save(OUT/'still-open.json',open_items)
subprocess.run([sys.executable,str(ROOT/'tools/qa/cd10/export_sources.py')],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
subprocess.run([sys.executable,str(ROOT/'tools/qa/cd10/audit.py'),a.label],cwd=ROOT,check=True)
verdict=read(root/'acceptance.json.gz');unexpected=[k for k,v in verdict['checks'].items() if not v and k!='atLeastTwoP0']
assert not unexpected,unexpected
subprocess.run([sys.executable,str(ROOT/'tools/qa/cd10/report.py'),a.label],cwd=ROOT,check=True)
save(OUT/'analysis/conclusion.json',{'label':a.label,'checks':verdict['checks'],'fixedPriority0':verdict['details']['fixedPriority0'],'unmetLiveTargets':unmet,'cpu':perf})
print({'label':a.label,'pass':verdict['pass'],'fixedPriority0':verdict['details']['fixedPriority0'],'unmetLiveTargets':len(unmet)})
