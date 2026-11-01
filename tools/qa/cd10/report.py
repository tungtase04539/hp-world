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
ledger=read(OUT/'pieces.json') if (OUT/'pieces.json').exists() else []
output=['# TRAFFIC-CD10 report',f'Generated {datetime.now(timezone.utc).isoformat()} by `tools/qa/cd10/report.py {a.label}`. '+('DRAFT; incomplete gates remain pending.' if a.draft else 'Final composition.'),
 f'Measured source: `{a.label}`. Completed headline cells: {len(candidate["headline"])}/36; harness cells: {len(candidate["harness"])}/54. No worsening is excused as noise. CD9 is the floor; CD8 and live are reported independently.',
 '## Baseline reproduction']
r=read(OUT/'analysis/base-reproduction.json')
output+=[table(['Replay file','All deterministic observations equal'],[[x['file'],x['equal']] for x in r['files']]),
 'Excluded fields are only source provenance and measured wall/CPU timings: '+', '.join(r['excludedProvenanceAndTiming'])+'. The input is local commit5e9da24, supplied as host32ce237c. The attached CD9 matrix is used without re-running its full base.',
 '## Piece ledger']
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
 cohort=read(path);output += [f'### {path.parent.parent.name}',table(['Tier','Pairs','Area','Mean paired delta %','Median paired delta %','All sampled state hashes equal'],[[r['tier'],r['pairs'],NAMES[i],100*(area['meanRatio']-1),100*(area['medianRatio']-1),area['allStateHashesEqual']] for r in cohort for i,area in enumerate(r['areas'])])]
 pairs=read(path.parent/'pairs.json.gz');output += [table(['Tier','Pair','Order','Per-area CPU ratios'],[[r['tier'],r['pair'],r['order'],[round(v['ratio'],6) for v in r['areas']]] for r in pairs])]
output+=['Protocols are declared before each cohort; every pair is kept. CPU timing covers update() only. Hash construction is outside timing. Acceptance uses the final selected source, not an exploratory short cohort.', '## Boot cost']
boot=OUT/'analysis/boot.json.gz'
if boot.exists():output+=[table(['Profile','Before wall ms','After wall ms','Before peak heap MiB','After peak heap MiB','Runs each','Output equal'],read(boot)['rows'])]
else:output+=['Pending cold-boot measurements.']
output+=['## Motion']
mp=OUT/'analysis/motion.json.gz'
if mp.exists():
 motion=read(mp);output += [table(['Seed','Bike samples','Base exact negative','CD10 exact negative','Base material negative','CD10 material negative','State hash samples','All hashes equal','Max render lag m','p99 render lag m'],[[r['seed'],r['before']['bike']['samples'],r['before']['bike']['negative'],r['after']['bike']['negative'],r['before']['bike']['material'],r['after']['bike']['material'],r['hashSamples'],r['allHashesEqual'],r['lag']['max'],r['lag']['p99']] for r in motion]),
 'Centre T3,120s,10Hz, displacement>0.05m. Exact count uses displacement·drawn-forward<0; material uses<-0.00001m. Draw matrices are Float32; the original double-precision physical counts are preserved separately. Maximum lag is over both vehicle types. Host visual review is still needed; this container has no Chrome or GPU.']
for queue in sorted((OUT/'analysis').glob('walk-queues*.json.gz')):
 q=read(queue);output+=['### Walker-replan queue measurement: '+q.get('label','p01-p04'),table(['Area','Base waiter-seconds','Probe waiter-seconds'],[[NAMES[r['area']],r['beforeWaiterSeconds'],r['afterWaiterSeconds']] for r in q['areas']]),'The read-only sidecar also records every crossing separately. A lower total queue demand alone does not establish per-cell vehicle retention.']
output+=['## Tests: actual base versus final']
rows=[]
for label in ['base-all',a.label+'-strict',a.label+'-all']:
 path=OUT/'tests'/f'{label}.json'
 if path.exists():
  d=read(path);rows.append([label,d['complete'],d['completed'],*[d['counts'][k] for k in ['tests','pass','fail','skipped']]])
output+=[table(['Run','Complete','Files','Tests','Pass','Fail','Skipped'],rows)]
final=OUT/'tests'/f'{a.label}-all.json'
if final.exists():
 d=tests('base-all',a.label+'-all');output += [table(['Failure comparison','Count'],[[k,len(d[k])] for k in ['new','inherited','resolved']]),table(['Inherited failure name'],[[v] for v in d['inherited']])]
 if d['new']:output += [table(['New failure name — blocks GO'],[[v] for v in d['new']])]
else:output+=['Final whole-suite comparison is pending. The base failure list is retained under evidence/tests/base-all.json; there is no fixed exception list.']
causes=OUT/'analysis/target-classification.json.gz'
if causes.exists():
 raw=read(causes);output+=['## Remaining-target first causes',
 'Classification reads the attached CD9 episodes and CD8 simultaneous first-cause chains before target edits. No timeout or retirement is counted as a physical path repair.',
 table(['T3 bubble','CD9 maximum seconds','Episodes over120s','CD8 episode classes','Largest first-cause chain'],
 [[bubble,row['max'],row['episodesOver120'],row['cd8Classes'],[(v['id'],v['edge'],v['dir'],v.get('hold'),v.get('waits')) for v in row['cd8Largest'][0]['firstTrace']['vehicles']]] for bubble,row in raw.items()])]
output+=['## Acceptance and still open']
accept=OUT/a.label/'acceptance.json.gz'
if accept.exists():
 d=read(accept);output+=[table(['Gate','Pass'],d['checks'].items())]
else:d={'pass':False};output+=['Acceptance audit pending.']
open_file=OUT/'still-open.json'
if open_file.exists():output+=['\n'.join('- '+v for v in read(open_file))]
else:output+=['- P0-1 through P0-4 still require a retained repair passing all gates.\n- Medium items and requested live-threshold targets remain unvalidated.\n- Final CPU, full matrix, whole tests and host screenshots remain pending.']
output+=['## Evidence and reproduction',
 'Raw per-cell gzip, source manifests/patches, rejected probes, motion hashes, CPU/boot pairs and test logs are under /work/evidence. Each retained repair has an individual format-patch export under pieces/. The observer, plan, seeds and js/mapdata.js remain protected. No dependency installation, browser run, push or history rewriting is used.',
 'STATUS: GO' if d['pass'] and not a.draft else 'STATUS: NO-GO: validation or required Priority 0 retention remains incomplete']
path=ROOT/'docs/TRAFFIC-CD10_REPORT.md';path.write_text('\n\n'.join(output)+'\n');save(OUT/'analysis/report-inputs.json',{'label':a.label,'raw':candidate['inputs'],'ledger':ledger});print(path)
