"""Generate CD7 tables from raw replays. No measured constants live here."""
import argparse, collections, gzip, hashlib, json, math, re, statistics as st
from datetime import datetime, timezone
from pathlib import Path
from traffic_cd7_work import ROOT, OUT, ATTACH, manifest, write
import traffic_cd7_compare as cmp
from traffic_cd5_report import NAMES, METRICS, SAFETY, held, worse, table, num
from traffic_cd6_accept import pair_values, pair_pass

INPUTS={}
def read(path):
    p=Path(path)
    if not p.exists():p=Path(str(p)+'.gz')
    raw=p.read_bytes();INPUTS[str(p)]={'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw)}
    return json.loads(gzip.decompress(raw) if p.suffix=='.gz' else raw)
cmp.read=read

def d4(row):
    green,total,_,still=held(row['result']);flags=collections.Counter();branches=collections.Counter()
    round1=lambda value:math.floor(value*10+.5)/10
    # The frozen observer rounds each approach's flag seconds independently.
    for a in row['diagnostic']['d4']:
        for k,v in a['flags'].items():flags[k]+=round1(v)
        branches.update(a['branches'])
    def adjusted(excluded):
        any_seconds=sum(v for k,v in flags.items() if set(k.split('+'))&excluded)
        only_seconds=sum(v for k,v in flags.items() if set(k.split('+'))<=excluded)
        return [100*(total-any_seconds)/max(1,green),100*(total-only_seconds)/max(1,green)]
    sampled_green=sum(round1(a['green']) for a in row['diagnostic']['d4'])
    sampled_total=sum(round1(a['held'])+round1(a['still']) for a in row['diagnostic']['d4'])
    return {'full':100*total/max(1,green),'green':green,'held':total,'still':still,
        'sampledGreen':sampled_green,'sampledTotal':sampled_total,
        'sampleMatch':abs(sampled_green-green)<1e-8 and abs(sampled_total-total)<1e-8,
        'exit':adjusted({'exitFull'}),'both':adjusted({'exitFull','collides'}),'flags':dict(flags),
        'branches':{k:100*v/max(1,green) for k,v in branches.items()}}

def main(candidate):
    analysis={'candidate':candidate,'matrix':[],'means':[],'locks':[],'d4':[],'d7':[],'seedFailures':[],'gates':{}}
    gates=analysis['gates'];lines=[]
    def gate(name,ok,detail):gates[name]={'pass':bool(ok),'detail':detail}
    def section(title,paragraphs=(),headers=None,rows=None):
        lines.extend(['','## '+title,'',*paragraphs])
        if headers:lines.extend(['',table(headers,rows)])
    base={m:cmp.headline('cd5',m) for m in [15,30]}
    live={m:cmp.headline('live',m) for m in [15,30]}
    current={m:cmp.headline(candidate,m) for m in [15,30]}
    expected=set(base[15]);complete=all(set(d)==expected for d in [base[30],*live.values(),*current.values()])
    gate('Complete headline coverage',complete,f"{sum(map(len,current.values()))}/{sum(map(len,base.values()))} cells")
    if not complete:raise RuntimeError('Missing headline cells; finish the raw replays before writing the final report')
    historical=read(ATTACH/'cd6/REPORT_ANALYSIS.json.gz')
    retained={(r['tier'],r['seed'],NAMES.index(r['area'])):r['values']['CD'] for r in historical['matrix']}
    reference_live={(r['tier'],r['seed'],NAMES.index(r['area'])):r['values']['live'] for r in historical['matrix']}
    reproduction=read(OUT/'reproduction.json.gz');analysis['reproduction']=reproduction
    gate('CD5 reproduction',not reproduction['metricDifferences'] and not reproduction['harnessDifferences']
        and reproduction['harnessExactMatches']==len(cmp.harness('cd5')) and not reproduction['publishedLocks']['differences'],
        f"{reproduction['headlineMetrics']} matching D values; {reproduction['harnessExactMatches']}/{reproduction['harnessCases']} complete harness payloads match; "
        f"{reproduction['publishedLocks']['matches']}/{reproduction['publishedLocks']['cells']} published baseline lock rows match")
    observer_hashes={str(p.relative_to(ATTACH/'observer')):hashlib.sha256(p.read_bytes()).hexdigest()
        for p in (ATTACH/'observer').rglob('*') if p.is_file()}
    observer_checks=[r['harnessHashes']==observer_hashes for group in [*base.values(),*live.values(),*current.values()] for r in group.values()]
    gate('Frozen observer',all(observer_checks),f"{sum(observer_checks)}/{len(observer_checks)} closure checks")
    neutral=all(live[15][k]['values']==reference_live[k] for k in expected)
    gate('Live label neutrality',neutral,f"{len(expected)*len(METRICS)} values compared with the supplied live reference")
    source=read(OUT/candidate/'manifest.json');source_equal=manifest(ROOT)==source['files']
    gate('Measured product equals final tree',source_equal,'Full JavaScript manifest compared with the repository')
    for key in sorted(expected):
        tier,seed,i=key;values={'live':live[15][key]['values'],'CD':retained[key],'CD5':base[15][key]['values'],'CD7':current[15][key]['values']}
        analysis['matrix'].append({'area':NAMES[i],'tier':tier,'seed':seed,'values':values})
        for against in ['live','CD']:
            if against=='CD' and i==1:continue
            for metric in METRICS:
                if worse(values['CD7'][metric],values[against][metric],metric):
                    analysis['seedFailures'].append({'area':NAMES[i],'tier':tier,'seed':seed,'against':against,'metric':metric,
                        'baseline':values[against][metric],'candidate':values['CD7'][metric]})
        analysis['d4'].append({'area':NAMES[i],'tier':tier,'seed':seed,
            'values':{v:d4(d[15][key]) for v,d in [('live',live),('CD5',base),('CD7',current)]}})
        d7={}
        for v,d in [('live',live),('CD5',base),('CD7',current)]:
            gm=d[30][key]['result']['globalMetrics'];cm=gm['crossingMinutes'];sm=gm['stoppedByMinute']
            early,late=st.mean(cm[2:8]),st.mean(cm[24:30])
            d7[v]={'early':early,'late':late,'stopped29':sm[29],'oldRatio':late/early if early else None}
        analysis['d7'].append({'area':NAMES[i],'tier':tier,'seed':seed,'values':d7,
            'pass':d7['CD7']['late']>=d7['live']['late'] and d7['CD7']['stopped29']<=d7['live']['stopped29']})
        for minutes in [15,30]:
            r=current[minutes][key];dg=r['diagnostic'];b=base[minutes][key]['diagnostic'];lr=live[minutes][key]['result']
            episodes=dg['episodes']+dg['openEpisodes']
            analysis['locks'].append({'area':NAMES[i],'tier':tier,'seed':seed,'minutes':minutes,
                'max':dg['maxStationary'],'baseMax':b['maxStationary'],'over120':sum(e['max']>120 for e in episodes),
                'cycleSets':len(dg['cycles']),'cycleSamples':dg['cycleSamples'],'baseCycles':b['cycleSamples'],
                'recovered':r['result']['recoveredKills'],'liveRecovered':lr['recoveredKills'],
                'headDisagree':r['headDisagree'],'uncontrolledEntries':r['uncontrolledEntries'],
                'uncontrolledApproaches':r['uncontrolledApproaches'],
                'safety':{k:r['result']['globalMetrics'][k] for k in SAFETY},'cycles':dg['cycles'],'episodes':episodes})
    for area in NAMES:
        for tier in [1,3]:
            rows=[r for r in analysis['matrix'] if r['area']==area and r['tier']==tier]
            values={v:{k:st.mean(r['values'][v][k] for r in rows) for k in METRICS} for v in ['live','CD','CD5','CD7']}
            analysis['means'].append({'area':area,'tier':tier,'values':values,
                'liveFails':[k for k in METRICS if worse(values['CD7'][k],values['live'][k],k,1)],
                'retentionFails':[k for k in METRICS if area!='ĐBP' and worse(values['CD7'][k],values['CD'][k],k)]})
    gate('D means against live',all(not r['liveFails'] for r in analysis['means']),
        '; '.join(r['area']+' T'+str(r['tier'])+': '+','.join(r['liveFails']) for r in analysis['means'] if r['liveFails']) or 'All means pass')
    for against,title in [('live','Per-seed live bound'),('CD','Retention against CD')]:
        bad=[r for r in analysis['seedFailures'] if r['against']==against]
        gate(title,not bad and (against!='CD' or all(not r['retentionFails'] for r in analysis['means'])),f"{len(bad)} metric/seed regressions")
    gate('Revised D7',all(r['pass'] for r in analysis['d7']),f"{sum(r['pass'] for r in analysis['d7'])}/{len(analysis['d7'])} cells")
    gate('Headline stationary limit',all(r['max']<=120 for r in analysis['locks']),f"Maximum {max(r['max'] for r in analysis['locks']):.2f} s")
    gate('Headline zero cycles',not any(r['cycleSamples'] for r in analysis['locks']),f"{sum(r['cycleSamples'] for r in analysis['locks'])} cycle samples")
    gate('Headline recoveries',all(r['recovered']<=r['liveRecovered'] for r in analysis['locks']),f"{sum(r['recovered']>r['liveRecovered'] for r in analysis['locks'])} cells exceed live")
    gate('Continuous safety',all(not any(r['safety'].values()) for r in analysis['locks']),f"{sum(sum(r['safety'].values()) for r in analysis['locks'])} nonzero counter total")
    gate('Observer signal coverage and aspects',all(not r['headDisagree'] and not r['uncontrolledEntries']
        and not r['uncontrolledApproaches'] for r in analysis['locks']),
        f"{sum(bool(r['headDisagree'] or r['uncontrolledEntries'] or r['uncontrolledApproaches']) for r in analysis['locks'])} failing cells")
    subtype_checks=[v['sampleMatch'] for r in analysis['d4'] for v in r['values'].values()]
    gate('D4 companion agrees with frozen totals',all(subtype_checks),
        f"{sum(subtype_checks)}/{len(subtype_checks)} numerator and denominator checks after identical approach rounding")
    analysis['harness']=read(OUT/f'harness-analysis-{candidate}.json.gz')
    analysis['classifications']=read(OUT/f'classifications-{candidate}.json.gz')
    harness=analysis['harness']['table'];base_harness=cmp.harness('cd5')
    for k,title in [('max','Harness max versus live'),('episodes','Harness episode count'),('recovery','Harness recoveries'),
                    ('cycles','Harness cycle duration'),('spurs','Dead-end spur stationary'),('safety','Harness body safety')]:
        gate(title,all(r['gates'][k] for r in harness),f"{sum(r['gates'][k] for r in harness)}/{len(harness)} bubble/tier cells")
    unresolved=[r for r in analysis['classifications'] if r['classification']!='c']
    gate('Remaining locks have live map proof',not unresolved,f"{len(unresolved)} class-(a)/(b)/(d) episodes")
    decisions=read(OUT/'decisions.json');analysis['decisions']=decisions;analysis['ports']=[]
    for label,decision in decisions['ports'].items():
        ab=cmp.compare(label);analysis['ports'].append({'label':label,**decision,'analysis':ab})
    gate('Independent port A/B coverage',all(r['analysis']['headline15Cells']==len(base[15])
        and r['analysis']['headline30Cells']==len(base[30]) and r['analysis']['harnessCases']==len(base_harness)
        for r in analysis['ports']),'Every reported CD6 port has complete headline and identical-plan harness coverage')
    regressing_ports=[r['label'] for r in analysis['ports'] if r['keep'] and any(r['analysis'][k]
        for k in ['worseMetrics','worseMeans','worseHeadlineLocks','worseHarness','worseD7'])]
    gate('Kept ports do not regress CD5',not regressing_ports,', '.join(regressing_ports) or 'No worsening headline, revised D7 or harness observation in a kept port')
    analysis['optimizations']=[]
    for label,decision in decisions.get('optimizations',{}).items():
        analysis['optimizations'].append({'label':label,**decision,'analysis':cmp.compare(label)})
    if analysis['optimizations']:
        complete_optimizations=all(r['analysis']['headline15Cells']==len(base[15])
            and r['analysis']['headline30Cells']==len(base[30]) and r['analysis']['harnessCases']==len(base_harness)
            for r in analysis['optimizations'])
        unchanged_optimizations=all(not any(r['analysis'][k] for k in
            ['worseMetrics','worseMeans','worseHeadlineLocks','worseHarness','worseD7'])
            for r in analysis['optimizations'] if r['keep'])
        gate('Own CPU optimization A/B',complete_optimizations and unchanged_optimizations,
            'Complete identical-seed comparisons; all retained bundles must preserve the observations')
    # Tables below consume only the raw-derived structures above.
    lines.extend(['# TRAFFIC-CD7 — isolated repairs and acceptance','',
        'Generated '+datetime.now(timezone.utc).isoformat()+'. Base CD5; measured source `'+candidate+'`. No push or deploy.','',
        'Every measured value is generated from raw replay outputs. Input hashes and the complete analysis accompany this report.'])
    section('Measurement and reproducibility',[
        gates['CD5 reproduction']['detail']+'. The harness comparison includes every episode and changing chain, not only summary counters.',
        'Original historical long-run CD5 diagnostic files were not supplied; their published lock table is compared with the new raw replays. The short D values and complete harness payloads are compared with the supplied machine-readable evidence.',
        'The supplied headline observer closure is unchanged. A separate read-only companion records native stationary time, wait cycles and explanatory D4 labels. Live cycle detection is unavailable, never reported as zero.',
        'Historical CD retention uses the supplied machine-readable CD6 analysis and retains its Centre/Cầu Đất scope; its original individual CD runs and source closure were not supplied and were not independently rerun.',
        'Raw outputs, inputs and exact source closures are archived in [traffic-cd7](traffic-cd7/README.md); `REPORT_INPUTS.json` records analysis input hashes and the archive index maps historical paths to payloads. Browser day/night and FPS checks are assigned to Claude after import.'])
    if (OUT/'HALFWAY_CHECKPOINT.json').exists():
        checkpoint=read(OUT/'HALFWAY_CHECKPOINT.json');analysis['halfway']=checkpoint
        section('Halfway checkpoint',[
            f"Recorded at {checkpoint['atUtc']} after {num(checkpoint['elapsedMinutes'])} minutes. Decision: {checkpoint['action']}. These experimental improvements justified continuing; they do not establish final acceptance."],
            ['Source','Complete headline cells','Maximum stationary s','Cycle samples','Safety counters','Previously failing gates passed'],
            [[r['label'],r['short']+r['long'],r['maxStationary'],r['cycleSamples'],r['safety'],', '.join(r['improvedFailedGates']) or 'none']
                for r in checkpoint['completeCandidates']])
    cap_path=OUT/'HEADLINE_MEMORY_CAP_CHECK.json'
    if cap_path.exists():
        cap=read(cap_path);analysis['headlineHeapCheck']=cap
        section('Untimed replay memory bound',[
            'Untimed headline jobs bound V8 old-space allocation slack to stay within the shared container memory. The frozen observer and its sampling logic are unchanged; tour, GC and D11 acceptance commands use their original separate process settings.',
            f"The recorded capped/uncapped replay compares {cap['metricValues']} D values; differences: {len(cap['metricDifferences'])}. Complete diagnostics equal: {cap['diagnosticsEqual']}; frozen observer equal: {cap['frozenObserverEqual']}. Interrupted attempts are retained alongside completed retries."])
    section('Independent CD6 piece A/B',[
        'Each piece is applied to CD5 independently. Raw worsening counts are retained even when an absolute release limit still passes. The allocation port retains the original deterministic geometry work budget.'],
        ['Piece','Kept','Headline short/long cells','Harness cells','Worse D values / beyond seed bound','Worse mean metrics','Worse revised D7','Worse headline lock observations','Worse harness observations','Decision'],
        [[r['label'],r['keep'],f"{r['analysis']['headline15Cells']}/{r['analysis']['headline30Cells']}",r['analysis']['harnessCases'],
          f"{len(r['analysis']['worseMetrics'])}/{len(r['analysis']['worseMetrics10pct'])}",len(r['analysis']['worseMeans']),len(r['analysis']['worseD7']),
          len(r['analysis']['worseHeadlineLocks']),len(r['analysis']['worseHarness']),r['reason']] for r in analysis['ports']])
    section('Physical changes and limitations',decisions['changes'])
    roots=[]
    for experiment in decisions.get('roots',[]):
        label=experiment['label'];short=cmp.headline(label,slim=True);long=cmp.headline(label,30,slim=True)
        observed=[*short.values(),*long.values()];wide=cmp.harness(label)
        roots.append({**experiment,'short':len(short),'long':len(long),'harness':len(wide),
            'max':max((r['diagnostic']['maxStationary'] for r in observed),default=None),
            'cycles':sum(r['diagnostic']['cycleSamples'] for r in observed),
            'safety':sum(r['safety'] for r in observed),
            'spurFailures':sum(r['spurOver120']>0 for r in wide.values()),
            'cycleFailures':sum(r['longestCycle']>10 for r in wide.values())})
    analysis['rootExperiments']=roots
    if roots:
        section('Root-repair experiments',[
            'All values below are recomputed from each experiment’s available raw outputs. Partial coverage is shown explicitly. Headline improvement alone does not qualify an experiment for retention.'],
            ['Source','Short/long headline cells','Harness cells','Headline maximum s','Headline cycle samples','Headline safety','Harness spur/cycle failures','Decision'],
            [[r['label'],f"{r['short']}/{r['long']}",r['harness'],r['max'],r['cycles'],r['safety'],
                f"{r['spurFailures']}/{r['cycleFailures']}",r['reason']] for r in roots])
    ablations=[]
    for experiment in decisions.get('ablations',[]):
        for key,values in sorted(cmp.harness(experiment['label']).items()):
            ablations.append({**experiment,'tier':key[0],'bubble':key[1],
                'base':base_harness[key],'candidate':values})
    analysis['isolatedAblations']=ablations
    if ablations:
        section('Isolated cause replays',[
            'Each row compares the same seeded harness cell with CD5. These deliberately limited causal replays do not substitute for the complete final matrix and harness.'],
            ['Source','T','Bubble','Maximum stationary CD5/experiment','Longest cycle CD5/experiment','Long episodes CD5/experiment','Safety CD5/experiment','Interpretation'],
            [[r['label'],r['tier'],r['bubble'],
              *['/'.join(num(r[v][k]) for v in ['base','candidate']) for k in ['max','longestCycle','episodes','safety']],
              r['reason']] for r in ablations])
    if analysis['optimizations']:
        section('Additional CPU allocation work',[
            'These are new implementation optimizations beyond the separately ported CD6 pieces. Each listed bundle is replayed against CD5; the complete final product is measured again.'],
            ['Source','Kept','Headline short/long cells','Harness cells','Worse D values','Worse revised D7','Worse headline locks','Worse harness observations','Decision'],
            [[r['label'],r['keep'],f"{r['analysis']['headline15Cells']}/{r['analysis']['headline30Cells']}",
                r['analysis']['harnessCases'],len(r['analysis']['worseMetrics']),len(r['analysis']['worseD7']),
                len(r['analysis']['worseHeadlineLocks']),len(r['analysis']['worseHarness']),r['reason']]
                for r in analysis['optimizations']])
    if decisions.get('scouts'):
        section('Rejected or incomplete scouts',headers=['Source','Decision','Reason'],
            rows=[[r['label'],r['decision'],r['reason']] for r in decisions['scouts']])
    section('Live versus CD5 versus CD7: identical wide-bubble harness',[
        'Slash-separated values are live / CD5 / CD7. Stationary time is the independent longitudinal progress timer; the full bubble is observed. All original cells remain present, including unvisited spurs.'],
        ['Bubble','Centre','T','Max stationary s L/5/7','Episodes above limit L/5/7','Recoveries L/5/7','Longest cycle s','Spur max s','Visited/listed spurs','Classes','All gates'],
        [[r['bubble'],r['center'],r['tier'],
          '/'.join(num(d['max']) for d in [r['live'],base_harness[r['tier'],r['bubble']],r['candidate']]),
          '/'.join(str(d['episodes']) for d in [r['live'],base_harness[r['tier'],r['bubble']],r['candidate']]),
          '/'.join(str(d['recovered']) for d in [r['live'],base_harness[r['tier'],r['bubble']],r['candidate']]),
          r['candidate']['longestCycle'],r['candidate']['spurMax'],f"{sum(s['visitors']>0 for s in r['spurs'])}/{len(r['spurs'])}",
          ','.join(k+':'+str(v) for k,v in sorted(r['classes'].items())) or 'none',all(r['gates'].values())] for r in harness])
    section('Lock classifications',[
        'The CD6 definitions are unchanged: (a) a reachable wait cycle corroborated at the trace time; (b) an actual dead-end/U-turn in the dependency chain; (c) the same directed authored-road sink blocked live at the same place; (d) every unproven remainder.',
        'Every long episode, cause and ending is in the compressed episode appendix. Classification records point to the original changing chains and explicit live witnesses. A nearby live stop alone does not qualify as map proof.'],
        ['Tier','Class','Episodes'],[[r['tier'],r['class'],r['episodes']] for r in analysis['harness']['counts']])
    graphs={'live':read(ATTACH/'cd6/graph-live.json.gz'),'CD5':read(OUT/'graph-cd5.json.gz'),
        'CD7':read(OUT/f'graph-{candidate}.json.gz')}
    spur_rows=[]
    for row in harness:
        tier,bubble=row['tier'],row['bubble']
        cells={'CD5':read(OUT/f'compact/cd5/t{tier}-b{bubble}.json.gz')['cells'][0],
            'live':read(OUT/f'reference/live-t{tier}/b{bubble}.json.gz')}
        for spur in cells['CD5']['spurs']:
            if spur['edge'] not in [411,681]:continue
            road=graphs['CD5']['edges'][spur['edge']]['sourceRoad'];values={}
            for version,spurs in [('CD5',cells['CD5']['spurs']),('live',cells['live']['spurs']),('CD7',row['spurs'])]:
                matching=[s for s in spurs if graphs[version]['edges'][s['edge']]['sourceRoad']==road]
                values[version]={'max':max((s['maxStationary'] for s in matching),default=None),
                    'visitors':sum(s['visitors'] for s in matching),'over120':len({id for s in matching for id in s['over120']})}
            spur_rows.append({'tier':tier,'bubble':bubble,'edge':spur['edge'],'values':values})
    analysis['targetedSpurs']=spur_rows
    section('Previously identified spur edges',[
        'Cross-version matching uses the authored source road, not an assumption that live and candidate edge numbers agree. Counts come from actual harness visitors.'],
        ['CD5 edge','Bubble','T','Max stationary live/CD5/CD7','Visitors live/CD5/CD7','Over-limit vehicles live/CD5/CD7'],
        [[r['edge'],r['bubble'],r['tier'],*['/'.join(num(r['values'][v][key]) for v in ['live','CD5','CD7'])
            for key in ['max','visitors','over120']]] for r in spur_rows])
    proofs=collections.defaultdict(list)
    for r in analysis['classifications']:
        if r['classification']=='c':proofs[r['tier'],r['bubble'],r['edge'],r['dir']].append(r)
    proof_rows=[]
    for key,rows in sorted(proofs.items()):
        r=max(rows,key=lambda r:r['max']);live_proof=r['classCProof']
        proof_rows.append([*key,len(rows),[r['x'],r['z']],r['max'],live_proof['id'],
            [live_proof['x'],live_proof['z']],live_proof['max'],max(x['classCProof']['distance'] for x in rows)])
    section('Live witnesses for remaining map-sink classifications',[
        'Every class-(c) episode retains its own qualifying live witness in the compressed classification appendix. This table groups a directed edge and shows its longest candidate stop, its paired live stop and the largest paired separation in that group.'],
        ['T','Bubble','Edge','Dir','Episodes','Candidate location','Candidate max s','Live vehicle','Live location','Live max s','Max paired distance m'],proof_rows)
    section('Largest unresolved locks',headers=['T','Bubble','Vehicle/kind','Edge/dir','Location','Max s','Class','Ending'],
        rows=[[r['tier'],r['bubble'],str(r['id'])+'/'+r['kind'],str(r['edge'])+'/'+str(r['dir']),[r['x'],r['z']],r['max'],r['classification'],r['ended']]
              for r in sorted(unresolved,key=lambda r:-r['max'])[:20]])
    section('Headline no-lock and safety matrix',[
        'The matrix uses the native metre-progress timer over the entire bubble. Every detector sample is counted; no blocker category or cycle is filtered out.',
        'Signal coverage and head disagreement come from the frozen Node observer. They do not replace the pending Chrome lamp and countdown checks.'],
        ['Area','T','Seed','Minutes','Max stationary CD5/CD7','Long episodes','Cycle sets/samples CD7','Cycle samples CD5','Recoveries CD7/live','Safety','Head disagreement / uncontrolled entries / approaches'],
        [[r['area'],r['tier'],r['seed'],r['minutes'],f"{num(r['baseMax'])}/{num(r['max'])}",r['over120'],
          f"{r['cycleSets']}/{r['cycleSamples']}",r['baseCycles'],f"{r['recovered']}/{r['liveRecovered']}",sum(r['safety'].values()),
          f"{r['headDisagree']}/{r['uncontrolledEntries']}/{r['uncontrolledApproaches']}"] for r in analysis['locks']])
    section('Remaining headline wait cycles',[
        'Every remaining cycle is shown, including transient samples. Participants and dependency reasons come directly from the unfiltered diagnostic snapshots.'],
        ['Area','T','Seed','Minutes','Start/end s','Samples','Vehicles','Edges','Locations','Dependencies'],
        [[r['area'],r['tier'],r['seed'],r['minutes'],f"{num(c['start'])}/{num(c['end'])}",c['samples'],
          c['key'],sorted({v['edge'] for v in c['vehicles']}),
          [[v['x'],v['z']] for v in c['vehicles']],
          '; '.join(str(v['id'])+': '+','.join(w['reason']+'→'+str(w['to']) for w in v['waits']) for v in c['vehicles'])]
         for r in analysis['locks'] for c in r['cycles']])
    section('Fifteen-minute matrix: three-seed means',headers=['Area','T','Version',*METRICS],
        rows=[[r['area'],r['tier'],v,*[r['values'][v][k] for k in METRICS]] for r in analysis['means'] for v in ['live','CD','CD5','CD7']])
    section('Per-seed and CD-retention regressions',headers=['Area','T','Seed','Against','Metric','Baseline','CD7'],
        rows=[[r[k] for k in ['area','tier','seed','against','metric','baseline','candidate']] for r in analysis['seedFailures']])
    section('Held-on-green: unchanged gate and like-for-like decomposition',[
        'Full D4 is the frozen summed held/still-not-held numerator divided by the summed approach green denominator. Both sides remove exitFull, then exitFull and collides. Simultaneous live flags produce a lower/upper interval; collides refines an actual conflict hold and never invents a hold for a permitted overlap.',
        'The diagnostic subtype sampler uses the same approach/front conditions and time grid. Flag seconds retain the observer rounding convention; adjusted columns explain the holds and never change the full D4 gate.'],
        ['Area','T','Seed','Full live/CD5/CD7','Excl exit live','Excl exit CD5/CD7','Excl exit+collides live','Excl exit+collides CD5/CD7'],
        [[r['area'],r['tier'],r['seed'],'/'.join(num(r['values'][v]['full']) for v in ['live','CD5','CD7']),
          '/'.join(num(x) for x in r['values']['live']['exit']),'/'.join(num(r['values'][v]['exit'][0]) for v in ['CD5','CD7']),
          '/'.join(num(x) for x in r['values']['live']['both']),'/'.join(num(r['values'][v]['both'][0]) for v in ['CD5','CD7'])] for r in analysis['d4']])
    clearance=[]
    for key,row in sorted(cmp.headline('fix-final-clearance').items()):
        original=d4(base[15][key]);experiment=d4(row)
        clearance.append({'area':NAMES[key[2]],'tier':key[0],'seed':key[1],
            'base':original,'experiment':experiment})
    analysis['storageClearanceExperiment']=clearance
    if clearance:
        section('Rejected exit-storage clearance experiment',[
            'This isolated CD5 experiment substitutes the current route link’s turn radius for the incoming radius when calculating final exit storage. It tests a physical demand hypothesis and leaves the observer and D4 formula unchanged.',
            'Every available seed is shown. A lower hold fraction in one area does not establish a safe general relaxation: the changed admission sequence also worsens other cells. The experiment is not retained.'],
            ['Area','T','Seed','Full D4 CD5/experiment','Green seconds CD5/experiment','ExitFull seconds CD5/experiment','Excl exit+collides CD5/experiment'],
            [[r['area'],r['tier'],r['seed'],
              '/'.join(num(r[v]['full']) for v in ['base','experiment']),
              '/'.join(num(r[v]['green']) for v in ['base','experiment']),
              '/'.join(num(sum(seconds for flags,seconds in r[v]['flags'].items() if 'exitFull' in flags.split('+'))) for v in ['base','experiment']),
              '/'.join(num(r[v]['both'][0]) for v in ['base','experiment'])] for r in clearance])
    section('Revised D7',headers=['Area','T','Seed','Late crossings/min live/CD7','Stopped late live/CD7','Old ratio live/CD7','Gate'],
        rows=[[r['area'],r['tier'],r['seed'],f"{num(r['values']['live']['late'])}/{num(r['values']['CD7']['late'])}",
            f"{r['values']['live']['stopped29']}/{r['values']['CD7']['stopped29']}",
            f"{num(r['values']['live']['oldRatio'])}/{num(r['values']['CD7']['oldRatio'])}",r['pass']] for r in analysis['d7']])
    finish(candidate,analysis,lines,section,gate)


def finish(candidate,analysis,lines,section,gate):
    pairs=[];perf=OUT/f'perf-{candidate}'
    for p in sorted(perf.glob('t*-p*-r*-cd3.json.gz')):
        match=re.fullmatch(r't(\d+)-p(\d+)-r(\d+)-cd3.json.gz',p.name)
        if not match:continue
        tier,index,attempt=map(int,match.groups());other=perf/f't{tier}-p{index}-r{attempt}-{candidate}.json.gz'
        a,b=read(p),read(other)
        am=read(str(p).replace('.json.gz','.run.json'));bm=read(str(other).replace('.json.gz','.run.json'))
        identical=a['tourHash']==b['tourHash'] and [r['player'] for r in a['rows']]==[r['player'] for r in b['rows']]
        pairs.append({'tier':tier,'index':index,'attempt':attempt,'base':pair_values(a),'candidate':pair_values(b),
            'gates':pair_pass(a,b),'sameTour':identical,'sourceHashes':[str(p),str(other)],
            'hostCpu':[st.mean(s['load'] for s in m['hostCpu'])*100 if m['hostCpu'] else None for m in [am,bm]],
            'valid':am['exit']==bm['exit']==0 and identical,
            'finite':not b['nonFiniteSamples'] and not b['dtZeroProbe']['nanAfterDt0'] and not b['dtZeroProbe']['nanAfter2Frames']})
    original=[p for p in pairs if p['attempt']==0];by_pair=collections.defaultdict(dict)
    for p in pairs:by_pair[p['tier'],p['index']][p['attempt']]=p
    enough=all(sum(p['tier']==tier for p in original)>=4 for tier in [1,3])
    def rescued(group,limit=None):
        def passed(row):return row['valid'] and (row['gates'][limit] if limit else all(row['gates'].values()))
        return 0 in group and passed(group[0]) or all(attempt in group and passed(group[attempt]) for attempt in [1,2])
    gate('Complete adjacent tour pairs',enough and all(p['valid'] for p in pairs),f"{len(original)} original pairs; all raw player paths and tour hashes compared")
    for k,title in [('heap','Load heap'),('growth','Tour growth'),('gc','Major GC'),('build','Build time'),('max','Frame maximum'),('p99','Frame p99')]:
        passed=sum(rescued(g,k) for g in by_pair.values())
        gate(title,enough and passed==len(by_pair),f"{passed}/{len(by_pair)} original pairs pass or both prescribed reruns pass")
    gate('Complete-pair CPU/memory rule',enough and all(rescued(g) for g in by_pair.values()),
        f"{sum(rescued(g) for g in by_pair.values())}/{len(by_pair)} complete pairs pass")
    gate('Finite tour and zero-delta state',enough and all(p['finite'] for p in pairs),f"{sum(p['finite'] for p in pairs)}/{len(pairs)} candidate tours")
    analysis['tourPairs']=pairs
    section('Memory and per-frame CPU: every adjacent pair',[
        'Both sides use one saved CD3 tour, alternating adjacent AB/BA order. Frame duration includes pauses inside traffic.update; GC evidence includes forced minute collections. Host load is reported without filtering.',
        'Every original pair is retained. A failing pair is rescued only by two complete passing rerun pairs; reruns, when present, are also shown. These are Node CPU measurements, not Chrome FPS.'],
        ['T','Pair','Attempt','Version','Heap MB','Growth MB','Build ms','Major GC max ms','Frame max ms','Frame p99 ms','Host CPU %','Pair failing limits'],
        [[p['tier'],p['index'],p['attempt'],label,*[p[k][m] for m in ['heap','growth','build','gc','max','p99']],p['hostCpu'][i],
          ','.join(k for k,v in p['gates'].items() if not v) or 'none']
         for p in pairs for i,(label,k) in enumerate([('CD3','base'),('CD7','candidate')])])
    profile_rows=[]
    def profile(path):
        d=read(path);nodes={n['id']:n['callFrame'] for n in d['nodes']};counts=collections.Counter()
        for node,delta in zip(d['samples'],d['timeDeltas']):
            f=nodes[node];counts[f['functionName'],f['url'].replace(chr(92),'/').split('/')[-1]]+=delta/1000
        return counts
    for tier in [1,3]:
        sources=[OUT/'profiles'/f'{v}-t{tier}.cpuprofile.gz' for v in ['cd3','cd5']]
        if not all(p.exists() for p in sources):continue
        a,b=map(profile,sources);delta={k:b[k]-a[k] for k in set(a)|set(b)}
        for key in sorted(delta,key=lambda k:-delta[k])[:18]:
            profile_rows.append([tier,*key,a[key],b[key],delta[key]])
    analysis['profiles']=profile_rows
    section('CD3 versus CD5 profiles',[
        'Sampled self time on the same saved tour identifies added costs. Inclusive timings are not summed; the raw CPU profiles and GC traces remain available.'],
        ['T','Function','File','CD3 self ms','CD5 self ms','Added self ms'],profile_rows)
    d11=[]
    for p in sorted(perf.glob('d11-p*-live.json.gz')):
        index=int(re.search(r'd11-p(\d+)-',p.name).group(1))
        a,b=read(p),read(perf/f'd11-p{index}-{candidate}.json.gz')
        av=sum(r['wallS'] for r in a['results']);bv=sum(r['wallS'] for r in b['results'])
        d11.append({'pair':index,'live':av,'candidate':bv,'ratio':bv/av,
            'observerEqual':a['harnessHashes']==b['harnessHashes'],'tier':a['results'][0]['tier']})
    ratio=st.median(r['ratio'] for r in d11) if d11 else None;analysis['d11']=d11
    gate('D11 versus live',len(d11)>=3 and all(r['observerEqual'] for r in d11) and ratio<=1.2,
        f"Paired median {num(ratio,3)}×; {len(d11)} adjacent pairs")
    section('D11 with the frozen headline observer',[
        'Adjacent plain-product replays use the unmodified frozen observer on both sides. Values sum its per-centre elapsed simulation wall seconds; startup is separate. The companion lock/subtype wrapper is absent from both timed closures.'],
        ['Pair','Tier','Live s','CD7 s','Ratio'],[[r[k] for k in ['pair','tier','live','candidate','ratio']] for r in d11])
    test_rows=[];test_data={}
    for name in ['strict','all']:
        p=OUT/'tests'/f'{name}.json'
        if p.exists():
            d=read(p);test_data[name]=d;s=d['summary'];stable=d['sourceStable'] and d['sourceManifest']==manifest(ROOT)
            gate('Tests: '+name,d['exit']==0 and stable and not d['timeout'],f"exit {d['exit']}; pass {num(s['pass'])}; fail {num(s['fail'])}; skipped {num(s['skipped'])}; measured source matches: {stable}")
            test_rows.append([name,s['tests'],s['pass'],s['fail'],s['cancelled'],s['skipped'],stable])
        else:gate('Tests: '+name,False,'Not run on the final source')
    inventory_path=OUT/'tests/inventory.json'
    inventory=read(inventory_path) if inventory_path.exists() else {'blocked':[]}
    analysis['tests']=test_data;analysis['testInventory']=inventory
    if inventory['blocked']:gate('Complete tests directory',False,'; '.join(r['file']+': '+r['reason'] for r in inventory['blocked']))
    else:gate('Complete tests directory','all' in test_data and test_data['all']['exit']==0,'Full inventory available in raw evidence')
    section('Strict suites and complete tests directory',[
        'Assertions and fixtures are unchanged. Browser-only cases are inventoried as unavailable in this container; they are not counted as passes. Raw TAP preserves dependency and environment errors from every attempted suite.'],
        ['Run','Tests','Pass','Fail','Cancelled','Skipped','Final source'],test_rows)
    baseline_path=OUT/'baseline-suite/tests/all.json'
    if baseline_path.exists() and 'all' in test_data:
        baseline_tests=read(baseline_path)
        def failures(path):
            raw=path.read_bytes();INPUTS[str(path)]={'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw)}
            text=gzip.decompress(raw).decode(errors='replace')
            return re.findall(r'^\s*not ok \d+ - (.*)$',text,re.M)
        before=failures(OUT/'baseline-suite/tests/all.tap.gz');after=failures(OUT/'tests/all.tap.gz')
        added=list((collections.Counter(after)-collections.Counter(before)).elements())
        analysis['baselineTests']={'metadata':baseline_tests,'failures':before,'finalFailures':after,'newFailures':added}
        gate('No new full-suite failures',not added,f"{len(added)} new failing test names against the recorded allocation-only baseline")
        section('Inherited and new full-suite failures',[
            'The allocation-only baseline was tested before root fixes. Missing historical assets, unavailable dependencies and platform-specific scripts remain real failures; existing UI/content assertions also fail. They are not relabelled as passes or removed from the full-suite gate.',
            f"Baseline pass/fail/skipped: {num(baseline_tests['summary']['pass'])}/{num(baseline_tests['summary']['fail'])}/{num(baseline_tests['summary']['skipped'])}. New final failure names: {len(added)}."],
            ['Failing final test','Also failed in baseline'],[[name,name in before] for name in after])
    if inventory['blocked']:lines.extend(['',table(['Unavailable file','Reason'],[[r['file'],r['reason']] for r in inventory['blocked']])])
    gate('Chrome day/night and FPS',False,'Pending coordinator checks after import; Chrome was not attempted in this container')
    heading=[]
    for label in ['cd5',candidate]:
        path=OUT/'heading-final'/f'{label}.json.gz'
        if not path.exists():continue
        raw=read(path)
        for case in raw['cases']:
            slips=sorted(r['slipDegrees'] for r in case['samples'] if r['slipDegrees'] is not None)
            heading.append({'label':label,'type':case['type'],'moving':len(slips),
                'p99':slips[math.floor(len(slips)*.99)] if slips else None,
                'max':max(slips,default=None),'recovered':case['recovered'],'acceptance':raw['acceptance']})
    analysis['headingFixture']=heading
    final_heading=[r for r in heading if r['label']==candidate]
    gate('Moving heading fixture',len(final_heading)==2 and all(r['moving']>r['acceptance']['minimumMovingSamples']
        and r['max']<=r['acceptance']['maxSlipDegrees'] and not r['recovered'] for r in final_heading),
        'Existing player-avoidance fixture; the displacement/heading bound remains the CD6 bound; Chrome remains pending')
    if heading:
        section('Node displacement-heading fixture',[
            'These short accepted-step samples use the existing isolated player-avoidance fixture. Every displacement and body heading is retained. They are supplementary measurements, not browser frames or headline D metrics.'],
            ['Source','Body','Moving samples','Slip p99 degrees','Maximum degrees','Recoveries'],
            [[r[k] for k in ['label','type','moving','p99','max','recovered']] for r in heading])
    section('Chrome and heading',[
        'Chrome day/night views, lamp/countdown checks, displacement-heading samples and FPS A/B remain for Claude after import. No Node test is represented as a browser or GPU result.',
        analysis['decisions'].get('heading','The heading decision is recorded in the independent piece A/B table.')])
    failed=[k for k,v in analysis['gates'].items() if not v['pass']]
    verdict='STATUS: GO' if not failed else 'STATUS: NO-GO: '+'; '.join(failed)
    section('Ship-bar decision',headers=['Gate','Result','Raw-derived detail'],
        rows=[[k,v['pass'],v['detail']] for k,v in analysis['gates'].items()])
    lines.extend(['',verdict,''])
    lines.insert(5,'**Verdict: '+('GO' if not failed else 'NO-GO')+'.** '+('; '.join(failed) if failed else 'All measured gates pass.')+'\n')
    analysis['inputManifest']=str(OUT/'REPORT_INPUTS.json');analysis['verdict']=verdict
    write(OUT/'REPORT_ANALYSIS.json.gz',analysis);write(OUT/'REPORT_INPUTS.json',INPUTS)
    text='\n'.join(lines)
    (ROOT/'docs/TRAFFIC-CD7_REPORT.md').write_text(text,encoding='utf-8');(OUT/'TRAFFIC-CD7_REPORT.md').write_text(text,encoding='utf-8')
    print(json.dumps({'candidate':candidate,'inputs':len(INPUTS),'gates':len(analysis['gates']),'failed':failed,'reportBytes':len(text.encode())}))

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--candidate',required=True);main(p.parse_args().candidate)
