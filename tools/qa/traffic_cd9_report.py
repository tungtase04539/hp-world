"""Generate the reviewable CD9 notebook exclusively from raw-derived summaries."""
from pathlib import Path
import argparse,collections,gzip,json,subprocess,re
from datetime import datetime,timezone
from traffic_cd9_run import ROOT,OUT,save
from traffic_cd9_analyze import read,summary,compare,key
from traffic_cd5_report import METRICS,NAMES

def fmt(x):
    if x is None:return 'pending'
    if isinstance(x,float):return f'{x:.2f}'
    return str(x).replace('|','/').replace('\n',' ')
def table(headers,rows):
    return '\n'.join(['| '+' | '.join(headers)+' |','| '+' | '.join(['---']*len(headers))+' |']+['| '+' | '.join(map(fmt,r))+' |' for r in rows])
def counts(before,after,kind,metric):
    a={key(kind,r):r for r in before[kind]};result=[0,0,0,0]
    result[3]=len(a.keys()-{key(kind,r) for r in after[kind]})
    for r in after[kind]:
        old=a.get(key(kind,r))
        x=old.get(metric) if old and kind=='harness' else old.get('lock',{}).get(metric) if old else None
        y=r.get(metric) if kind=='harness' else r.get('lock',{}).get(metric)
        if x is None or y is None:result[3]+=1
        elif abs(x-y)<1e-7:result[1]+=1
        elif y<x:result[0]+=1
        else:result[2]+=1
    return result

def joint_counts(before,after,kind):
    old={key(kind,r):r for r in before[kind]};result=[0,0,0,0]
    result[3]=len(old.keys()-{key(kind,r) for r in after[kind]})
    for r in after[kind]:
        b=old.get(key(kind,r));a=r if kind=='harness' else r.get('lock')
        b=b if kind=='harness' else b.get('lock') if b else None
        if not a or not b:result[3]+=1;continue
        delta=[a[m]-b[m] for m in ['max','episodes']]
        result[2 if any(d>1e-7 for d in delta) else 0 if any(d < -1e-7 for d in delta) else 1]+=1
    return result

def test_evidence(label):
    rows=[]
    for name in ['base-all',label+'-all-before-cityx',label+'-strict',label+'-all']:
        path=OUT/'tests'/f'{name}.json'
        if path.exists():
            d=read(path);c=d['counts'];rows.append([name,d['complete'],d['completed'],c['tests'],c['pass'],c['fail'],c['skipped'],len(d['failures'])])
        else:
            path=OUT/'tests'/f'{name}.log';exitpath=OUT/'tests'/f'{name}.exit'
            if path.exists() and exitpath.exists():
                t=path.read_text();c={k:int(v[-1]) if (v:=re.findall(r'^# '+k+r' (\d+)\s*$',t,re.M)) else 0 for k in ['tests','pass','fail','skipped']}
                rows.append([name,True,'single serial command',c['tests'],c['pass'],c['fail'],c['skipped'],c['fail']])
    output=table(['Run','Complete','Files','Tests','Pass','Fail','Skipped','Failure names'],rows)
    base=OUT/'tests/base-all.json';final=OUT/'tests'/f'{label}-all.json'
    if base.exists() and final.exists():
        a,b=read(base),read(final);old=set(a['failures']);new=set(b['failures'])
        comparison={'base':str(base),'candidate':str(final),'new':sorted(new-old),
                    'retained':sorted(new&old),'resolved':sorted(old-new)}
        save(OUT/label/'test-comparison.json.gz',comparison)
        output+='\n\n'+table(['Failure-name comparison','Count'],[[name,len(comparison[k])] for k,name in
            [('new','New'),('retained','Repeated from input base'),('resolved','Not observed in final replay')]])
        output+='\n\n'+table(['Candidate failure','Also reproduced on input base'],[[n,n in old] for n in sorted(new)])
    return output

def target_evidence(live,base,cand):
    lookups=[{key('harness',r):r for r in data['harness']} for data in [live,base,cand]]
    rows=[];results=[]
    for k in [(1,10),(1,13),(1,22),(3,9),(3,13),(3,7)]:
        old,before,after=[m.get(k) for m in lookups]
        limit=max(120,old['max']);fixed=bool(after and after['max']<=limit+1e-7 and after['episodes']<=old['episodes'])
        rows.append([f'T{k[0]} b{k[1]}',limit,old['episodes'],after.get('max') if after else None,
                     after.get('episodes') if after else None,'reached' if fixed else 'not reached' if after else 'pending'])
        results.append(dict(cell=k,maxLimit=limit,episodeLimit=old['episodes'],fixed=fixed))
    save(OUT/cand['label']/'targets.json.gz',results)
    return table(['Target','Maximum limit s','Episode limit','Candidate maximum s','Candidate episodes','Live threshold'],rows)

def geometry_evidence(label):
    path=OUT/label/'signal-geometry.json.gz'
    if not path.exists():return 'Signal geometry audit pending.'
    d=read(path)
    return f'Pure geometry audit: {len(d["poles"])} poles, {len(d["entries"])} signal-controlled entries, {len(d["missing"])} entries without a matching plan/phase/direction pole within 15 m of their actual stop line.\n\n'+table(
        ['Entry ref','Junction','Nearest matching pole distance m'],[[r['ref'],','.join(fmt(x) for x in r['junction']),r['nearest']['distance'] if r['nearest'] else 'no matching pole'] for r in d['missing']])+\
        '\n\nThe focused regression separately checks each entry’s own pole along the approach and across the actual road width. A wide overlapping carriageway can exceed the fixed-radius diagnostic above; that diagnostic is retained explicitly.'

def motion_evidence():
    rows=[];causes=[]
    for p in sorted((OUT/'motion').glob('*.json.gz')):
        d=read(p);c=d['counts']['bike'];events=[e for e in d['events'] if e['after']['type']=='bike' and e['dot']< -1e-5]
        fixed_s=[e for e in events if e['before']['e']==e['after']['e'] and e['before']['dir']==e['after']['dir']
                 and abs(e['after']['s']-e['before']['s'])<1e-7]
        lateral=[e for e in fixed_s if abs(e['after']['latCur']-e['before']['latCur'])>1e-7]
        row=dict(run=p.stem.replace('.json',''),samples=c['samples'],exactNegative=c['negative'],
                 materialNegative=len(events),fixedLongitudinal=len(fixed_s),lateralAtFixedLongitudinal=len(lateral),
                 edges=dict(collections.Counter(e['after']['e'] for e in events)))
        causes.append(row)
        rows.append([row['run'],c['samples'],c['moving'],c['negative'],len(events),c['heldNegative'],100000*c['negative']/max(1,c['samples'])])
    save(OUT/'motion-analysis.json.gz',causes)
    output=table(['Run','Bike samples','Steps >0.05 m','Exact negative','Material negative','Held/stopped negative','Exact /100k samples'],rows)
    output+='\n\n'+table(['Run','Material negative','Same edge/direction/s','Lateral change with unchanged s'],
                          [[r['run'],r['materialNegative'],r['fixedLongitudinal'],r['lateralAtFixedLongitudinal']] for r in causes])
    output+='\n\nThe reproduced held-bike mechanism is an accepted lateral correction on an offset polyline or turn curve: `s` stays fixed while `latCur` changes, and the physical displacement is not perpendicular to the stored body heading. Collision rollback returns before publishing a new x/z pose; it is not the cause of these accepted lateral samples. A separate moving curve-entry sample crosses a tangent-probe branch. Captured incidents are reproduced in the attempted motion regression commits. The motion repairs reduced these events but failed headline retention, so the final composition retains CD8 motion behavior. The supplied real-keyboard ride was not replayed in this container.'
    return output

def cityx_evidence(label):
    path=OUT/label/'cityx-audit-refresh.json'
    if not path.exists():return ''
    data=read(path)
    rows=[[name,data['before'][name],data['after'][name]] for name in data['before']]
    return ('The initial whole-suite run exposed stale CITYX core-triangle counters after adding the signal stripes. '
            'The refresh tool replays the existing generator’s road filtering and packing rules and verifies '
            f'{data["verifiedMeshes"]} shipped extension road meshes byte for byte before updating the counters. '
            'No measured JavaScript or extension mesh changes. The original failed run is retained as '
            f'`tests/{label}-all-before-cityx.json`; the complete suite is repeated after the metadata repair.\n\n'+
            table(['CITYX road audit','Before refresh','Recomputed'],rows))

def generate(label,status='NO-GO: validation in progress'):
    live=read(OUT/'live/summary.json.gz');base=read(OUT/'cd8/summary.json.gz');cand=summary(label)
    ab=compare(base,cand);pieces=read(OUT/'pieces.json') if (OUT/'pieces.json').exists() else []
    ap=OUT/label/'acceptance.json.gz';audit=read(ap) if ap.exists() else None
    if audit and audit.get('rawInputs')!=cand['inputs']:audit=None
    if status.startswith('GO'):assert audit and audit['pass'], 'A GO report requires a current passing acceptance audit'
    live_cells={key('harness',r):r for r in live['harness']}
    candidate_cells={key('harness',r):r for r in cand['harness']}
    requested=[(1,10),(1,13),(1,22),(3,9),(3,13),(3,7)]
    fixed=sum(k in candidate_cells and candidate_cells[k]['max']<=max(120,live_cells[k]['max'])+1e-7
              and candidate_cells[k]['episodes']<=live_cells[k]['episodes'] for k in requested)
    visible=counts(live,cand,'harness','max');prior=counts(live,base,'harness','max');retained=counts(base,cand,'harness','max')
    overview=(f'Completed {len(cand["headline"])} headline cells and {len(cand["harness"])} harness cells. '
              f'{fixed}/{len(requested)} requested target cells reach both live thresholds. '
              f'Harness maximum stationary time versus live: {visible[0]} better / {visible[1]} equal / {visible[2]} worse '
              f'({visible[3]} unavailable), compared with CD8’s {prior[0]}/{prior[1]}/{prior[2]}. '
              f'Against CD8: {retained[0]} better / {retained[1]} equal / {retained[2]} worse. '
              'Episode counts and the conservative joint comparison are reported separately below.')
    rows=[]
    for p in pieces:
        before=p.get('before','cd8');after=p.get('after',label)
        bp=OUT/before/'summary.json.gz';ap=OUT/after/'summary.json.gz'
        path=OUT/f'AB-{before}-{after}.json.gz'
        d=compare(read(bp),read(ap)) if bp.exists() and ap.exists() else read(path) if path.exists() else None
        rows.append([p['piece'],p['commit'],p['decision'],d['counts']['headline'] if d else None,d['counts']['harness'] if d else None,len(d['gateWorse']) if d else None,p.get('note','')])
    output=['# TRAFFIC-CD9',f'Generated {datetime.now(timezone.utc).isoformat()}. Measured source: `{label}`. No push.',
        f'**{status}**',
        overview,
        'The input checkout is the isolated `ab6b2ac` copy of relg 86a1055e. CD8 is the supplied `src-own` source and raw evidence. The frozen headline observer files stay byte-identical. The original production harness plan and seeds are unchanged. Historical harness cells are decoded one at a time with Python’s standard library. All measured numbers below are produced by this script from gzip raw outputs; hashes are retained in each summary.',
        'The original supplementary CD8 stationary/cycle observer source was absent from the attachments. CD9 supplies a read-only native-state sidecar and compares its CD8 replay with the supplied historical diagnostics. This is additional to the unchanged frozen headline observer, not a replacement for it.',
        'Frozen-observer revision fields reflect the main checkout Git metadata at launch. The immutable source manifests and complete base-relative patches identify the actual runtime; raw revision fields are retained without rewriting. The CD8 replay check is in `AB-cd8-baseline-check.json.gz`.',
        '## Pieces and A/B',table(['Piece','Commit','Decision','Headline cells','Harness cells','Worse acceptance observations','Detail'],rows),
        '## Harness: live / CD8 / CD9',
        'Each cell is 30 simulated minutes. Maxima and episode counts use the original independent longitudinal progress observer. Values in a slash-separated field are live / CD8 / CD9. Missing cells remain pending.',
        'Comparisons use exact paired deltas. No worsening cell is excused using a noise allowance; small raw improvements count as measured and establish a repaired target only if both live thresholds are met.']
    lookup=[{key('harness',r):r for r in d['harness']} for d in [live,base,cand]]
    rows=[]
    for k,r in sorted(lookup[1].items()):
        rs=[m.get(k,{}) for m in lookup]
        rows.append([f'T{k[0]} b{k[1]}',','.join(f'{n:.1f}' for n in r['center']),'/'.join(fmt(q.get('max')) for q in rs),'/'.join(fmt(q.get('episodes')) for q in rs),rs[2].get('cycleSamples'),rs[2].get('safety')])
    output += [table(['Cell','Centre','Max stationary s L/8/9','Episodes >120 s L/8/9','CD9 cycle samples','CD9 overlap samples'],rows),
        '## Requested target thresholds',target_evidence(live,base,cand),'## Headline: CD8 / CD9',
        'Three areas × two tiers × three seeds × two durations. Native stationary episodes use the supplemental log. Continuous safety uses the frozen observer.']
    bs={key('headline',r):r for r in base['headline']};cs={key('headline',r):r for r in cand['headline']};rows=[]
    for k,r in sorted(bs.items()):
        c=cs.get(k,{});old=r.get('lock',{});new=c.get('lock',{})
        rows.append([f'{k[0]}m T{k[1]} s{k[2]} {NAMES[k[3]]}','/'.join(fmt(q.get('max')) for q in [old,new]),'/'.join(fmt(q.get('episodes')) for q in [old,new]),'/'.join(fmt(q.get('cycleSamples')) for q in [old,new]),sum(c['safety'].values()) if c else None])
    output += [table(['Cell','Max stationary s 8/9','Episodes >120 s 8/9','Cycle samples 8/9','CD9 safety counters sum'],rows),
        '## D means',table(['Duration','Tier','Area','Metric','CD8','CD9','Within 10%'],[[r['minutes'],r['tier'],NAMES[r['area']],r['metric'],r['before'],r['after'],r['passGate']] for r in ab['DMeans']]),
        f'Per-seed and stationary/safety failures: {len(ab["gateWorse"])} observations. D-mean failures: {len(ab["DMeanFailures"])}. Detailed deltas: `/work/evidence/AB-cd8-{label}.json.gz`.',
        '## Frame cost']
    p=OUT/label/'perf/summary.json.gz'
    change=lambda ratio:f'{100*(ratio-1):+.2f}%'
    output += [table(['Tier','Adjacent alternating pairs','CD8 µs/step','CD9 µs/step','Mean paired change','Median paired change','≤5%'],
                     [[r['tier'],r['pairs'],1000*r['beforeMeanMs'],1000*r['afterMeanMs'],change(r['meanRatio']),change(r['medianRatio']),r['pass']] for r in read(p)])
               if p.exists() else 'Pending. No timing acceptance is inferred from concurrent simulations.']
    if p.exists():
        pairs=read(OUT/label/'perf/pairs.json.gz')
        raw=read(OUT/label/'perf/t1-p0-cd8.json.gz')
        output += [f'Each run uses {raw["frames"]} steps per area at dt={raw["dt"]} s, including '
                   f'{raw["warmupFrames"]} warmup steps. CPU timing covers update() only; state hashing is outside '
                   'the timed call. The simulation and test queues are drained before the adjacent alternating pairs.',
                   table(['Tier','Pair','Order','Paired CPU change','Every sampled physical-state hash equal'],
                         [[r['tier'],r['pair']+1,' → '.join(r['order']),
                           change(sum(a['afterCPU']['mean'] for a in r['areas'])/sum(a['beforeCPU']['mean'] for a in r['areas'])),
                           all(a['stateEqual'] for a in r['areas'])] for r in pairs])]
        output += [table(['Tier','Area centre','CD8 µs/step','CD9 µs/step','Mean paired change','Median paired change','Every sampled state hash equal'],
                         [[r['tier'],','.join(map(str,a['center'])),1000*a['beforeMeanMs'],1000*a['afterMeanMs'],change(a['meanRatio']),change(a['medianRatio']),a['allStateHashesEqual']]
                          for r in read(p) for a in r.get('areas',[])])]
    prior=OUT/label/'prior-perf.json'
    initial=OUT/label/'perf/initial-summary.json.gz'
    extension=OUT/label/'perf/extension-plan.json'
    if initial.exists() and extension.exists():
        plan=read(extension)
        output += ['The first final-source CPU cohort is retained below, including its failed TIER 2 result. '
                   f'Before starting the extension, exactly {plan["additionalPairs"]} additional TIER {plan["tier"]} '
                   f'pairs at {plan["frames"]} steps were declared. Final acceptance uses every original and '
                   'additional pair; no sample is dropped, and incomplete extension coverage fails the gate.',
                   table(['Original final-source cohort','Pairs','Mean paired change','Median paired change','≤5%'],
                         [[r['tier'],r['pairs'],change(r['meanRatio']),change(r['medianRatio']),r['pass']] for r in read(initial)])]
    if prior.exists():
        config=read(prior);rows=[]
        for previous in config['labels']:
            for r in read(OUT/previous/'perf/summary.json.gz'):
                rows.append([previous,r['tier'],r['pairs'],change(r['meanRatio']),change(r['medianRatio']),r['pass']])
        output += [config['reason'],table(['Earlier measured source','Tier','Pairs','Mean paired change','Median paired change','≤5%'],rows)]
    output += ['## Player-visible comparisons',
        'The supplied 45/1/8 CD8 comparison uses maximum stationary time alone. Episode counts and the conservative joint comparison are shown separately; a joint cell is worse if either maximum or episode count increases.',
        table(['Matrix','Metric','Baseline','Better','Equal','Worse','Unavailable'],[[kind,m,b['label'],*counts(b,cand,kind,m)] for kind in ['headline','harness'] for m in ['max','episodes'] for b in [live,base]]+
              [[kind,'max + episodes',b['label'],*joint_counts(b,cand,kind)] for kind in ['headline','harness'] for b in [live,base]]),
        '## Motorbike motion',
        'Matched Node fleets at Centre, TIER 3, 120 s, sampled at 10 Hz. The primary count is exactly displacement·current-forward <0 with displacement >0.05 m; the additional material count excludes floating-point projections above −0.00001 m. Both counts remain in the raw evidence.']
    output += [motion_evidence(),
        '## Remaining review defects',
        'The UTF-8 release blocker and the visible compound-signal inconsistency are repaired. General stale-owner release, the single-phase walk window at (−211,116), physical final-exit pedestrian exclusion, old walkers entering vehicle replanning, and backwards bike corrections remain unresolved: their attempted repairs failed the unchanged CD8 retention gates and were reverted. The retained court timeout is limited to a short unsignalised turning court; it does not repair the central single-phase signal. Host screenshots at that signal should therefore still show the inherited issue.',
        '## Tests and visible verification',
        'The UTF-8 release notebook regression failed before the first commit and passes afterwards; raw logs are under `/work/evidence/tests/`. Every attempted behaviour repair has a focused regression. Whole-suite and strict-suite acceptance must be read from the final test results, not these focused tests.',
        'No Chrome or GPU is available in this run. Host screenshots remain to be taken at (−211,116) and (−33.6,165.2).',
        test_evidence(label),geometry_evidence(label),cityx_evidence(label),
        '## Acceptance audit',
        table(['Gate','Pass'],audit['checks'].items()) if audit else 'Pending: the final audit must include every completed raw cell and all final checks.',
        (f"Whole-suite failures outside the explicit CD8 exception list: {len(audit['details']['tests']['outsideCD8Exceptions'])}. New failures against the separately replayed local input base: {len(audit['details']['tests']['newAgainstLocalBase'])}. These are separate checks; local baseline reproduction does not waive the requested exception list." if audit else ''),
        '## Evidence and reproducibility',
        f'`python3 tools/qa/traffic_cd9_analyze.py baselines`; `python3 tools/qa/traffic_cd9_run.py {label}`; `python3 tools/qa/traffic_cd9_report.py {label}`. Raw source manifests, run commands, observer hashes, per-cell gzip files, motion events, A/B analysis and test logs live in `/work/evidence/`. Failed and rejected attempts remain labelled.',
        'For verification after export, set `CD9_EVIDENCE` to the opened evidence directory and `CD9_ATTACH` to the original attachment directory. `CD9_SOURCES` selects a reconstruction directory for simulation replays. Source manifests, retained repair commits and base-relative patches identify the runtime; scratch source folders are not required to recompute the report from raw results.',
        f'STATUS: {status}']
    target=ROOT/'docs/TRAFFIC-CD9_REPORT.md';target.write_text('\n\n'.join(output)+'\n',encoding='utf-8')
    save(OUT/'report-state.json',{'label':label,'status':status,'headline':len(cand['headline']),'harness':len(cand['harness']),'gateWorse':len(ab['gateWorse']),'DMeanFailures':len(ab['DMeanFailures'])})
    print(target)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('--status',default='NO-GO: validation in progress');a=p.parse_args();generate(a.label,a.status)
