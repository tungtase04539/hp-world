"""Build CD8's report from streamed raw evidence. No measured constants.

Requires Python ijson. Large trace files are parsed one episode at a time;
REPORT_ANALYSIS.json.gz is written incrementally by JSONEncoder.iterencode.
"""
from pathlib import Path
from datetime import datetime, timezone
import argparse, collections, gzip, hashlib, heapq, json, math, re, statistics as st
from traffic_cd8_run import ROOT, OUT, EVIDENCE, FROZEN, digest, dump
from traffic_cd8_analyze import (openraw, items, headline, diagnostic, harness,
                                 summarize, baselines, compare)
from traffic_cd5_report import METRICS, SAFETY, worse, held
from traffic_cd8_perf import values as perf_values, passes as perf_passes

NAMES=['Centre','ĐBP','Cầu Đất']
INPUTS={}

def register(path):
    path=Path(path)
    if not path.exists():path=Path(str(path)+'.gz')
    INPUTS[str(path)]={'sha256':digest(path),'bytes':path.stat().st_size}
    return path

def read(path):
    path=register(path)
    with openraw(path) as f:return json.load(f)

def gzwrite(path,data):
    with gzip.open(path,'wt',encoding='utf-8') as f:
        for chunk in json.JSONEncoder(ensure_ascii=False,separators=(',',':')).iterencode(data):f.write(chunk)

def num(value):
    if value is None:return 'unavailable'
    if isinstance(value,bool):return 'PASS' if value else 'FAIL'
    if isinstance(value,float):return f'{value:.2f}'
    return str(value).replace('|','/').replace('\n',' ')

def table(headers,rows):
    return '\n'.join(['| '+' | '.join(headers)+' |','| '+' | '.join(['---']*len(headers))+' |']+
                     ['| '+' | '.join(num(v) for v in row)+' |' for row in rows])

def slash(values):return '/'.join(num(v) for v in values)
def key(r):return r['tier'],r['seed'],r['area'],r['minutes']
def hkey(r):return r['tier'],r['index']

def raw_summary(source,allow_partial=False):
    result=summarize(source,allow_partial)
    for path in (OUT/source).glob('matrix-*/*.json.gz'):register(path)
    for path in (OUT/source/'harness').glob('*.json.gz'):register(path)
    return result

def tests(label):
    path=OUT/f'tests/{label}.result.json'
    if not path.exists():return {'complete':False}
    result=read(path);log=OUT/f'tests/{label}.log'
    if result.get('fileRuns'):
        for record in result['fileRuns']:register(record['log'])
        return dict(result,complete=result.get('complete',False))
    if not log.exists():
        queue=OUT/(label+'-queue.json')
        if queue.exists():
            jobs=read(queue)
            if jobs:log=Path(jobs[0]['prefix']+'.log')
    text=register(log).read_text(encoding='utf-8-sig',errors='replace')
    counts={name:int(matches[-1]) if (matches:=re.findall(r'^# '+name+r' (\d+)\s*$',text,re.M)) else None
            for name in ['tests','pass','fail','cancelled','skipped','todo']}
    failures=[m.group(1) for m in re.finditer(r'^\s*not ok \d+ - (.+)$',text,re.M)]
    return dict(result,complete=True,counts=counts,failures=failures)

def main(source,report_path=None):
    A={'source':source,'generated':datetime.now(timezone.utc).isoformat()};gates={};lines=[]
    for path in sorted((ROOT/'tools/qa').glob('traffic_cd8_*')):
        if path.is_file():register(path)
    for name in ['traffic_cd5_report.py','traffic_cd6_classify.py','traffic_cd6_seeded_observer.mjs']:
        register(ROOT/'tools/qa'/name)
    def gate(name,passed,detail):gates[name]={'pass':bool(passed),'detail':detail}
    def section(title,body,headers=None,rows=None):
        lines.extend(['','## '+title,''])
        for paragraph in body:lines.extend([paragraph,''])
        if headers:lines.extend(['',table(headers,rows)])
    baselines()
    C=raw_summary(source);A['final']=C;summary_cache={source:C}
    def summary_of(label):
        if label not in summary_cache:summary_cache[label]=raw_summary(label,allow_partial=True)
        return summary_cache[label]
    B={v:read(OUT/(v+'-summary.json')) for v in ['live','cd5','CD']}
    # Historical harness/scalar baselines are registered independently of summaries.
    for version in ['live','cd5']:
        for tier in [1,3]:register(EVIDENCE/f'cd6/seeded-{version}-t{tier}.json.gz')
    for data in B.values():
        for row in data['headline']:register(row['raw'])
    fresh_live=summarize('src-live',True) if all((OUT/f'src-live/matrix-{m}/t{t}-s{s}.json.gz').exists()
        for m in [15,30] for t in [1,3] for s in [1,2,3]) else None
    if fresh_live:
        B['live']['headline']=fresh_live['headline']
        for path in (OUT/'src-live').glob('matrix-*/*.json.gz'):register(path)
    baseline={v:{key(r):r for r in d['headline']} for v,d in B.items()}
    ch={key(r):r for r in C['headline']}
    manifest=read(OUT/source/'manifest.json')
    start=read(OUT/'START.json');A['schedule']={'start':start,'milestones':{}}
    for name,file in [('items12Ready','CHECKPOINT_READY.json'),('checkpoint','CHECKPOINT.json'),('checkpointAudit','CHECKPOINT_AUDIT.json'),('selection','SELECTION.json'),('acceptance',source+'-acceptance-complete.json')]:
        path=OUT/file
        if path.exists():
            event=read(path);event['elapsedMinutes']=(event['time']-start['epoch'])/60
            A['schedule']['milestones'][name]=event
    worktree={p.relative_to(ROOT).as_posix():digest(p) for p in (ROOT/'js').rglob('*.js')}
    # Windows Git checkout may convert LF to CRLF; verify every logical byte.
    tree_matches=[]
    for name in manifest['files']:
        a=(ROOT/name).read_bytes().replace(b'\r\n',b'\n')
        b=(OUT/source/name).read_bytes().replace(b'\r\n',b'\n');tree_matches.append(a==b)
    gate('Final product equals measured source',all(tree_matches) and set(worktree)==set(manifest['files']),
         f'{sum(tree_matches)}/{len(tree_matches)} JS files match after line-ending normalization')
    frozen=read(OUT/'frozen-observer.json')
    current={p.relative_to(FROZEN).as_posix():digest(p) for p in FROZEN.rglob('*') if p.is_file()}
    gate('Frozen observer byte identity',frozen==current,f'{len(frozen)} immutable observer files')
    checks=read(OUT/'SPOTCHECKS.json');A['spotchecks']=checks
    spot_ok=all(all(r.get('metricEqual',[True])) and all(r.get('binsEqual',[True])) and r.get('allPayloadEqual',True) for r in checks)
    gate('Historical baseline spot-checks',spot_ok,f'{sum(all(r.get("metricEqual",[True])) and all(r.get("binsEqual",[True])) and r.get("allPayloadEqual",True) for r in checks)}/{len(checks)} matched checks')
    final_runs=[read(path) for path in (OUT/source).glob('matrix-*/*.run.json')]+[read(path) for path in (OUT/source/'harness').glob('*.run.json')]
    gate('Complete final functional matrix',len(final_runs)==12+54 and all(r.get('exit')==0 for r in final_runs),
         f'{sum(r.get("exit")==0 for r in final_runs)}/{len(final_runs)} successful final jobs; {len(C["headline"])} headline and {len(C["harness"])} harness cells')
    A['ablations']=[]
    decisions=read(OUT/'DECISIONS.json')
    A['performanceDecisions']=decisions.get('performancePieces',[])
    for d in decisions['pieces']:
        summary=summary_of(d['source']);before=B['cd5'] if d['before']=='cd5' else summary_of(d['before'])
        result=compare(before,summary);result.update(decision=d['decision'],piece=d['piece'],reason=d['reason'])
        runs=[read(path) for path in (OUT/d['source']).glob('matrix-*/*.run.json')]+[read(path) for path in (OUT/d['source']/'harness').glob('*.run.json')]
        result.update(headlineCells=len(summary['headline']),harnessCells=len(summary['harness']),
                      complete=not summary['missing'] and len(runs)==len(summary['headline'])//len(NAMES)+len(summary['harness']) and all(r.get('exit')==0 for r in runs),failedJobs=[r['id'] for r in runs if r.get('exit')!=0])
        A['ablations'].append(result);dump(OUT/f'AB-{d["before"]}-{d["source"]}.json',result)
    base_runs=[read(path) for path in (OUT/'src-base').glob('matrix-*/*.run.json')]+[read(path) for path in (OUT/'src-base/harness').glob('*.run.json')]
    experiment_runs=[read(path) for d in decisions['pieces'] if d['source']!='src-base'
        for path in [*(OUT/d['source']).glob('matrix-*/*.run.json'),*(OUT/d['source']/'harness').glob('*.run.json')]]
    base_end=max(r.get('ended',float('inf')) for r in base_runs)
    first_experiment=min((r['started'] for r in experiment_runs),default=float('inf'))
    A['baseFirst']={'baseJobs':len(base_runs),'baseEnd':base_end,'firstExperiment':first_experiment,
                    'baseComplete':len(base_runs)==12+54 and all(r.get('exit')==0 for r in base_runs)}
    gate('Full base matrix precedes experiments',A['baseFirst']['baseComplete'] and base_end<=first_experiment,
         f'{len(base_runs)} starting-base jobs completed before the first independent experiment: '+
         datetime.fromtimestamp(base_end,timezone.utc).isoformat()+' / '+datetime.fromtimestamp(first_experiment,timezone.utc).isoformat())
    A['finalComparison']=compare(B['cd5'],C)
    gate('Final composition retention against CD5',A['finalComparison']['worse']==0,
         f'{A["finalComparison"]["worse"]} worsening and {A["finalComparison"]["better"]} improving matched scalar observations')
    A['repairTargets']=[]
    named={d['source']:d for d in decisions['pieces']}
    for label,indices in [('src-bulbs',[5]),('src-bulbs-short',[5]),('src-tring',[10,14,22]),('src-adjacent',[10]),('src-round-ped',[13])]:
        if label not in named:continue
        after={hkey(r):r for r in summary_of(label)['harness']};before={hkey(r):r for r in summary_of('src-port')['harness']}
        for cell in [(tier,index) for tier in [1,3] for index in indices]:
            if cell in after:A['repairTargets'].append({'piece':named[label]['piece'],'decision':named[label]['decision'],'tier':cell[0],'bubble':cell[1],'values':{'before':before[cell],'after':after[cell]}})
    A['secondSeed']=[]
    if (OUT/'src-tring-summary.json').exists():
        for index,metric in [(10,'spurMax'),(14,'spurOver120')]:
            for seed in ['production',2]:
                vals={}
                for label in ['src-port','src-tring']:
                    if seed=='production':
                        rows=summary_of(label)['harness'];r=next((r for r in rows if r['tier']==1 and r['index']==index),None)
                        if r is None:break
                    else:
                        path=OUT/label/f'seed-{seed}/t1-b{index}.json.gz'
                        if not path.exists():break
                        register(path);r=harness(path)[0]
                    vals[label]=r[metric]
                if len(vals)==2:A['secondSeed'].append({'bubble':index,'tier':1,'metric':metric,'seed':seed,'before':vals['src-port'],'after':vals['src-tring'],'delta':vals['src-tring']-vals['src-port']})
    A['residualTraces']=[]
    for minutes,tier,seed in [(15,3,3),(30,1,1)]:
        path=OUT/f'src-trace/matrix-{minutes}/t{tier}-s{seed}.diag.json.gz'
        if not path.exists():continue
        register(path)
        for row in items(path,'item'):
            for cycle in row['cycles']:
                if set(cycle['edges'])&{343,478}:A['residualTraces'].append(dict(cycle,tier=tier,seed=seed,minutes=minutes,center=row['center']))
    A['slotReplays']=[]
    for minutes,tier,seed,edge in [(15,3,3,478),(30,1,1,343)]:
        path=OUT/f'src-base-slot/matrix-{minutes}/t{tier}-s{seed}.json.gz';diag=path.with_name(path.name.replace('.json.gz','.diag.json.gz'))
        if not path.exists() or not diag.exists():continue
        register(path);register(diag);after=headline(path)[1];lock=diagnostic(diag)[1]
        before=next(r for r in summary_of('src-base')['headline'] if key(r)==(tier,seed,1,minutes))
        pair={'tier':tier,'seed':seed,'minutes':minutes,'edge':edge,'source':'src-base-slot','values':{}}
        for name,r,d in [('base',before,before['lock']),('local-slot',after,lock)]:
            pair['values'][name]={'targetCycleSamples':sum(c['samples'] for c in d['cycles'] if edge in c['edges']),
                'allCycleSamples':d['cycleSamples'],'max':d['max'],'D5p90':r['D']['D5p90'],
                'safetyZero':not any(r['safety'].values()),'cycles':d['cycles']}
        A['slotReplays'].append(pair)
    gate('Retained piece neutrality',all(r['complete'] and (r['worse']==0 or r.get('noiseAccepted',False)) for r in A['ablations'] if r['decision']=='kept'),
         'Every retained piece is judged on all matched headline/harness scalars; rejected evidence is retained')
    A['means']=[];A['seedFailures']=[];A['d7']=[]
    for tier in [1,3]:
        for area in range(len(NAMES)):
            group={v:[baseline[v][tier,s,area,15] for s in [1,2,3]] for v in B}
            group['CD8']=[ch[tier,s,area,15] for s in [1,2,3]]
            means={v:{m:st.mean(r['D'][m] for r in rows) for m in METRICS} for v,rows in group.items()}
            A['means'].append({'tier':tier,'area':area,'values':means,
                'liveFails':[m for m in METRICS if worse(means['CD8'][m],means['live'][m],m,1)],
                'retentionFails':[m for m in METRICS if area!=1 and worse(means['CD8'][m],means['CD'][m],m)]})
            for seed in [1,2,3]:
                candidate=ch[tier,seed,area,15]
                for against in ['live','CD']:
                    if against=='CD' and area==1:continue
                    for metric in METRICS:
                        old=baseline[against][tier,seed,area,15]['D'][metric];new=candidate['D'][metric]
                        if worse(new,old,metric):A['seedFailures'].append({'tier':tier,'area':area,'seed':seed,'against':against,'metric':metric,'before':old,'after':new})
                pair={v:baseline[v][tier,seed,area,30] for v in ['live']};pair['CD8']=ch[tier,seed,area,30]
                vals={v:{'early':st.mean(r['crossingMinutes'][2:8]),'late':st.mean(r['crossingMinutes'][24:30]),'stopped29':r['stoppedByMinute'][29]} for v,r in pair.items()}
                A['d7'].append({'tier':tier,'area':area,'seed':seed,'values':vals,
                    'pass':vals['CD8']['late']>=vals['live']['late'] and vals['CD8']['stopped29']<=vals['live']['stopped29']})
    gate('D means versus live',not any(r['liveFails'] for r in A['means']),
         '; '.join(f'{NAMES[r["area"]]} T{r["tier"]}: '+','.join(r['liveFails']) for r in A['means'] if r['liveFails']) or 'All area/tier means pass')
    for against,title in [('live','Per-seed live bound'),('CD','Retention against CD')]:
        failures=[r for r in A['seedFailures'] if r['against']==against]
        gate(title,not failures and (against!='CD' or not any(r['retentionFails'] for r in A['means'])),f'{len(failures)} metric/seed failures')
    gate('Revised D7',all(r['pass'] for r in A['d7']),f'{sum(r["pass"] for r in A["d7"])}/{len(A["d7"])} cells')
    gate('Headline stationary limit',all(r['lock']['max']<=120 for r in C['headline']),f'Maximum {max(r["lock"]["max"] for r in C["headline"]):.2f} s')
    gate('Headline zero wait-cycle samples',all(not r['lock']['cycleSamples'] for r in C['headline']),f'{sum(r["lock"]["cycleSamples"] for r in C["headline"])} samples')
    gate('Headline recoveries versus live',all(r['D']['D8']<=baseline['live'][key(r)]['D']['D8'] for r in C['headline']),
         f'{sum(r["D"]["D8"]>baseline["live"][key(r)]["D"]["D8"] for r in C["headline"])} failing cells')
    gate('Headline continuous safety',all(not any(r['safety'].values()) for r in C['headline']),
         f'{sum(any(r["safety"].values()) for r in C["headline"])} cells with a nonzero safety counter')
    gate('Coverage and final body safety',all(not r['check']['overlap'] and not r['check']['wrongWay'] and not r['uncontrolledApproaches'] and not any(r['uncontrolledEntries'].values()) for r in C['headline']),
         'All headline final body checks, uncontrolled signal approaches and uncontrolled entries must be clear')
    A['observerProofs']=[]
    for label in [source,'src-live']:
        for path in sorted((OUT/label).glob('matrix-*/*.json.gz')):
            if '.diag.' in path.name:continue
            register(path)
            proof={name:next(items(path,name)) for name in ['harnessHashes','sourceHashes','summary.heads']}
            proof['path']=str(path);proof['label']=label
            proof['closureMatch']=proof['harnessHashes']==frozen
            expected=read(OUT/(label+'-observed')/'manifest.json')['files']
            proof['sourceMatch']=all(expected.get('js/'+name)==value for name,value in proof['sourceHashes'].items())
            A['observerProofs'].append(proof)
    gate('Raw observer/source hash closure',bool(A['observerProofs']) and all(r['closureMatch'] and r['sourceMatch'] for r in A['observerProofs']),
         f'{sum(r["closureMatch"] and r["sourceMatch"] for r in A["observerProofs"])}/{len(A["observerProofs"])} raw closure checks')
    candidate_proofs=[r for r in A['observerProofs'] if r['label']==source]
    gate('Signal head agreement',bool(candidate_proofs) and all(not r['summary.heads']['disagreeFrac'] for r in candidate_proofs),
         'Every candidate signal-head disagreement fraction must be zero')
    A['harness']=[]
    hs={v:{hkey(r):r for r in d['harness']} for v,d in B.items() if v!='CD'}
    for r in C['harness']:
        old=hs['live'][hkey(r)]
        passes={'max':r['max']<=max(120,old['max'])+1e-7,'episodes':r['episodes']<=old['episodes'],
                'cycles':r['cycles']<=10+1e-7,'spurs':r['spurOver120']==0,'recovery':r['recovered']<=old['recovered'],'safety':r['overlapSamples']==0}
        A['harness'].append({'tier':r['tier'],'bubble':r['index'],'center':r['center'],'values':{'live':old,'CD5':hs['cd5'][hkey(r)],'CD8':r},'passes':passes})
    for metric,title in [('max','Harness maximum versus live'),('episodes','Harness episodes versus live'),('cycles','Harness cycles limit'),('spurs','Dead-end spur stationary limit'),('recovery','Harness recoveries versus live'),('safety','Harness body safety')]:
        gate(title,all(r['passes'][metric] for r in A['harness']),f'{sum(r["passes"][metric] for r in A["harness"])}/{len(A["harness"])} cells')
    lockpath=OUT/source/'locks/SUMMARY.json'
    graphpath=OUT/source/'graph.json.gz'
    if graphpath.exists():register(graphpath)
    register(EVIDENCE/'cd6/graph-live.json.gz')
    reuse=OUT/source/'GRAPH_REUSE.json';A['graphReuse']=read(reuse) if reuse.exists() else {}
    if A['graphReuse']:register(A['graphReuse']['historical'])
    A['classification']=read(lockpath) if lockpath.exists() else {'unavailable':True}
    A['largestLocks']=[]
    episode_path=OUT/source/'locks/episodes.jsonl.gz'
    if episode_path.exists():
        register(episode_path)
        with gzip.open(episode_path,'rt',encoding='utf-8') as f:
            A['largestLocks']=heapq.nlargest(20,(json.loads(line) for line in f),key=lambda r:r['max'])
    gate('Remaining locks have live map proof',not A['classification'].get('unavailable') and A['classification']['unprovenOrFixRequired']==0,
         'Unavailable' if A['classification'].get('unavailable') else f'{A["classification"]["unprovenOrFixRequired"]} class (a)/(b)/(d) episodes remain')
    A['playerVisible']=[]
    for kind,rows,oldkey in [('harness',C['harness'],'live'),('headline',C['headline'],'live')]:
        for metric in ['max','episodes']:
            counts=collections.Counter()
            for r in rows:
                if kind=='harness':a,b=hs[oldkey][hkey(r)][metric],r[metric]
                elif 'lock' in baseline[oldkey][key(r)]:a,b=baseline[oldkey][key(r)]['lock'][metric],r['lock'][metric]
                else:counts['unavailable']+=1;continue
                counts['equal' if abs(a-b)<1e-7 else 'better' if b<a else 'worse']+=1
            A['playerVisible'].append({'kind':kind,'metric':metric,**{k:counts[k] for k in ['better','equal','worse','unavailable']}})
    # The remaining report sections consume raw D4/tour/Chrome/test records.
    add_d4(A,gates,gate,source,baseline,ch)
    add_aux(A,gates,gate,source)
    add_perf(A,gates,gate,source)
    add_browser(A,gates,gate,source)
    from traffic_cd8_audit import main as audit
    A['launchAudit']=audit(source);register(OUT/'LAUNCH_AUDIT.json')
    audit_result=A['launchAudit']
    gate('RAM, concurrency and QUIET launch rules',audit_result['allLaunchesGuarded'] and audit_result['peakSimulations']<=6 and not audit_result['unfinished']
        and all(r['pass'] for r in audit_result.get('tests',[])) and audit_result['chrome']['pass'],
        f'Peak simulations: {audit_result["peakSimulations"]}; guarded simulation starts: {sum(r["pass"] for r in audit_result["launches"])}/{len(audit_result["launches"])}; unfinished: {len(audit_result["unfinished"])}')
    test_prefix=source.removeprefix('src-')
    A['tests']={name:tests(label) for name,label in [('base-all','base-all'),('final-strict',test_prefix+'-strict'),('final-all',test_prefix+'-all')]}
    base_tests=A['tests']['base-all'];final_tests=A['tests']['final-all'];strict=A['tests']['final-strict']
    traffic_base=[r for r in base_tests.get('fileRuns',[]) if Path(r['file']).parent.as_posix()=='tests/net' and Path(r['file']).name.startswith('traffic')]
    A['baseTrafficTests']={'files':len(traffic_base),'counts':{k:sum(r['counts'][k] for r in traffic_base) for k in ['tests','pass','fail','skipped']},
        'timeouts':sum(r.get('timedOut',False) for r in traffic_base),'allFilesPassed':bool(traffic_base) and all(r['testExit']==0 and not r.get('timedOut') for r in traffic_base)}
    inherited=set(base_tests.get('failures',[]));new=set(final_tests.get('failures',[]))-inherited
    traffic_failures=[name for name in final_tests.get('failures',[]) if name.startswith(('tests/net/traffic','tests/traffic'))]
    gate('Strict CD5 traffic tests',strict.get('complete') and strict.get('testExit')==0 and strict['counts']['fail']==0,
         str(strict['counts']) if strict.get('complete') else 'Unavailable: final strict suites were not completed')
    gate('Complete tests compared with base',base_tests.get('complete') and final_tests.get('complete') and not new and not traffic_failures and not final_tests.get('counts',{}).get('cancelled',1),
         f'New failures: {len(new)}; traffic failures: {len(traffic_failures)}; final counts: {final_tests.get("counts",{})}; inherited names listed below' if final_tests.get('complete') else
         'Unavailable: final whole-directory tests were not completed; baseline failures are preserved below')
    A['newTestFailures']=sorted(new)
    failed=[name for name,g in gates.items() if not g['pass']];A['gates']=gates
    lines.extend(['# TRAFFIC-CD8 — measured base, independent repairs and final gates','',
        f'Generated {A["generated"]}. Final immutable source `{source}`; base `0af73d66`; no push or deployment.','',
        '**Verdict: '+(f'NO-GO.** {len(failed)} unchanged gates are not cleared. The ship-bar table distinguishes measured failures from unavailable acceptance evidence.' if failed else 'GO.** All unchanged gates pass.'),'',
        f'Evidence: `{OUT.as_posix()}`. Every measured value is recomputed from raw files by `tools/qa/traffic_cd8_report.py`; hashes are in `REPORT_INPUTS.json` and the full analysis in streamed `REPORT_ANALYSIS.json.gz`.'])
    section('Player-visible summary',[
        'Better/equal/worse compare maximum stationary time and complete episode counts above the unchanged stop threshold. These counts do not alter any release gate. Native full diagnostics are used for headline episodes; the frozen observer\'s stuck60 count is a different measure.'],
        ['Matrix','Measure','Better than live','Equal','Worse than live','Unavailable'],
        [[r['kind'],r['metric'],r['better'],r['equal'],r['worse'],r['unavailable']] for r in A['playerVisible']])
    section('Measurement and source discipline',[
        'Live is the literal Git closure `17b43484`, CD5 is `059b1d70`, and the frame baseline is CD3 `b8ba9f3d`. The restored CD6 measurement tools came only from `a7ceb019`. No untrusted relay branch or tooling was used.',
        'The headline observer closure stays byte-identical on disk. An output-only loader replaces final serialization with streamed gzip. Harness runs reseed production per bubble and use the saved CD5 plan. Historical live cycles are unavailable because that product exports no generalized wait graph.',
        'The launch queue limits simulation concurrency, checks host free RAM before every start, and waits while QUIET exists. Untimed headline runs cap old space. The prepared CPU acceptance plan requires serial adjacent alternating pairs after simulations drain; the prepared fresh-browser FPS plan uses gpulock. Actual coverage appears below.',
        ('Measured final composition: port-perf + '+' + '.join(manifest['pieces'])+'.' if manifest.get('pieces') else
         'Measured final provenance: '+str(manifest.get('piece','original snapshot'))+'; parent '+str(manifest.get('parent',manifest.get('revision','unavailable')))+'.'),
        gates['Historical baseline spot-checks']['detail']+'. '+gates['Frozen observer byte identity']['detail']+'.',
        gates['Full base matrix precedes experiments']['detail']+'.',decisions.get('summary','')])
    if A['schedule']['milestones']:
        section('Recorded schedule',[],['Milestone','Elapsed minutes','Raw record'],
            [[name,event['elapsedMinutes'],json.dumps({k:v for k,v in event.items() if k!='elapsedMinutes'},ensure_ascii=False)] for name,event in A['schedule']['milestones'].items()])
    checkpoint=A['schedule']['milestones'].get('checkpoint',{})
    if checkpoint.get('items12Complete') is False:
        section('Mandatory checkpoint limitation',[
            'The mandatory checkpoint ended the round before small-repair validation completed. The report certifies only the measured base ablations and explicitly marks incomplete comparisons. Further scouts, final-composition reruns, CPU/FPS, labelled D4 and candidate browser/test acceptance were not reached. Missing evidence remains a failed gate. The unchanged ship bar is not waived.'])
    if A['graphReuse']:
        section('Historical geometry reuse during QUIET',[
            A['graphReuse']['reason']+' Matching source and graph-construction-prefix hashes are recorded in '+str(reuse)+'. Lock attribution uses that unchanged geometry and the measured candidate\'s complete raw episodes.'])
    section('A/B pieces kept and rejected',[
        'Each complete comparison covers the same headline matrix and entire harness. Counts are changed scalar observations, including per-spur values; a scalar appearing in multiple derived columns is retained for audit. Exact deltas for every changed observation follow in the compressed analysis.'],
        ['Piece','Before','After','Decision','Headline / harness cells','Complete','Worse headline','Worse harness','Better scalars','Reason'],
        [[r['piece'],r['before'],r['after'],r['decision'],slash([r['headlineCells'],r['harnessCells']]),r['complete'],
          r['byKind']['headline'] if r['headlineCells'] else None,r['byKind']['harness'] if r['harnessCells'] else None,
          r['better'] if r['headlineCells'] or r['harnessCells'] else None,r['reason']] for r in A['ablations']])
    if A['performanceDecisions']:
        section('Performance-piece decisions',[
            'Only measured scouts have state-identity or timing evidence below. Prepared but unmeasured work is explicitly identified and is absent from the product.'],
            ['Piece','Before / after','Decision','Reason'],
            [[r['piece'],r['before']+' / '+r['source'],r['decision'],r['reason']] for r in A['performanceDecisions']])
    if A['repairTargets']:
        section('Repair target cells and whole-matrix decisions',[
            'Local improvements are shown alongside each piece\'s global verdict. Each slash-separated measure is before / after; the full A/B table and worsening appendix determine retention.'],
            ['Piece','Decision','Tier','Bubble','Max s','>120 episodes','Longest cycle s','Spur max s','Spur >120 vehicles'],
            [[r['piece'],r['decision'],r['tier'],r['bubble'],*[slash(r['values'][v][m] for v in ['before','after']) for m in ['max','episodes','cycles','spurMax','spurOver120']]] for r in A['repairTargets']])
    changed=[dict(c,piece=r['piece']) for r in A['ablations'] for c in r['changes'] if c['worse']]
    A['pieceWorsenings']=changed
    if A['secondSeed']:
        section('T-ring second-seed check',[
            ('The explicit second-seed comparisons completed.' if sum(r['seed']==2 for r in A['secondSeed'])==2 else
             'The required explicit second-seed comparisons are incomplete. Production-seed observations below cannot establish noise neutrality.')+
            ' The second-seed loader changes only PRNG initialization; the observer, map and product files stay unchanged. A changed sign shows seed dependence; it does not by itself prove statistical equivalence.'],
            ['Bubble','Tier','Scalar','Seed','Port-perf','T-ring','Delta'],
            [[r['bubble'],r['tier'],r['metric'],r['seed'],r['before'],r['after'],r['delta']] for r in A['secondSeed']])
    section('Residual slot-cycle mechanism',[
        'Read-only traces of the reviewed starting base show an admitted owner and an unadmitted neighbour at exactly the same longitudinal position. Following reserves the neighbour’s corner before admission resolves the conflict, leaving the owner waiting on the very vehicle it excludes. A prepared local scout follows an already granted admission and retains other reservations and the physical body guard; it changes no election/admission comparator. Only complete measured A/B evidence can authorize retention; the table identifies its actual coverage.'],
        ['Edge','Tier','Seed','Minutes','Time range s','Samples','Vehicle IDs','Longitudinal positions','Owns current admission'],
        [[r['edges'][0],r['tier'],r['seed'],r['minutes'],slash([r['start'],r['end']]),r['samples'],r['ids'],
          slash(d['s'] for d in r.get('details',[])),slash(bool(d.get('control',{}).get('owns')) for d in r.get('details',[]))] for r in A['residualTraces']])
    if A['slotReplays']:
        section('Local slot-rule mechanism replays',[
            'Matched diagnostic replays apply only the local slot rule to the original starting base. The independent slot piece also receives the complete A/B shown above. Final composition acceptance uses its own complete matrix; the original merge-chain piece remains rejected.'],
            ['Edge','Tier','Seed','Minutes','Target cycle samples base/local','All DBP cycle samples base/local','Max s base/local','D5p90 base/local','Safety base/local'],
            [[r['edge'],r['tier'],r['seed'],r['minutes'],*[slash(r['values'][v][m] for v in ['base','local-slot']) for m in ['targetCycleSamples','allCycleSamples','max','D5p90','safetyZero']]] for r in A['slotReplays']])
    section('Live / CD5 / CD8 wide-bubble harness',[
        'Each slash-separated column is live / CD5 / CD8. Maxima use independent longitudinal progress observation across the whole bubble. The live longest-cycle column is unavailable; no zero is inferred.'],
        ['Bubble','Centre','Tier','Max stationary s L/5/8','Episodes >120 s L/5/8','Longest cycle s L/5/8','Recoveries L/5/8','CD8 spur max / >120 vehicles','Gates'],
        [[r['bubble'],r['center'],r['tier'],slash(r['values'][v]['max'] for v in ['live','CD5','CD8']),
          slash(r['values'][v]['episodes'] for v in ['live','CD5','CD8']),slash([None,r['values']['CD5']['cycles'],r['values']['CD8']['cycles']]),
          slash(r['values'][v]['recovered'] for v in ['live','CD5','CD8']),slash([r['values']['CD8']['spurMax'],r['values']['CD8']['spurOver120']]),all(r['passes'].values())] for r in A['harness']])
    section('Lock classification and live evidence',[
        'Class (a) is a reachable product-confirmed wait cycle; (b) has a dead-end or U-turn in its dependency chain; (c) has the same directed authored map sink with a nearby live witness on the same road; (d) is any unproven remainder. A nearby stop alone never excuses a cycle. Raw changing chains remain in each original gzip cell; the streamed episode appendix includes every class-(c) witness.',
        f'The complete episode list, first cause chains, ending reasons and live witnesses are in `{source}/locks/episodes.csv.gz` and `episodes.jsonl.gz`.'],
        ['Tier','Class','Episodes'],
        [[tier,category,sum(r['classes'].get(category,0) for r in A['classification'].get('cells',[]) if r['tier']==tier)]
         for tier in [1,3] for category in ['a','b','c','d']] if not A['classification'].get('unavailable') else [])
    section('Largest remaining lock episodes',[],['Tier','Bubble','Vehicle/kind','Edge/direction','Location','Max s','Class','Ending'],
        [[r['tier'],r['bubble'],slash([r['id'],r.get('kind')]),slash([r['edge'],r['dir']]),[r['x'],r['z']],r['max'],r['classification'],r['ended']] for r in A['largestLocks']])
    section('Headline locks, recoveries and safety',[],
        ['Area','Tier','Seed','Minutes','Max s live/CD5/CD8','>120 episodes live/CD5/CD8','CD8 cycle samples','Recoveries live/CD8','Safety'],
        [[NAMES[r['area']],r['tier'],r['seed'],r['minutes'],slash([baseline['live'][key(r)].get('lock',{}).get('max'),baseline['cd5'][key(r)]['lock']['max'],r['lock']['max']]),
          slash([baseline['live'][key(r)].get('lock',{}).get('episodes'),baseline['cd5'][key(r)]['lock']['episodes'],r['lock']['episodes']]),r['lock']['cycleSamples'],
          slash([baseline['live'][key(r)]['D']['D8'],r['D']['D8']]),not any(r['safety'].values())] for r in C['headline']])
    section('D means and retained bounds',[
        'Means use the original short headline duration and matched seeds. D6 is higher-is-better; the other D metrics are lower-is-better. Retention is against CD for Centre and Cầu Đất, following CD6. Per-seed and mean failures are retained without changing the gates.'],
        ['Area','Tier','Metric','Live','CD','CD5','CD8','Mean versus live'],
        [[NAMES[r['area']],r['tier'],m,*[r['values'][v][m] for v in ['live','CD','cd5','CD8']],m not in r['liveFails']] for r in A['means'] for m in METRICS])
    section('Per-seed D bound failures',[],['Area','Tier','Seed','Against','Metric','Baseline','CD8'],
        [[NAMES[r['area']],r['tier'],r['seed'],r['against'],r['metric'],r['before'],r['after']] for r in A['seedFailures']])
    section('Revised D7',[],['Area','Tier','Seed','Late crossings/min live/CD8','Stopped at minute 29 live/CD8','Gate'],
        [[NAMES[r['area']],r['tier'],r['seed'],slash(r['values'][v]['late'] for v in ['live','CD8']),slash(r['values'][v]['stopped29'] for v in ['live','CD8']),r['pass']] for r in A['d7']])
    render_extra(lines,A,gates,section)
    section('Appendix: all worsening observations in piece A/B',[],['Piece','Kind','Cell','Scalar','Before','After'],
            [[r['piece'],r['kind'],r['cell'],r['metric'],r['before'],r['after']] for r in A['pieceWorsenings']])
    section('Ship-bar decision',[],['Gate','Result','Raw-derived detail'],[[k,v['pass'],v['detail']] for k,v in gates.items()])
    lines.extend(['','STATUS: '+('GO' if not failed else 'NO-GO: '+'; '.join(failed))])
    report='\n'.join(lines)+'\n';target=Path(report_path) if report_path else ROOT/'docs/TRAFFIC-CD8_REPORT.md';target.write_text(report,encoding='utf-8')
    if report_path is None:
        external=ROOT.parent/'traffic/TRAFFIC-CD8_REPORT.md';external.write_text(report,encoding='utf-8')
    dump(OUT/'REPORT_INPUTS.json',INPUTS);gzwrite(OUT/'REPORT_ANALYSIS.json.gz',A)
    print(json.dumps({'source':source,'failed':failed,'report':str(target)},ensure_ascii=False))


def add_d4(A,gates,gate,source,baseline,ch):
    rows=[];neutral=[]
    for tier in [1,3]:
        for seed in [1,2,3]:
            data={}
            for version in ['live','candidate']:
                path=OUT/source/f'd4/{version}-t{tier}-s{seed}.json.gz'
                if not path.exists():continue
                register(path);data[version]=list(items(path,'results.item'))
            if len(data)!=2:
                rows.extend({'tier':tier,'seed':seed,'area':area,'labelled':False,
                    'values':{version:{'full':r['D']['D4'],'exclExit':[None,None],'exclBoth':[None,None]}
                        for version,r in [('live',baseline['live'][tier,seed,area,15]),('CD8',ch[tier,seed,area,15])]}}
                    for area in range(len(NAMES)))
                continue
            for area in range(len(NAMES)):
                row={'tier':tier,'seed':seed,'area':area,'labelled':True,'values':{}}
                for version,results in data.items():
                    from traffic_cd5_report import metrics
                    r=results[area];expected=baseline['live'][tier,seed,area,15] if version=='live' else ch[tier,seed,area,15]
                    neutral.append(metrics(r)==expected['D'])
                    green,total,flags,still=held(r);refined={}
                    for label,seconds in flags.items():
                        parts=label.split('+')
                        if 'collides' in parts:
                            discard='conflict' if 'conflict' in parts else 'collides';parts=[p for p in parts if p!=discard]
                        name='+'.join(parts);refined[name]=refined.get(name,0)+seconds
                    any_exit=sum(v for k,v in refined.items() if 'exitFull' in k)
                    only_exit=refined.get('exitFull',0)
                    any_both=sum(v for k,v in refined.items() if 'exitFull' in k or 'collides' in k)
                    only_both=sum(v for k,v in refined.items() if set(k.split('+'))<={'exitFull','collides'})
                    row['values']['live' if version=='live' else 'CD8']={'full':100*total/max(1,green),
                        'exclExit':[100*(total-any_exit)/max(1,green),100*(total-only_exit)/max(1,green)],
                        'exclBoth':[100*(total-any_both)/max(1,green),100*(total-only_both)/max(1,green)],
                        'greenSeconds':green,'heldSeconds':total,'stillSeconds':still,'flags':flags,'refinedFlags':refined}
                rows.append(row)
    A['d4']=rows
    gate('D4 label neutrality',all(r['labelled'] for r in rows) and all(neutral),
         f'{sum(neutral)}/{len(neutral)} metric-neutral labelled cells' if neutral else 'Unavailable: matched cause-labelled reruns were not completed')


def add_aux(A,gates,gate,source):
    A['sweeps']=[];A['sites']=[]
    for index in range(len(NAMES)):
        path=OUT/source/f'aux/sweep-{index}.json'
        if path.exists() or Path(str(path)+'.gz').exists():A['sweeps'].append(read(path))
    gate('Admission sweep drift',len(A['sweeps'])==len(NAMES) and all(r['lonOver1']==0 for r in A['sweeps']),
         'Unavailable' if not A['sweeps'] else f'Maximum longitudinal error {max(r["lonMax"] for r in A["sweeps"]):.3f} m')
    for seed in [1,2]:
        path=OUT/source/f'aux/sites-t3-s{seed}.json.gz'
        if not path.exists():continue
        register(path);register(EVIDENCE/f'cd4/verify/live-sites/t3-s{seed}.json')
        current=list(items(path,'results.item'));live=list(items(EVIDENCE/f'cd4/verify/live-sites/t3-s{seed}.json','results.item'))
        from traffic_cd5_report import metrics
        for r,b in zip(current,live):
            assert r['center']==b['center']
            approaches=[a for j in r['junctionDetail']['junctions'] for a in j['approaches'] if a['ref']==326]
            A['sites'].append({'center':r['center'],'seed':seed,'live':metrics(b),'CD8':metrics(r),'approach326':approaches})
    approaches=[a for r in A['sites'] for a in r['approach326']]
    gate('Approach 326 remains exercised',bool(approaches) and all(sum(a.get('crossings',{}).values())>0 for a in approaches),
         f'{len(approaches)} observed approach records; every observed approach must cross')


def add_perf(A,gates,gate,source):
    dest=OUT/source/'perf';pairs=[];A['tourPairs']=pairs;A['d11']=[]
    A['optimizationHashes']=[];A['optimizationProbe']=[]
    experiments=[('radial','src-port','src-radial'),('cell-batch','src-port','src-batch'),('batch isolation','src-radial','src-batch')]
    for piece,before,after in experiments:
        roots=[before,after]
        for tier in [1,3]:
            paths=[OUT/s/f'hash-tour/t{tier}.json.gz' for s in roots]
            if piece!='batch isolation' and all(p.exists() for p in paths):
                data={s:read(p) for s,p in zip(roots,paths)}
                A['optimizationHashes'].append({'piece':piece,'before':before,'after':after,'tier':tier,'minutes':data[before]['minutes'],
                    'hashes':{s:r['stateHash'] for s,r in data.items()},'exactHashes':{s:r.get('exactStateHash') for s,r in data.items()},
                    'sameState':data[before]['stateHash']==data[after]['stateHash'] and bool(data[before].get('exactStateHash')) and data[before]['exactStateHash']==data[after].get('exactStateHash'),
                    'sameTour':data[before]['tourHash']==data[after]['tourHash']})
            for index in range(4):
                paths={s:OUT/s/f'probe-{before}-vs-{after}/t{tier}-p{index}.json.gz' for s in roots}
                if not all(p.exists() for p in paths.values()):continue
                data={s:read(p) for s,p in paths.items()};runs={s:read(str(p).replace('.json.gz','.run.json')) for s,p in paths.items()}
                assert runs[before]['ended']<=runs[after]['started'] or runs[after]['ended']<=runs[before]['started']
                A['optimizationProbe'].append({'piece':piece,'before':before,'after':after,'tier':tier,'pair':index,'values':{s:perf_values(d) for s,d in data.items()},
                    'sameState':data[before]['stateHash']==data[after]['stateHash']})
    pieces=read(OUT/source/'manifest.json').get('pieces',[])
    selected=[r for r in A['optimizationHashes'] if r['piece'] in pieces]
    wanted=set(pieces)&{'radial','cell-batch'}
    if wanted:
        gate('Retained optimization state identity',len(selected)==len(wanted)*len([1,3]) and all(r['sameState'] and r['sameTour'] for r in selected),
             f'{sum(r["sameState"] and r["sameTour"] for r in selected)}/{len(selected)} matched full-tour hashes')
    proof=OUT/'proofs/batch-versus-port.json.gz';A['jobProof']=read(proof) if proof.exists() else {}
    if 'cell-batch' in pieces:
        gate('Batched job exact-work proof',A['jobProof'].get('identical',False),'Every synthetic bounded resume must match the original job state and frontier')
    if (dest/'PAIRS.json').exists():
        planned=read(dest/'PAIRS.json')
        for tier in [1,3]:
            for index in range(4):
                attempts=[]
                for record in [r for r in planned if r['tier']==tier and r['pair']==index]:
                    attempt=record['attempt'];data={};runs={}
                    for version in ['CD3','CD8']:
                        prefix=dest/f'tour-t{tier}-p{index}-r{attempt}-{version}'
                        data[version]=read(str(prefix)+'.json');runs[version]=read(str(prefix)+'.run.json')
                    assert all(r['exit']==0 for r in runs.values())
                    assert data['CD3']['tourHash']==data['CD8']['tourHash']
                    assert [r['player'] for r in data['CD3']['rows']]==[r['player'] for r in data['CD8']['rows']]
                    assert runs['CD3']['ended']<=runs['CD8']['started'] or runs['CD8']['ended']<=runs['CD3']['started']
                    attempts.append({'attempt':attempt,'order':record['order'],'passes':perf_passes(data['CD3'],data['CD8']),
                        'values':{v:dict(perf_values(d),stateHash=d['stateHash'],hostMean=st.mean(s['load'] for s in runs[v].get('hostCpu',[]) ) if runs[v].get('hostCpu') else None,
                                         nonFinite=d['nonFiniteSamples'],dtZeroProbe=d['dtZeroProbe']) for v,d in data.items()}})
                if attempts:
                    passed=all(attempts[0]['passes'].values()) or len(attempts)==3 and all(all(a['passes'].values()) for a in attempts[1:])
                    pairs.append({'tier':tier,'pair':index,'attempts':attempts,'pass':passed})
    complete=len(pairs)==len([1,3])*4
    for metric,title in [('heap','Load heap'),('growth','Tour growth'),('gc','Major GC'),('build','Build time'),('max','Frame maximum'),('p99','Frame p99')]:
        resolved=[p['attempts'][0]['passes'][metric] or len(p['attempts'])==3 and all(a['passes'][metric] for a in p['attempts'][1:]) for p in pairs]
        gate(title,complete and all(resolved),f'{sum(resolved)}/{len(resolved)} original pairs pass, or both prescribed reruns pass')
    gate('CPU/memory complete-pair rule',complete and all(p['pass'] for p in pairs),f'{sum(p["pass"] for p in pairs)}/{len(pairs)} complete pairs pass')
    for index in range(3):
        paths={v:dest/f'd11-p{index}-{v}.json.gz' for v in ['live','CD8']}
        if not all(p.exists() for p in paths.values()):continue
        data={v:read(p) for v,p in paths.items()}
        assert [(r['center'],r['frames']) for r in data['live']['results']]==[(r['center'],r['frames']) for r in data['CD8']['results']]
        totals={v:sum(r['meanMs']*r['frames']/1000 for r in d['results']) for v,d in data.items()}
        A['d11'].append({'pair':index,'values':totals,'ratio':totals['CD8']/totals['live']})
    ratio=st.median(r['ratio'] for r in A['d11']) if A['d11'] else None
    gate('D11 CPU versus live',len(A['d11'])==3 and ratio<=1.2,'Unavailable' if ratio is None else f'Paired median {ratio:.3f}×')
    gate('Finite and zero-delta tour state',complete and all(not d['nonFinite'] and not d['dtZeroProbe']['nanAfterDt0'] and not d['dtZeroProbe']['nanAfter2Frames']
        for p in pairs for a in p['attempts'] for d in a['values'].values()),'All original and rerun tours retain finite state and the populated zero-delta probe')
    A['profiles']=[]
    for tier in [1,3]:
        profiledata={}
        for version in ['CD3','CD8']:
            path=dest/f'profile-t{tier}-{version}.cpuprofile'
            if not path.exists() and not Path(str(path)+'.gz').exists():continue
            register(path);nodes={n['id']:n for n in items(path,'nodes.item')};counts=collections.Counter()
            for sample,delta in zip(items(path,'samples.item'),items(path,'timeDeltas.item')):
                frame=nodes[sample]['callFrame'];counts[frame['functionName'],frame['url'].replace('\\','/').split('/')[-1]]+=delta/1000
            profiledata[version]=counts
        if len(profiledata)==2:
            functions=set(profiledata['CD3'])|set(profiledata['CD8'])
            rows=[{'function':f[0],'file':f[1],'CD3selfMs':profiledata['CD3'][f],'CD8selfMs':profiledata['CD8'][f],
                   'addedMs':profiledata['CD8'][f]-profiledata['CD3'][f]} for f in functions]
            A['profiles'].append({'tier':tier,'functions':sorted(rows,key=lambda r:-r['addedMs'])})


def add_browser(A,gates,gate,source):
    dest=OUT/('browser-'+source);path=dest/'fps.json';A['fps']=[]
    data=read(path) if path.exists() else {'rows':[]}
    complete=len(data['rows'])==len(['central','dbp','caudat'])*5*2
    for view in ['central','dbp','caudat']:
        pairs=[]
        for index in range(5):
            rows={r['version']:r for r in data['rows'] if r['view']==view and r['pair']==index}
            if set(rows)!={'live','CD8'}:continue
            assert rows['live']['ended']<=rows['CD8']['started'] or rows['CD8']['ended']<=rows['live']['started']
            pairs.append({'pair':index,'live':rows['live']['fps'],'CD8':rows['CD8']['fps'],'delta':rows['CD8']['fps']-rows['live']['fps']})
        if len(pairs)==5:
            mean=st.mean(r['delta'] for r in pairs)
            # t(.975, 4), the fixed Student distribution quantile; not a measured input.
            margin=2.7764451051977987*st.stdev(r['delta'] for r in pairs)/math.sqrt(len(pairs))
            A['fps'].append({'view':view,'pairs':pairs,'liveMean':st.mean(r['live'] for r in pairs),
                'candidateMean':st.mean(r['CD8'] for r in pairs),'meanDelta':mean,'ci95':[mean-margin,mean+margin],'pass':mean>=-1})
    gate('Chrome FPS paired mean',complete and all(r['pass'] for r in A['fps']),
         '; '.join(f'{r["view"]}: {r["meanDelta"]:.2f} FPS' for r in A['fps']) or 'Unavailable')
    errors=sum(len(r.get('errors',[])) for r in data['rows'])
    visual=dest/'visual/browser.json';A['browser']=read(visual) if visual.exists() else {}
    browser=A['browser'];current=[r for r in browser.get('runs',[]) if r['revision'] in ['current','current-night']]
    errors+=sum(len(r.get('errors',[])) for r in browser.get('runs',[]))
    A['browserErrors']=errors if data['rows'] or browser.get('runs') else None
    safe=all(not v.get('diag') and not any(v.get('trafficCheck',v.get('check',{})).get(k,0) for k in ['overlap','wrongWay']) for r in current for v in r['views'])
    gate('Chrome day/night, JS and diag',len(current)>=2 and browser.get('diagExit')==0 and browser.get('meshChecks') and browser.get('pedestrianChecks') and errors==0 and safe and not browser.get('failure'),
         f'Diag exit: {num(browser.get("diagExit"))}; JS errors: {num(A["browserErrors"])}; current day/night runs: {len(current)}')
    checks=[];served=dest/'served-source.json'
    if served.exists():
        manifests={v:read(OUT/label/'manifest.json')['files'] for v,label in [('live','src-live'),('CD8',source)]}
        for record in read(served):
            for url,d in record['files'].items():
                name=url.lstrip('/').split('?')[0]
                if name.startswith('js/') and name.endswith('.js'):
                    checks.append((d['sha256'] if isinstance(d,dict) else d)==manifests[record['version']].get(name))
    gate('Chrome immutable served source',bool(checks) and all(checks),f'{sum(checks)}/{len(checks)} served JS files match')
    reviews=dest/'visual-review.json';A['visualReview']=read(reviews) if reviews.exists() else {}
    gate('Chrome frame inspection',A['visualReview'].get('inspected',False),A['visualReview'].get('conclusion','Unavailable'))
    A['heading']={}
    day=next((r for r in reversed(current) if r['revision']=='current'),None)
    if day and day.get('avoidance',{}).get('rows'):
        from traffic_cd6_report import heading_stats
        A['heading']=heading_stats(day['avoidance']['rows'])
    gate('Moving heading follows displacement',bool(A['heading']) and A['heading']['max']<=5,
         'Unavailable' if not A['heading'] else f'p99/max {A["heading"]["p99"]:.2f}/{A["heading"]["max"]:.2f} degrees')


def render_extra(lines,A,gates,section):
    section('Held-on-green: unchanged D4 and like-for-like decomposition',[
        'The full D4 remains the gate: summed heldWhileGreen plus stillNotHeld divided by summed approach green seconds. Diagnostic exclusions do not change acceptance. Both versions remove exitFull and collides on the last comparison. Collides refines conflict only on an actual conflict-labelled interval; stale labels are removed.',
        'For simultaneous causes, each range removes every interval bearing the excluded cause at its lower endpoint and removes only intervals explained solely by excluded causes at its upper endpoint. Per-seed full values come from the measured headline. Missing cause-labelled reruns leave exclusions unavailable on both sides; historical CD5 labels are not presented as newly measured CD8 data.'],
        ['Area','Tier','Seed','Full live/CD8','Without exitFull live','Without exitFull CD8','Without exitFull+collides live','Without exitFull+collides CD8'],
        [[NAMES[r['area']],r['tier'],r['seed'],slash(r['values'][v]['full'] for v in ['live','CD8']),
          *[slash(r['values'][v]['exclExit']) for v in ['live','CD8']],*[slash(r['values'][v]['exclBoth']) for v in ['live','CD8']]] for r in A['d4']])
    if A['optimizationHashes']:
        section('Conservative pair-job optimization: state A/B',[
            'The disc scout rejects a sample pair before SAT only when enlarged circumscribed body discs cannot meet. The cell-batch scout consumes proven empty-cell candidates in runs, retaining the identical work budget prefix on every resume. Cell bounds expand for binning precision, and zero axes retain the original path. Both retain candidate order and job completion order. Minute checkpoints and final-frame hashes use unrounded scalar agent/movement/route/blocker state, alongside the original final hash. Final release gates still use the complete final source.'],
            ['Piece','Before / after','Tier','Minutes','Legacy hash before/after','SHA256 prefixes before/after','Same state','Same tour'],
            [[r['piece'],r['before']+' / '+r['after'],r['tier'],r['minutes'],slash(r['hashes'].values()),slash(h[:12] if h else None for h in r['exactHashes'].values()),r['sameState'],r['sameTour']] for r in A['optimizationHashes']])
        if A['jobProof']:
            section('Batched cells: exact-work synthetic proof',[
                'The tool executes the actual private runJob functions from both snapshots. After every bounded resume it asserts identical work remaining, candidate contents/order, row/column progress, conflict frontier and completed cache result. Cases include zero axes, dense and sparse paths, and large translated coordinates.'],
                ['Scenarios','Resumes','Consumed work units','Observed batched runs','Identical','Proof hash'],
                [[A['jobProof'][k] for k in ['scenarios','resumes','totalCandidates','observedSkipRuns','identical','proofHash']]])
        if A['optimizationProbe']:
            section('Optimization timing A/B scout',[
                'Short tours are adjacent alternating pairs after the simulation queue drains. They judge the optimization’s direction only; the following full-duration CD3 pairs are the acceptance evidence.'],
                ['Piece','Before / after','Tier','Pair','P99 ms before/after','Max frame ms before/after','Same state hash'],
                [[r['piece'],r['before']+' / '+r['after'],r['tier'],r['pair'],slash(r['values'][s]['p99'] for s in [r['before'],r['after']]),
                  slash(r['values'][s]['max'] for s in [r['before'],r['after']]),r['sameState']] for r in A['optimizationProbe']])
    section('Adjacent CPU/frame/memory pairs versus CD3',[
        'Original pairs alternate AB/BA and remain adjacent, with the simulation queue drained. A failing original pair receives both prescribed reruns; both must pass. The full pair must satisfy every metric in the same attempt. Heap is measured after build; growth is the largest tour heap minus build heap.',
        'The saved tour, player positions, finite-state checks and zero-delta probes are retained. Raw run metadata includes host CPU samples. Each row below is one complete adjacent pair attempt.'],
        ['Tier','Pair','Attempt','Order','Heap MiB 3/8','Growth MiB 3/8','Major GC ms 3/8','Build ms 3/8','Max frame ms 3/8','p99 ms 3/8','All gates'],
        [[p['tier'],p['pair'],r['attempt'],'/'.join(r['order']),*[slash(r['values'][v][m] for v in ['CD3','CD8']) for m in ['heap','growth','gc','build','max','p99']],all(r['passes'].values())]
         for p in A['tourPairs'] for r in p['attempts']])
    section('D11 CPU pairs versus live',[],['Pair','Live compute s','CD8 compute s','Ratio'],
        [[r['pair'],r['values']['live'],r['values']['CD8'],r['ratio']] for r in A['d11']])
    section('Retained physical path and approach checks',[
        gates['Admission sweep drift']['detail']+'. '+gates['Approach 326 remains exercised']['detail']+'.'],
        ['Centre','Seed','D4 live/CD8','Crossings live/CD8','Approach 326 crossing counts'],
        [[r['center'],r['seed'],slash([r['live']['D4'],r['CD8']['D4']]),slash([r['live']['D6'],r['CD8']['D6']]),
          [sum(a.get('crossings',{}).values()) for a in r['approach326']]] for r in A['sites']])
    if A['profiles']:
        section('Frame cost attribution',[
            'CPU profiles use the same saved tour. Values are sampled self time; inclusive times are not summed. The largest positive differences follow; complete function totals remain in the compressed analysis.'],
            ['Tier','Function','File','CD3 self ms','CD8 self ms','Added ms'],
            [[p['tier'],r['function'],r['file'],r['CD3selfMs'],r['CD8selfMs'],r['addedMs']] for p in A['profiles'] for r in p['functions'][:18]])
    section('Fresh-Chrome FPS pairs versus live',[
        'Each view uses fresh adjacent browsers, alternating order. Confidence intervals use Student t with the pair as replicate. Tier/GPU, raw frame intervals, host ticks, served-source hashes and JS errors are retained for every browser.'],
        ['View','Live mean FPS','CD8 mean FPS','Mean delta','Every pair delta','Paired CI95','Gate'],
        [[r['view'],r['liveMean'],r['candidateMean'],r['meanDelta'],slash(p['delta'] for p in r['pairs']),slash(r['ci95']),r['pass']] for r in A['fps']])
    section('Chrome day/night, frames and heading',[
        gates['Chrome day/night, JS and diag']['detail']+'.',A['visualReview'].get('conclusion','Frame inspection unavailable.'),
        'Heading retains every moving segment from the unchanged observer, including screenshot boundaries. No sample is discarded to improve the result.',
        json.dumps(A['heading'],ensure_ascii=False)])
    section('Tests and inherited failures',[
        'The test runner retains the original fixtures and assertions. Each launched file runs serially with its own launch guard and bounded runtime; partial or timed-out files remain failures. Planned final commands retain the baseline Node test options. After the completed base Pages build approached its outer watchdog, the prepared runner allows that file a longer outer watchdog for final validation; no assertion or per-test timeout changed. TAP totals below sum emitted per-file counters; file timeouts are shown separately. The interrupted earlier unbounded baseline attempt is preserved in tests/attempt-unbounded. The actual test exit is separate from queue completion. Failures are compared by file and test name with the unchanged starting base. Unavailable final results do not certify retained failures or passing tests.'],
        ['Run','Actual exit','Tests','Pass','Fail','Skipped','Files attempted','File timeouts'],
        [[label,r.get('testExit'),*[r.get('counts',{}).get(k) for k in ['tests','pass','fail','skipped']],len(r['fileRuns']) if 'fileRuns' in r else None,
          sum(v.get('timedOut',False) for v in r['fileRuns']) if 'fileRuns' in r else None] for label,r in A['tests'].items()])
    section('Inherited test failure names',[],['Name','Observed in base','Observed in final'],
        [[name,'yes' if name in A['tests']['base-all'].get('failures',[]) else 'no',
          ('yes' if name in A['tests']['final-all'].get('failures',[]) else 'no') if A['tests']['final-all'].get('complete') else None]
         for name in sorted(set(A['tests']['base-all'].get('failures',[]))|set(A['tests']['final-all'].get('failures',[])))])
    section('Traffic subset of the starting-base test run',[
        'This subset comes from the complete starting-base test logs. It does not replace final-source strict acceptance.'],
        ['Files','Tests','Pass','Fail','Skipped','File timeouts','All files passed'],
        [[A['baseTrafficTests']['files'],*[A['baseTrafficTests']['counts'][k] for k in ['tests','pass','fail','skipped']],
          A['baseTrafficTests']['timeouts'],A['baseTrafficTests']['allFilesPassed']]])


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('source');p.add_argument('--report',type=Path);args=p.parse_args();main(args.source,args.report)
