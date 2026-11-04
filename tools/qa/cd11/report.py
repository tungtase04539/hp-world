"""Regenerate the CD11 report and analysis from retained raw outputs."""
from shared import *
from traffic_cd9_report import table,counts,joint_counts
from traffic_cd5_report import NAMES
from datetime import datetime,timezone
import argparse,gzip,json,subprocess,statistics
from bindings import inspect

def generate(label):
    review=read(OUT/'cd11-review.json')
    baseline={name:read(OUT/name/'summary.json.gz') for name in ['live','cd8','cd9']}
    candidate=summary(label)
    comparisons={name:compare(data,candidate) for name,data in baseline.items()}
    ab=comparisons['cd9']
    coverage={kind:len(candidate[kind])==len(baseline['cd9'][kind]) and
              {key(kind,r) for r in candidate[kind]}=={key(kind,r) for r in baseline['cd9'][kind]}
              for kind in ['headline','harness']}
    perf_path=OUT/label/'perf/summary.json.gz'
    perf=read(perf_path) if perf_path.exists() else []
    final_tests=OUT/'tests'/f'{label}-all.json'
    test_comparison=tests(BASE_TESTS,label+'-all') if final_tests.exists() else None
    strict_path=OUT/'tests'/f'{label}-strict.json'
    strict=read(strict_path) if strict_path.exists() else None
    checks={'coverage':all(coverage.values()),
            'headline':coverage['headline'] and not any(r['kind']=='headline' for r in ab['gateWorse']) and not ab['DMeanFailures'],
            'harness':coverage['harness'] and not any(r['kind']=='harness' for r in ab['gateWorse']),
            'cd8Floor':all(coverage.values()) and not comparisons['cd8']['gateWorse'] and not comparisons['cd8']['DMeanFailures'],
            'frameCost':{r['tier'] for r in perf}=={1,2} and all(r['pairs']>=4 and r['pass'] for r in perf),
            'wholeTests':bool(test_comparison and test_comparison['pass']),
            'strictTests':bool(strict and strict['complete'] and not strict['failures'])}
    safety=[]
    for r in candidate['headline']:
        vals={**r['safety'],**{k:r['check'].get(k,0) for k in ['overlap','wrongWay']},
              **{k:r.get(k,0) or 0 for k in ['uncontrolled','uncontrolledEntries','headDisagreement']}}
        safety.extend({'cell':key('headline',r),'metric':k,'value':v} for k,v in vals.items() if v)
    safety.extend({'cell':key('harness',r),'metric':'overlap','value':r['safety']} for r in candidate['harness'] if r['safety'])
    checks['safety']=all(coverage.values()) and not safety
    fixed=sorted({d for r in review['pieces'] if r['status']=='kept' for d in r.get('fixedDefects',[])})
    checks['atLeastTwoP0']=len(fixed)>=2
    manifest=OUT/label/'source-manifest.json'
    checks['runtimeMatchesMeasurement']=manifest.exists() and read(manifest)['files']=={
        str(p.relative_to(ROOT)):digest(p) for p in (ROOT/'js').rglob('*.js')}
    checks['frozenObserver']=read(OUT/'observer-hashes.json')=={
        str(p.relative_to(ATTACH/'observer')):digest(p) for p in (ATTACH/'observer').rglob('*') if p.is_file()}
    checks['frozenPlan']=read(OUT/'plan.json.gz')==read(ATTACH/'cd9/plan.json.gz')
    motion_path=OUT/'analysis/cd11-motion.json.gz'
    motion=read(motion_path) if motion_path.exists() else []
    checks['motion']=len(motion)==3 and all(r['allHashesEqual'] and r['after']['bike']['negative']==0 and r['after']['bike']['material']==0 for r in motion)
    focused=[]
    for piece in review['pieces']:
        if piece['status']!='kept' or not piece.get('focused'):continue
        pair=piece['focused'];paths=[OUT/'focused'/(pair[k]+'.json') for k in ['base','candidate']]
        if not all(p.exists() for p in paths):focused.append({'piece':piece['name'],'pass':False,'pending':True});continue
        x,y=map(read,paths)
        passed=x['complete'] and y['complete'] and bool(x['failed']) and y['exit']==0 and set(x['failed'])<=set(y['passed'])
        focused.append({'piece':piece['name'],'pass':passed,'baseCounts':x['counts'],'candidateCounts':y['counts'],
                        'baseFailures':x['failed'],'candidateFailures':y['failed'],'inputs':{str(p):digest(p) for p in paths}})
    checks['focusedRegressions']=bool(focused) and all(r['pass'] for r in focused)
    bound,details,auxiliary_inputs=inspect(label)
    checks.update(bound)
    failed=[name for name,passed in checks.items() if not passed]
    verdict='GO' if not failed else 'NO-GO: '+', '.join(failed)
    result={'label':label,'checks':checks,'fixedPriority0':fixed,'safety':safety,'gateWorse':ab['gateWorse'],
            'DMeanFailures':ab['DMeanFailures'],'testComparison':test_comparison,'verdict':verdict,
            'inputs':candidate['inputs'],'auxiliaryInputs':auxiliary_inputs,'details':details,
            'reviewSHA256':digest(OUT/'cd11-review.json'),'focused':focused}
    save(OUT/label/'acceptance.json.gz',result)
    out=['# TRAFFIC-CD11 — polish round after CD10b',
         'Generated '+datetime.now(timezone.utc).isoformat()+' by `python3 tools/qa/cd11/report.py '+label+'`.',
         'STATUS: '+verdict,
         'This updates the requested `docs/TRAFFIC-CD10_REPORT.md`. The inherited CD10 report is preserved as '
         '`evidence/progress/inherited-CD10-report.md.gz`. Every table below is generated from retained raw outputs; '
         'partial probes do not constitute the full acceptance gate.',
         '## Baseline and provenance',review['provenance'],
         table(['Gate','Pass'],checks.items()),
         'Fixed Priority 0 defects supported by kept pieces: '+(', '.join(fixed) or 'none')+'.']
    reproduction=OUT/'analysis/base-reproduction.json'
    if reproduction.exists():out.append(table(['Merged-input replay','All deterministic fields equal'],[[r['file'],r['equal']] for r in read(reproduction)['files']]))
    reconstruction=OUT/'analysis/source-reconstruction-provenance.json'
    if reconstruction.exists():
        r=read(reconstruction)
        out.append('Historical source limitation: the CPU comparator is the explicitly reconstructed CD9 runtime, '
                   'not a byte-identical historical checkout. Exact observed flow and sampled state hashes do not prove whole-repository identity. '
                   'The retained historical and rebuilt manifests identify the following remaining differences.')
        out.append(table(['Historical expected files','Rebuilt files','Different files','Absent files'],
                         [[r['expectedFiles'],r['rebuiltFiles'],len(r['different']),len(r['missing'])]]))
        out.append(table(['File','Reconstruction status'],[[name,'different'] for name in r['different']]+[[name,'absent'] for name in r['missing']]))
    out+=['## Piece ledger',table(['Piece','Commit','State','Revert','Raw label / proof','Notes'],[
        [r['name'],r.get('commit','')+('; test '+r['testCommit'] if r.get('testCommit') else ''),r['status'],r.get('revert',''),r.get('label',r.get('proof','')),r.get('notes','')]
        for r in review['pieces']])]
    regression_rows=[]
    for piece in review['pieces']:
        if not piece.get('focused'):continue
        pair=piece['focused'];paths=[OUT/'focused'/(pair[k]+'.json') for k in ['base','candidate']]
        if not all(p.exists() for p in paths):continue
        x,y=map(read,paths)
        regression_rows.append([piece['name'],piece['status'],x['counts']['tests'],x['counts']['fail'],y['counts']['tests'],y['counts']['fail'],
            bool(x['failed']) and set(x['failed'])<=set(y['passed']),', '.join(x['failed'])])
    out+=['## Focused regression record',
          'Assertions on rejected pieces are retained as evidence of the attempted fix; they never waive a failed flow or safety probe. '
          'Earlier missing-library runs, the disproved dictionary-storage assertion, and the incorrect directed-reference fixture remain in raw logs and are excluded from these corrected pairs.',
          table(['Piece','Disposition','Base tests','Base failures','Candidate tests','Candidate failures','Same failed names pass','Base failing assertions'],regression_rows)]
    for piece in review['pieces']:
        probe=piece.get('label')
        if not probe or not (OUT/probe).exists():continue
        data=summary(probe)
        if not data['headline'] and not data['harness']:continue
        cmp=compare(baseline['cd9'],data)
        out+=['### '+piece['name'],
              table(['Headline cells','Harness cells','Hard worsening metrics','Failed 3-seed D means'],
                    [[cmp['counts']['headline'],cmp['counts']['harness'],len(cmp['gateWorse']),len(cmp['DMeanFailures'])]])]
        changes=[r for r in cmp['changes'] if r['metric'] in ['max','episodes','lock.max','lock.episodes','lock.cycleSamples']]
        out.append(table(['Kind','Cell','Metric','CD9','Probe','Worse'],[[r['kind'],r['cell'],r['metric'],r['before'],r['after'],r['worse']] for r in changes]) if changes else 'No changed stationary/episode/cycle metric in the completed cells.')
        if cmp['DMeans']:
            out.append(table(['Minutes','Tier','Area','D mean','CD9','Probe','Gate'],[[r['minutes'],r['tier'],NAMES[r['area']],r['metric'],r['before'],r['after'],r['passGate']] for r in cmp['DMeanFailures']]) if cmp['DMeanFailures'] else 'All completed three-seed D means pass.')
        d_changes=[r for r in cmp['changes'] if r['metric'].startswith('D.')]
        if d_changes:
            out.append('Single-seed D probes are informational; the gate uses the three-seed means.')
            out.append(table(['Cell','D metric','CD9','Probe','Worse'],[[r['cell'],r['metric'],r['before'],r['after'],r['worse']] for r in d_changes]))
    out+=['## 54-cell harness: live / CD8 / CD9 / CD11',
          'Each entry is maximum stationary seconds / episodes longer than120s. No regression is waived as noise.']
    indexed={name:{key('harness',r):r for r in data['harness']} for name,data in {**baseline,'CD11':candidate}.items()}
    pair=lambda r:'pending' if r is None else f"{r['max']:.2f} / {r['episodes']}"
    out.append(table(['Tier','Bubble','Live','CD8','CD9','CD11'],[[*k,*[pair(indexed[n].get(k)) for n in ['live','cd8','cd9','CD11']]] for k in sorted(indexed['cd9'])]))
    out+=['## 36-cell headline: CD9 / CD11',
          'Each entry is maximum stationary seconds / episodes longer than120s / cycle samples.']
    old={key('headline',r):r for r in baseline['cd9']['headline']};new={key('headline',r):r for r in candidate['headline']}
    lock=lambda r:'pending' if not r or 'lock' not in r else f"{r['lock']['max']:.2f} / {r['lock']['episodes']} / {r['lock']['cycleSamples']}"
    out.append(table(['Minutes','Tier','Seed','Area','CD9','CD11'],[[k[0],k[1],k[2],NAMES[k[3]],lock(old[k]),lock(new.get(k))] for k in sorted(old)]))
    out+=['## Three-seed D means',table(['Minutes','Tier','Area','Metric','CD9','CD11','Pass'],[
        [r['minutes'],r['tier'],NAMES[r['area']],r['metric'],r['before'],r['after'],r['passGate']] for r in ab['DMeans']])]
    out+=['## Player-visible better / equal / worse counts',table(['Reference','Set','Metric','Better','Equal','Worse','Missing'],[
        [name,kind,metric,*(joint_counts(data,candidate,kind) if metric=='joint' else counts(data,candidate,kind,metric))]
        for name,data in baseline.items() for kind in ['harness','headline'] for metric in ['max','episodes','joint']])]
    live_targets={key('harness',r):r for r in baseline['live']['harness']}
    final_targets={key('harness',r):r for r in candidate['harness']}
    targets=[]
    for cell in [(1,10),(1,22),(3,9),(3,7)]:
        before=live_targets[cell];after=final_targets.get(cell)
        targets.append([*cell,max(120,before['max']),before['episodes'],after['max'] if after else 'pending',
                        after['episodes'] if after else 'pending',bool(after and after['max']<=max(120,before['max']) and after['episodes']<=before['episodes'])])
    out+=['## Requested harness targets',table(['Tier','Bubble','Live maximum threshold s','Live episodes','Final max s','Final episodes','Target met'],targets)]
    out+=['## Frame CPU and boot',
          'Node CPU user+system per update; three prescribed areas,48000steps with600warmup steps. '
          'Adjacent fresh processes alternate AB/BA; every declared pair is retained. '
          'For each pair, the pooled ratio is the sum of the three after area means divided by the sum of the three before area means. '
          'The gate uses the arithmetic mean of those pair ratios. Per-area deltas also average paired ratios, so they need not equal the ratio of the displayed aggregate means. '
          'No GPU/FPS claim.']
    for cohort in ['cd11-input','shape-perf','shape-perf-t2',label]:
        p=OUT/cohort/'perf/summary.json.gz'
        if not p.exists():out.append(cohort+': pending.');continue
        rows=read(p)
        out+=['### '+cohort,table(['Tier','Pairs','Pooled mean delta %','Median delta %','≤5%'],[[r['tier'],r['pairs'],100*(r['meanRatio']-1),100*(r['medianRatio']-1),r['pass']] for r in rows]),
              table(['Tier','Area','Before µs','After µs','Mean delta %','State hashes equal'],[[r['tier'],NAMES[i],x['beforeMeanMs']*1000,x['afterMeanMs']*1000,100*(x['meanRatio']-1),x['allStateHashesEqual']] for r in rows for i,x in enumerate(r['areas'])])]
        pairs=read(OUT/cohort/'perf/pairs.json.gz')
        out.append(table(['Tier','Pair','Order','Area ratios'],[[r['tier'],r['pair'],','.join(r['order']),', '.join(f"{x['ratio']:.6f}" for x in r['areas'])] for r in pairs]))
    boot=OUT/'analysis/boot.json.gz'
    if boot.exists():
        data=read(boot);rows=[]
        for profile,*values in data['rows']:
            runs=[r for r in data['runs'] if r['profile']==profile]
            effective=sorted({(r['tier'],r['lite']) for r in runs})
            cpu=[statistics.mean(r['cpuMs'] for r in runs if r['version']==side) for side in ['before','after']]
            rows.append([profile,str(effective),*values[:2],*cpu,*values[2:]])
        out.append(data['protocol']['profileNote'])
        out.append(table(['Cohort','Effective (tier, lite)','Before wall ms','After wall ms','Before CPU ms','After CPU ms',
                          'Before heap MiB','After heap MiB','Pairs','Geometry hashes equal'],rows))
    else:out.append('Cold boot measurement pending.')
    bridge=OUT/label/'bridge-geometry.json.gz'
    if bridge.exists():
        data=read(bridge)
        out+=['## Bridge pole geometry',
              'Actual terrain, trimmed roads, elevated traffic profiles and bridge pavement; no browser or GPU rendering. '+
              'The flat observer fixture ref98 maps to production ref96. Both use the same physical Cầu Lạc Long approach.',
              table(['Production ref','Before distance m','After distance m','Supported centre/ring samples','Road mesh unchanged','Stripes unchanged','Controls unchanged','Pole count before/after'],[
                  [r['ref'],r['before']['distance'],r['after']['distance'],sum(p['y'] is not None for p in r['samples']),
                   data['beforeHashes']['roadBatches']==data['afterHashes']['roadBatches'],data['beforeHashes']['signalLines']==data['afterHashes']['signalLines'],
                   data['controlsEqual'],'/'.join(map(str,data['signalCounts']))] for r in data['changed']])]
        body=[]
        for seed in [1,2,3]:
            p=OUT/label/f'bridge-motion-s{seed}.json.gz'
            if p.exists():
                for r in read(p)['motion']['probes']:
                    body.append([seed,r['name'],r['samples'],r['vehicles'],r['overlaps'],r['minimumClearance']])
        if body:out.append(table(['Seed','Placement','Nearby body samples','Vehicles','Overlaps','Minimum base/body clearance m'],body))
    rejected_bridge=[]
    for proposal in ['candidate-d','m04-road-clear','m04-outer-strip']:
        if proposal==label:continue
        for seed in [1,2,3]:
            path=OUT/proposal/f'bridge-motion-s{seed}.json.gz'
            if not path.exists():continue
            data=read(path)
            for r in data['motion']['probes']:
                if r['name']!='final' and proposal!='candidate-d':continue
                rejected_bridge.append([proposal,r['name'],seed,r['distance'],r['samples'],r['vehicles'],r['overlaps'],r['minimumClearance']])
    if rejected_bridge:out+=['## Earlier bridge placement probes',
        'These are physical vehicle OBBs against the pole base, separate from the drawn-pose motion audit. All observations are retained, including rejected support-only and road-face-only placements. A zero-sample observation would be inconclusive.',
        table(['Source','Placement','Seed','Stripe distance m','Body samples','Vehicles','Overlaps','Minimum clearance m'],rejected_bridge)]
    profile=OUT/'analysis/input-profile-summary.json'
    if profile.exists():
        data=read(profile)
        out.append('Centre input diagnostic profile, separate from paired acceptance timing:')
        out.append(table(['Function','Self samples','Self %'],[[r['function'],r['samples'],r['selfPercent']] for r in data['functions']]))
        layouts=[]
        for name in ['input-layouts','shape-layouts']:
            p=OUT/'analysis'/(name+'.json.gz')
            if p.exists():r=read(p)['after'];layouts.append([name,r['vehicles'],r['fastVehicles'],r['vehicleLayouts']])
        out.append(table(['Source','Vehicles','Fast properties','Property layouts'],layouts))
    out+=['## Drawn motion',table(['Seed','State samples','Physical hashes equal','Bike exact backwards before','After','After material','Frame backwards after','Max lag m'],[
        [r['seed'],r['hashSamples'],r['allHashesEqual'],r['before']['bike']['negative'],r['after']['bike']['negative'],r['after']['bike']['material'],r['framesAfter']['bike']['negative'],r['lag']['max']] for r in motion]),
        'Motion uses actual Float32 drawn poses, displacement>0.05m, at10Hz and consecutive frames; material backwards means dot<−0.00001m. The paired source is recorded in the analysis and raw files.']
    out+=['## Base versus final tests']
    rows=[]
    for name in [BASE_TESTS,label+'-all',label+'-strict']:
        p=OUT/'tests'/f'{name}.json'
        if p.exists():d=read(p);c=d['counts'];rows.append([name,d['complete'],d['completed'],c['tests'],c['pass'],c['fail'],c['skipped']])
    out.append(table(['Run','Complete','Files','Tests','Pass','Fail','Skip'],rows))
    if focused:out.append(table(['Kept repair','Base failures','Candidate failures','Same assertions pass'],[[r['piece'],r.get('baseCounts',{}).get('fail','pending'),r.get('candidateCounts',{}).get('fail','pending'),r['pass']] for r in focused]))
    if test_comparison:
        out.append(table(['New failure names','Inherited failure names','Resolved names','Missing files'],[[len(test_comparison[k]) for k in ['new','inherited','resolved','missingBaseFiles']]]))
        out.append(table(['Inherited failure by file and test name'],[[s] for s in test_comparison['inherited']]))
        if test_comparison['new']:out.append(table(['Blocking new failure'],[[s] for s in test_comparison['new']]))
    out+=['## Still open',*['- '+s for s in review.get('open',[])],
          '## Evidence and reproduction',
          'Raw per-cell gzip files, sealed source manifests/patches, failed probes, TAP logs, CPU pairs, '
          'motion and boot files are under `/work/evidence/`. Recompute comparisons with CD10 `analyze.py`, '
          'then this report script; `cd11-review.json` records piece disposition and provenance, never measured scalars. '
          'The frozen observer is exported under `observer/`. `analysis/source-patch-verification.json` records each patch basis and successful full-manifest reconstruction; '
          'counterfactuals apply to their named parent and ordinary source patches apply to the imported baseline. '
          'Previous patch exports are preserved separately. `candidate-final/resolved-selection.json` resolves the original literal HEAD without rewriting its manifest. '
          'No observer, seed, plan, gate, density or mapdata change is permitted. No push, browser or GPU run was performed.',
          'STATUS: '+verdict]
    (ROOT/'docs/TRAFFIC-CD10_REPORT.md').write_text('\n\n'.join(out)+'\n')
    save(OUT/'analysis/cd11-report.json.gz',{'acceptance':result,'comparisons':comparisons,'motion':motion,'perf':perf})
    print({'label':label,'checks':checks,'headline':len(candidate['headline']),'harness':len(candidate['harness']),'verdict':verdict})
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('label');a=p.parse_args();generate(a.label)
