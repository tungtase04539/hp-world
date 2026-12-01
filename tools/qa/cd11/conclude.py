"""Finalize only a fully measured selection; fewer than two P0 stays NO-GO."""
# Resolve the sibling reporter before shared adds the older CD10 helper path.
from report import generate
from shared import *
from bindings import inspect
from traffic_cd5_report import NAMES
import argparse
p=argparse.ArgumentParser(description=__doc__);p.add_argument('label');a=p.parse_args()
assert (OUT/a.label/'measurement-pipeline-complete.json').exists(),'finish the declared measurements first'
data=summary(a.label)
assert len(data['harness'])==54 and len(data['headline'])==36
for reference in ['cd8','cd9']:
    ab=compare(read(OUT/reference/'summary.json.gz'),data)
    assert not ab['gateWorse'] and not ab['DMeanFailures'],(reference,ab['gateWorse'],ab['DMeanFailures'])
assert tests(BASE_TESTS,a.label+'-all')['pass'],'new failure or incomplete base coverage'
strict=read(OUT/'tests'/f'{a.label}-strict.json');assert strict['complete'] and not strict['failures']
perf=read(OUT/a.label/'perf/summary.json.gz')
assert {r['tier'] for r in perf}=={1,2} and all(r['pairs']>=4 and r['pass'] for r in perf)
checks,details,inputs=inspect(a.label);assert all(checks.values()),checks
review=read(OUT/'cd11-review.json');assert review['finalLabel']==a.label
for piece in review['pieces']:
    if piece.get('label')=='p05-shape':
        pair=piece['focused'];x,y=[read(OUT/'focused'/(pair[k]+'.json')) for k in ['base','candidate']]
        assert x['complete'] and y['complete'] and x['failed'] and y['exit']==0 and set(x['failed'])<=set(y['passed'])
        piece['status']='kept';piece['finalValidation']=a.label
        piece['notes']='The corrected hidden-layout regression is red on input and green on the isolated repair. The final composition retains all flow, safety, drawn-motion and sampled CPU state checks, and introduces no whole-suite failure.'
    if piece['name'].startswith('P0-5 inherited'):
        piece['proof']='analysis/cd11-motion.json.gz'
        piece['notes']='The final selected-source display counterfactual preserves sampled physical state and has no drawn or consecutive-frame bike backwards step. The final CPU cohorts pass.'
local_costs=[f'TIER{r["tier"]} {NAMES[i]}' for r in perf for i,x in enumerate(r['areas']) if x['meanRatio']>1.05]
review['open']=[s for s in review['open'] if not s.startswith('Local CPU cost increases remain')]
if local_costs:review['open'].append('Local CPU cost increases remain at '+', '.join(local_costs)+'. The pooled tier gates pass; every per-area pair and delta remains visible above.')
save(OUT/'cd11-review.json',review)
generate(a.label)
acceptance=read(OUT/a.label/'acceptance.json.gz')
unexpected=[k for k,v in acceptance['checks'].items() if not v and k!='atLeastTwoP0']
assert not unexpected,unexpected
assert not acceptance['checks']['atLeastTwoP0'],'reassess the final conclusion if another P0 is genuinely fixed'
whole=read(OUT/'tests'/f'{a.label}-all.json')['counts']
ratios={r['tier']:100*(r['meanRatio']-1) for r in perf}
note=(f'\n- **2026-11-04 TRAFFIC-CD11 final result — NO-GO:** Final 54 harness / 36 headline cells retain every CD9 scalar; '
      f'safety 0 and all three-seed D means pass. Strict traffic {strict["counts"]["pass"]}/{strict["counts"]["tests"]}; '
      f'whole suite {whole["pass"]} passes / {whole["fail"]} inherited failures / {whole["skipped"]} skips, 0 new failures. '
      f'Quiet final TIER 1/TIER 2 pooled CPU changes are {ratios[1]:+.4f}%/{ratios[2]:+.4f}% versus reconstructed CD9, '
      'with identical sampled state hashes. Keep only the predeclared hot-field product repair plus QA/reporting changes. '
      'All rejected movement/bridge repairs, body probes and real revert commits remain in evidence. Only inherited P0-5 is fixed, '
      'so the required two-P0 gate fails. The complete report carries per-area CPU limitations, cold boot and drawn-motion proof.\n')
knowledge=ROOT/'KNOWLEDGE.md'
if note not in knowledge.read_text():knowledge.write_text(knowledge.read_text()+note)
save(OUT/'analysis/conclusion.json',{'label':a.label,'checks':acceptance['checks'],'fixedPriority0':acceptance['fixedPriority0'],
     'wholeTests':whole,'strictTests':strict['counts'],'cpu':perf,'localCostIncreases':local_costs,'verdict':acceptance['verdict']})
print({'label':a.label,'verdict':acceptance['verdict'],'CPUPercent':ratios,'wholeTests':whole})
