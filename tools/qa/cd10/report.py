"""Generate CD10's review notebook from raw-derived summaries and retained runs."""
from common import *
from analyze import summary,compare,tests
from traffic_cd9_analyze import read,key
from traffic_cd9_report import table,fmt,counts,joint_counts
from traffic_cd5_report import NAMES
import argparse,subprocess,json
from datetime import datetime,timezone
p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('--draft',action='store_true');a=p.parse_args()
baselines={name:read(OUT/name/'summary.json.gz') for name in ['live','cd8','cd9']}
candidate=summary(a.label);ab={name:compare(value,candidate) for name,value in baselines.items()}
source_manifest=read(OUT/a.label/'source-manifest.json')
ledger=read(OUT/'pieces.json') if (OUT/'pieces.json').exists() else []
output=['# TRAFFIC-CD10 report',f'Generated {datetime.now(timezone.utc).isoformat()} by `tools/qa/cd10/report.py {a.label}`. '+('DRAFT; incomplete gates remain pending.' if a.draft else 'Final composition.'),
 f'Measured source: `{a.label}`, selected at `{source_manifest.get("revision",source_manifest.get("commit","see source manifest"))}`. Completed headline cells: {len(candidate["headline"])}/36; harness cells: {len(candidate["harness"])}/54. No worsening is excused as noise. CD9 is the floor; CD8 and live are reported independently.',
 '## Baseline reproduction']
r=read(OUT/'analysis/base-reproduction.json')
output+=[table(['Replay file','All deterministic observations equal'],[[x['file'],x['equal']] for x in r['files']]),
 'Excluded fields are only source provenance and measured wall/CPU timings: '+', '.join(r['excludedProvenanceAndTiming'])+'. The current imported input is '+BASE[:8]+'. A separate CD9 source copy matches every attached JavaScript hash except the documented host stop-bar roadnet.js change. The attached CD9 matrix is used after exact reproduction.',
 '## Continuation provenance',
 'This continuation received a flattened root commit, without the previous host commit objects or raw CD10 evidence. The historical draft is retained separately in evidence/continuation/inherited-report.md; its rejected attempts are recorded in KNOWLEDGE.md. All acceptance numbers below come from fresh raw outputs in this container. Earlier rejected work was not reapplied, except the explicitly requested three-seed authored-T remeasurement.',
 ]
provenance=OUT/'analysis/provenance.json'
if provenance.exists():
 historical=read(provenance)
 output += [table(['Earlier piece','Historical commit','Historical disposition','Historical revert'],[[r['name'],r['commit'],r['status'],r['revert']] for r in historical['historicalPieces']]),
 'These historical rows document the interrupted run only. Its raw A/B files were not imported, so their numbers are not promoted into this continuation’s acceptance. The archived draft preserves the original claims for host-side comparison.']
output+=['## Piece ledger']
rows=[]
for item in ledger:
 label=item.get('label');detail='';coverage='';bad='';means=''
 if label and (OUT/label).exists():
  data=summary(label);result=compare(baselines['cd9'],data)
  coverage=f'{len(data["headline"])}/{len(data["harness"])}';bad=len(result['gateWorse']);means=len(result['DMeanFailures'])
  detail='; '.join(f'{x["cell"]} {x["metric"]} {fmt(x["before"])}→{fmt(x["after"])}' for x in result['gateWorse'])
 rows.append([item['name'],item['commit'],item['status'],item.get('revert',''),coverage,bad,means,item.get('note','')+(' '+detail if detail else '')])
output+=[table(['Piece','Commit','Disposition','Revert','Headline/harness','Hard worsening observations','Failed D means','Evidence and scope'],rows),
 'Every probe is compared against CD9. D-only single-seed results are filters, never final verdicts. Per-seed probe deltas and three-seed means follow. A physical repair may pass its focused regression and still be reverted for a measured retention failure.']
for item in ledger:
 label=item.get('label');path=OUT/f'AB-cd9-{label}.json.gz'
 if not label or not path.exists():continue
 d=read(path);changes=[c for c in d['changes'] if c['kind']=='headline' and c['metric'].startswith('D.')]
 stationary=[c for c in d['changes'] if c['metric'] in ['max','episodes','lock.max','lock.episodes','lock.cycleSamples']]
 if stationary:
  output += [f'### {item["name"]}: stationary observations',table(['Matrix','Cell','Metric','CD9','Probe','Worse'],[[c['kind'],c['cell'],c['metric'],c['before'],c['after'],c['worse']] for c in stationary])]
 if changes:
  output += [f'### {item["name"]}: seed probes',table(['Cell (minutes,tier,seed,area)','Metric','CD9','Probe','Worse'],[[c['cell'],c['metric'],c['before'],c['after'],c['worse']] for c in changes])]
 if d['DMeans']:
  changed=[r for r in d['DMeans'] if abs(r['before']-r['after'])>1e-7]
  output += [f'### {item["name"]}: three-seed D means',table(['Minutes','Tier','Area','Metric','CD9 mean','Probe mean','Gate'],[[r['minutes'],r['tier'],NAMES[r['area']],r['metric'],r['before'],r['after'],r['passGate']] for r in changed])]
output+=['## Harness: live / CD8 / CD9 / CD10',
 'Each cell uses the original30-minute plan and seeded longitudinal observer. Each slash-separated field is live/CD8/CD9/CD10. Episode counts are those exceeding120s.']
maps={name:{key('harness',r):r for r in value['harness']} for name,value in {**baselines,'cd10':candidate}.items()};rows=[]
for k,old in sorted(maps['cd9'].items()):
 values=[maps[n].get(k,{}) for n in ['live','cd8','cd9','cd10']]
 rows.append([f'T{k[0]} b{k[1]}',old['center'],' / '.join(fmt(r.get('max')) for r in values),' / '.join(fmt(r.get('episodes')) for r in values),values[-1].get('cycleSamples'),values[-1].get('safety')])
output+=[table(['Cell','Centre','Maximum stationary seconds L/8/9/10','Episodes L/8/9/10','CD10 cycles','CD10 overlap'],rows), '## Headline: CD9 / CD10']
old={key('headline',r):r for r in baselines['cd9']['headline']};new={key('headline',r):r for r in candidate['headline']};rows=[]
for k,x in sorted(old.items()):
 y=new.get(k,{});rows.append([k[0],k[1],k[2],NAMES[k[3]],' / '.join(fmt(r.get('lock',{}).get('max')) for r in [x,y]),' / '.join(fmt(r.get('lock',{}).get('episodes')) for r in [x,y]),' / '.join(fmt(r.get('lock',{}).get('cycleSamples')) for r in [x,y]),max(y.get('safety',{}).values(),default=None)])
output+=[table(['Minutes','Tier','Seed','Area','Max seconds9/10','Episodes9/10','Cycle samples9/10','CD10 safety maximum'],rows),
 '## D means (three seeds)',table(['Minutes','Tier','Area','Metric','CD9','CD10','Within10%'],[[r['minutes'],r['tier'],NAMES[r['area']],r['metric'],r['before'],r['after'],r['passGate']] for r in ab['cd9']['DMeans']]),
 '## Player-visible comparisons']
rows=[]
for kind in ['harness','headline']:
 for name,b in baselines.items():
  for metric in ['max','episodes']:rows.append([kind,name,metric,*counts(b,candidate,kind,metric)])
  rows.append([kind,name,'max + episodes',*joint_counts(b,candidate,kind)])
output+=[table(['Matrix','Baseline','Metric','Better','Equal','Worse','Unavailable'],rows),
 'A joint cell is worse if either maximum or episode count increases; a maximum-only gain cannot hide an episode regression.', '## Target thresholds']
rows=[]
for k in [(1,10),(1,22),(3,9),(3,7),(1,13),(3,13)]:
 live=maps['live'][k];r=maps['cd10'].get(k);limit=max(120,live['max'])
 rows.append([f'T{k[0]} b{k[1]}',limit,live['episodes'],r['max'] if r else None,r['episodes'] if r else None,bool(r and r['max']<=limit+1e-7 and r['episodes']<=live['episodes'])])
output += [table(['Target','Live maximum limit','Live episode limit','CD10 maximum','CD10 episodes','Met'],rows),'## Frame cost']
perf_paths=list(OUT.glob('*/perf/summary.json.gz'))
if not perf_paths:output+=['Pending quiet CPU cohorts; no performance claim.']
for path in sorted(perf_paths):
 cohort=read(path);output += [f'### {path.parent.parent.name}',table(['Tier','Pairs','Pooled mean paired delta %','Pooled median paired delta %','Within5%'],[[r['tier'],r['pairs'],100*(r['meanRatio']-1),100*(r['medianRatio']-1),r['pass']] for r in cohort]),table(['Tier','Pairs','Area','Before CPU us/step','After CPU us/step','Mean paired delta %','Median paired delta %','All sampled state hashes equal'],[[r['tier'],r['pairs'],NAMES[i],1000*area['beforeMeanMs'],1000*area['afterMeanMs'],100*(area['meanRatio']-1),100*(area['medianRatio']-1),area['allStateHashesEqual']] for r in cohort for i,area in enumerate(r['areas'])])]
 pairs=read(path.parent/'pairs.json.gz');output += [table(['Tier','Pair','Order','Per-area CPU ratios'],[[r['tier'],r['pair'],r['order'],[round(v['ratio'],6) for v in r['areas']]] for r in pairs])]
output+=['Protocols are declared before each cohort; every pair is kept. CPU timing covers update() only. Hash construction is outside timing. Acceptance uses the final selected source and the unchanged CD9 pooled per-tier5% gate. Per-area increases remain reported independently; they are not hidden by that aggregate.', '## Boot cost']
boot=OUT/'analysis/boot.json.gz'
if boot.exists():
 b=read(boot);output+=[table(['Profile','Before wall ms','After wall ms','Before peak heap MiB','After peak heap MiB','Runs each','Output equal'],b['rows']),
  f'Isolated boot sources: `{b["protocol"]["before"]}` → `{b["protocol"]["after"]}`. '+b['protocol']['profileNote']+' Heap is the observed high-water mark at stage/GC boundaries, not a claim of reduced peak allocation.']
else:output+=['Pending cold-boot measurements.']
display=OUT/'analysis/oneway-display.json.gz'
if display.exists():
 x=read(display);output+=['## One-way marking audit',table(['Changed signal entries','Control coordinates equal','Poles equal','Triangle totals equal'],[[len(x['changed']),x['controlsEqual'],x['polesEqual'],x['trianglesEqual']]]),
 table(['Invariant','Before SHA256','After SHA256'],[[k,x['before']['hashes'][k],x['after']['hashes'][k]] for k in ['controls','poles']]),
 table(['Entry ref','Former yellow-centre flag','New flag','Before left edge m','After left edge m'],[[r['before']['ref'],r['before']['yellowCentre'],r['after']['yellowCentre'],r['before']['left'],r['after']['left']] for r in x['changed']])]
 cityx=OUT/'analysis/cityx-oneway.json'
 if cityx.exists():
  x=read(cityx);output += [table(['Verified unchanged extension meshes','Core triangles before','Core triangles after','Missing core triangles'],[[x['verifiedMeshes'],x['before']['coreTrianglesRetained'],x['after']['coreTrianglesRetained'],x['after']['missingCoreTriangles']]])]
geometry=OUT/'analysis/exit-geometry-final.json.gz'
if geometry.exists():
 x=read(geometry);output+=['## Physical exit geometry audit',table(['Observation','Count'],x['counts'].items()),
 'The audit records the actual body sweep, extended along its committed final lane to the downstream zebra, against both physical and formerly selected crossing segments. The earlier cache-only audit ended before some downstream zebras and cannot prove their absence. An old crossing that also intersects a route cannot be dismissed merely because its arm object differs. Source-only probes remain rejected unless their focused and retention gates pass.']
output+=['## Motion']
mp=OUT/'analysis/motion.json.gz'
if mp.exists():
 motion=read(mp);output += [table(['Seed','Bike samples','Base exact negative','CD10 exact negative','Base material negative','CD10 material negative','State hash samples','All hashes equal','Max render lag m','p99 render lag m'],[[r['seed'],r['before']['bike']['samples'],r['before']['bike']['negative'],r['after']['bike']['negative'],r['before']['bike']['material'],r['after']['bike']['material'],r['hashSamples'],r['allHashesEqual'],r['lag']['max'],r['lag']['p99']] for r in motion]),
 'Centre T3,120s,10Hz, displacement>0.05m. Exact count uses displacement·drawn-forward<0; material uses<-0.00001m. Draw matrices are Float32; the original double-precision physical counts are preserved separately. Maximum lag is over both vehicle types. Host visual review is still needed; this container has no Chrome or GPU.']
 output += [table(['Seed','Consecutive-frame bike samples','Consecutive-frame exact negatives','Consecutive-frame material negatives'],[[r['seed'],r['framesAfter']['bike']['samples'],r['framesAfter']['bike']['negative'],r['framesAfter']['bike']['material']] for r in motion])]
for queue in sorted((OUT/'analysis').glob('walk-queues*.json.gz')):
 q=read(queue);output+=['### Walker-replan queue measurement: '+q.get('label','p01-p04'),table(['Area','Base waiter-seconds','Probe waiter-seconds'],[[NAMES[r['area']],r['beforeWaiterSeconds'],r['afterWaiterSeconds']] for r in q['areas']]),'The read-only sidecar also records every crossing separately. A lower total queue demand alone does not establish per-cell vehicle retention.']
output+=['## Tests: actual base versus final']
focused=OUT/'analysis/focused-tests.json'
if focused.exists():
 output += [table(['Kept repair','Focused base tests / failures','Focused candidate tests / failures'],[[r['piece'],f'{r["base"]["counts"]["tests"]} / {r["base"]["counts"]["fail"]}',f'{r["candidate"]["counts"]["tests"]} / {r["candidate"]["counts"]["fail"]}'] for r in read(focused)])]
rows=[]
for label in [BASE_TESTS,a.label+'-strict',a.label+'-all']:
 path=OUT/'tests'/f'{label}.json'
 if path.exists():
  d=read(path);rows.append([label,d['complete'],d['completed'],*[d['counts'][k] for k in ['tests','pass','fail','skipped']]])
output+=[table(['Run','Complete','Files','Tests','Pass','Fail','Skipped'],rows)]
final=OUT/'tests'/f'{a.label}-all.json'
if final.exists():
 d=tests(BASE_TESTS,a.label+'-all');output += [table(['Failure comparison','Count'],[[k,len(d[k])] for k in ['new','inherited','resolved','missingBaseFiles']]),table(['Inherited failure name'],[[v] for v in d['inherited']])]
 if d['new']:output += [table(['New failure name — blocks GO'],[[v] for v in d['new']])]
else:output+=[f'Final whole-suite comparison is pending. The selected base failure list is evidence/tests/{BASE_TESTS}.json; there is no fixed exception list.']
output+=['The earlier base-all run used the complete reconstructed CD9 tree but lacked its own Git metadata, so its traffic CLI smoke failed at revision lookup. The selected base-git-all run repeats the whole suite after creating an independent local baseline commit. Earlier raw logs remain retained; no runtime or assertions changed for this environment correction.']
causes=OUT/'analysis/target-classification.json.gz'
if causes.exists():
 raw=read(causes);output+=['## Remaining-target first causes',
 'Classification reads the attached CD9 episodes and CD8 simultaneous first-cause chains before target edits. No timeout or retirement is counted as a physical path repair.',
 table(['T3 bubble','CD9 maximum seconds','Episodes over120s','CD8 episode classes','Largest first-cause chain'],
 [[bubble,row['max'],row['episodesOver120'],row['cd8Classes'],[(v['id'],v['edge'],v['dir'],v.get('hold'),v.get('waits')) for v in row['cd8Largest'][0]['firstTrace']['vehicles']]] for bubble,row in raw.items()])]
output+=['## Acceptance and still open']
accept=OUT/a.label/'acceptance.json.gz'
if accept.exists():
 d=read(accept)
 current=d.get('cellInputs')==candidate['inputs'] and bool(d.get('inputs')) and all(Path(p).exists() and digest(Path(p))==h for p,h in d.get('inputs',{}).items())
 if not current and not a.draft:raise SystemExit('Acceptance inputs changed; rerun audit.py before the final report.')
 if not current:d={**d,'pass':False};output+=['Acceptance inputs changed; this draft cannot certify a final result.']
 output+=[table(['Gate','Pass'],d['checks'].items())]
else:d={'pass':False};output+=['Acceptance audit pending.']
open_file=OUT/'still-open.json'
if open_file.exists():output+=['\n'.join('- '+v for v in read(open_file))]
else:output+=['- P0-1 through P0-4 still require a retained repair passing all gates.\n- Medium items and requested live-threshold targets remain unvalidated.\n- Final CPU, full matrix, whole tests and host screenshots remain pending.']
failed=[k for k,v in d.get('checks',{}).items() if not v]
reason='fewer than two Priority 0 defects fixed' if failed==['atLeastTwoP0'] else ', '.join(failed) or 'validation remains incomplete'
status='STATUS: GO' if d['pass'] and not a.draft else 'STATUS: NO-GO: '+reason
output.insert(2,status)
output+=['## Evidence and reproduction',
 'Raw per-cell gzip, source manifests/patches, rejected probes, motion hashes, CPU/boot pairs and test logs are under /work/evidence. Continuation repairs have individual format-patch exports under pieces/. The inherited pose/idle exports are explicitly reconstructed ordinary diffs because their original commit objects were not imported. The complete continuation series is exported separately. The observer, plan, seeds and js/mapdata.js remain protected. No dependency installation, browser run, push or history rewriting is used.',
 status]
path=ROOT/'docs/TRAFFIC-CD10_REPORT.md';path.write_text('\n\n'.join(output)+'\n');save(OUT/'analysis/report-inputs.json',{'label':a.label,'raw':candidate['inputs'],'ledger':ledger});print(path)
