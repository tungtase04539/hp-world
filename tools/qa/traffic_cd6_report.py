"""Recompute CD6 report and all gates from immutable raw outputs, never summaries.

python tools/qa/traffic_cd6_report.py --source src-p12
The report, compressed per-episode appendix and input hashes are reproducible.
Missing/incomplete final evidence is an error, not an implicit passing gate.
"""
from __future__ import annotations
import argparse, collections, csv, gzip, hashlib, io, json, math, re, statistics as st
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from traffic_cd6_work import ROOT, OUT
from traffic_cd6_accept import pair_values, pair_pass
import traffic_cd5_report as old

INPUTS={}
def raw(path):
    path=Path(path)
    if not path.exists():path=Path(str(path)+'.gz')
    b=path.read_bytes();INPUTS[str(path)]={'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b)}
    return gzip.decompress(b) if path.suffix=='.gz' else b
def read(path):return json.loads(raw(path).decode('utf-8-sig'))
def text(path):
    b=raw(path);return b.decode('utf-16' if b[:2] in [b'\xff\xfe',b'\xfe\xff'] else 'utf-8-sig')
def gzwrite(path,data):Path(path).write_bytes(gzip.compress(json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()))
def table(headers,rows):return old.table(headers,rows)
def num(v,n=2):return old.num(v,n)
def quantile(xs,p):return sorted(xs)[min(len(xs)-1,int(p*len(xs)))]

def heading_stats(samples):
    slips=[];gaps=[];segments=[]
    # The unchanged browser observer collects 24 RAF rows per screenshot.
    for index,(a,b) in enumerate(zip(samples,samples[1:]),1):
        if math.hypot(b['x']-a['x'],b['z']-a['z'])<=.01 or b['v']<=.5:continue
        direction=math.atan2(b['x']-a['x'],b['z']-a['z'])
        slips.append(math.degrees(abs((direction-b['h']+math.pi)%(2*math.pi)-math.pi)));gaps.append(b['t']-a['t'])
        segments.append({'index':index,'slipDegrees':slips[-1],'gapMs':gaps[-1],'screenshotBoundary':index%24==0})
    return {'samples':len(samples),'movingSegments':len(slips),'median':st.median(slips),'p99':quantile(slips,.99),'max':max(slips),
        'sampleGapMedianMs':st.median(gaps),'sampleGapMaxMs':max(gaps),
        'withinShotMax':max(s['slipDegrees'] for s in segments if not s['screenshotBoundary']),
        'acrossShotMax':max(s['slipDegrees'] for s in segments if s['screenshotBoundary']),
        'largestSegments':sorted(segments,key=lambda s:-s['slipDegrees'])[:6]}

def profile(path):
    d=read(path);nodes={n['id']:n for n in d['nodes']};counts=collections.Counter()
    for node,delta in zip(d['samples'],d['timeDeltas']):
        f=nodes[node]['callFrame'];counts[f['functionName'],f['url'].replace('\\','/').split('/')[-1]]+=delta/1000
    return counts

def main(source):
    O=OUT.parent;A={'source':source,'matrix':[],'means':[],'seedFailures':[],'d4':[],'d7':[],
        'locks':[],'tourPairs':[],'cpuPairs':[],'profiles':[],'sites':[]};gates={};lines=[]
    def gate(name,passed,detail):gates[name]={'pass':bool(passed),'detail':detail}
    def section(title,paragraphs=(),headers=None,rows=None):
        lines.extend(['','## '+title,'']);lines.extend(paragraphs)
        if headers:lines.extend(['',table(headers,rows)])
    sources={label:read(OUT/label/'manifest.json') for label in [source,'src-live-exact','src-cd3-exact','src-cd5-exact','src-live-blob','src-cd3-blob','src-cd5-blob']}
    A['sourceLineEndings']=[]
    for label in ['live','cd3','cd5']:
        archive=OUT/f'src-{label}-exact';canonical=OUT/f'src-{label}-blob';same=[];changed=0
        for name in sources['src-'+label+'-blob']['files']:
            a=(archive/name).read_bytes();b=(canonical/name).read_bytes()
            same.append(a.replace(b'\r\n',b'\n')==b.replace(b'\r\n',b'\n'));changed+=a!=b
        A['sourceLineEndings'].append({'version':label,'files':len(same),'onlyLineEndings':all(same),'byteDifferentFiles':changed})
    gate('Archive versus literal Git blob identity',all(r['onlyLineEndings'] for r in A['sourceLineEndings']),
        '; '.join(r['version']+': '+str(r['byteDifferentFiles'])+'/'+str(r['files'])+' files differ only in CRLF/LF' for r in A['sourceLineEndings']))
    final_files={str(p.relative_to(ROOT)).replace('\\','/'):hashlib.sha256(p.read_bytes()).hexdigest() for p in (ROOT/'js').rglob('*.js')}
    tree_same=final_files==sources[source]['files']
    gate('Measured product equals final tree',tree_same,'Every JS file checked against the immutable source manifest')
    observed=OUT/(source+'-observed');expected_hashes=sources[source]['files'].copy()
    transformed_names={'js/traffic.js','js/traffic_control.js'};transformed_same=True
    for name in transformed_names:
        code=(OUT/source/name).read_text(encoding='utf-8')
        if name=='js/traffic.js':
            code=code.replace('export function createTraffic(', 'function baseCreateTraffic(')
            code=code.replace('if(!wasKilled && a.kill)recovered++;','if(!wasKilled && a.kill){a.__cd5Recovered=true;recovered++;}')
            code+='\nimport {observe} from "'+(observed/'diagnostic.mjs').as_uri()+'";\nexport function createTraffic(...args){return observe(baseCreateTraffic(...args));}\n'
        else:
            code=code.replace("blocked=true;a.holdReason='conflict';a.conflictBlocker=owner;break;", "blocked=true;a.holdReason='conflict';a.__heldBranch=hit.reason||'conflict';a.conflictBlocker=owner;break;")
        transformed_same &= (observed/name).read_text(encoding='utf-8')==code
    diagnostic=text(O/'cd5/diagnostic.mjs').replace('\r\n','\n')
    start=diagnostic.index('  if(frame%600===0');end=diagnostic.index('  const present=',start)
    diagnostic=diagnostic[:start]+diagnostic[end:]
    observed_hashes={str(p.relative_to(observed)).replace('\\','/'):hashlib.sha256(p.read_bytes()).hexdigest() for p in (observed/'js').rglob('*.js')}
    gate('Instrumentation transformation',transformed_same and observed_hashes.keys()==expected_hashes.keys()
        and all(observed_hashes[k]==v for k,v in expected_hashes.items() if k not in transformed_names)
        and (observed/'diagnostic.mjs').read_text(encoding='utf-8')==diagnostic,
        'Only the read-only observer wrapper, recovery label and conflict subtype differ from the measured product')
    d15={};d30={};frozen=None;neutral=[];closure=[]
    for tier in [1,3]:
        for seed in [1,2,3]:
            versions={v:read(O/p.format(t=tier,s=seed)) for v,p in {
                'live':'cd2/pending-owner-matrix-live/t{t}-s{s}.json',
                'CD':'cd-final-v5/cd-final-v5-t{t}-s{s}.json',
                'CD5':'cd5/final3/t{t}-s{s}.json'}.items()}
            versions['CD6']=read(OUT/f'matrix-{source}-15/t{tier}-s{seed}.json');d15[tier,seed]=versions
            long={'live':read(O/f'cd3/d7-live/t{tier}-s{seed}.json'),
                'CD6':read(OUT/f'matrix-{source}-30/t{tier}-s{seed}.json')};d30[tier,seed]=long
            labelled={v:read(OUT/f'd4-{source}/{v}-t{tier}-s{seed}.json') for v in ['live','CD6']}
            for minutes,group in [(15,versions),(30,long)]:
                for version,data in group.items():
                    frozen=frozen or data['harnessHashes'];closure.append(data['harnessHashes']==frozen)
                    if version=='CD6':
                        closure.extend(hashlib.sha256((OUT/(source+'-observed')/'js'/k).read_bytes()).hexdigest()==v for k,v in data['sourceHashes'].items())
                diags=read(OUT/f'matrix-{source}-{minutes}/t{tier}-s{seed}.diag.json')
                assert len(diags)==len(group['CD6']['results'])==len(old.NAMES)
                for i,dg in enumerate(diags):
                    r=group['CD6']['results'][i]
                    A['locks'].append({'area':old.NAMES[i],'tier':tier,'seed':seed,'minutes':minutes,
                        'max':dg['maxStationary'],'over120':len(dg['over120']),
                        'cycles':len(dg['cycles']),'cycleSamples':sum(c['samples'] for c in dg['cycles']),
                        'recovery':r['recoveredKills'],'liveRecovery':group['live']['results'][i]['recoveredKills'],
                        'safety':{k:r['globalMetrics'][k] for k in old.SAFETY},'check':r['check'],
                        'headDisagree':group['CD6']['summary']['heads']['disagreeFrac'],
                        'cycleDetails':dg['cycles'],'episodes':old.episodes(dg)})
            cd4=read(O/f'cd4/final/t{tier}-s{seed}.json')
            cd4diag=read(O/f'cd4/final/t{tier}-s{seed}.diag.json')
            cd5diag=read(O/f'cd5/final3/t{tier}-s{seed}.diag.json')
            diag=read(OUT/f'matrix-{source}-15/t{tier}-s{seed}.diag.json')
            for i,area in enumerate(old.NAMES):
                values={v:old.metrics(d['results'][i]) for v,d in versions.items()}
                A['matrix'].append({'area':area,'tier':tier,'seed':seed,'values':values})
                for against in ['live','CD']:
                    if against=='CD' and i==1:continue
                    for k in old.METRICS:
                        if old.worse(values['CD6'][k],values[against][k],k):
                            A['seedFailures'].append({'area':area,'tier':tier,'seed':seed,'against':against,
                                'metric':k,'baseline':values[against][k],'candidate':values['CD6'][k]})
                row={'area':area,'tier':tier,'seed':seed,'values':{},'branches':{}}
                for v in ['live','CD6']:
                    r=labelled[v]['results'][i];neutral.append(old.metrics(r)==values[v])
                    g,h,original_flags,still=old.held(r)
                    # collides refines the generic conflict label; it is not a
                    # second, independently sufficient cause for that hold.
                    flags={}
                    for label,seconds in original_flags.items():
                        parts=label.split('+')
                        if 'collides' in parts:
                            # The diagnostic field can outlive an earlier
                            # conflict. It refines only an ACTUAL conflict hold.
                            discard='conflict' if 'conflict' in parts else 'collides'
                            parts=[p for p in parts if p!=discard]
                        key='+'.join(parts);flags[key]=flags.get(key,0)+seconds
                    any_exit=sum(s for k,s in flags.items() if 'exitFull' in k)
                    only_exit=flags.get('exitFull',0)
                    any_both=sum(s for k,s in flags.items() if 'exitFull' in k or 'collides' in k)
                    only_both=sum(s for k,s in flags.items() if set(k.split('+'))<={'exitFull','collides'})
                    row['values'][v]={'full':100*h/g,'exclExit':[100*(h-any_exit)/g,100*(h-only_exit)/g],
                        'exclExitCollides':[100*(h-any_both)/g,100*(h-only_both)/g],
                        'flagsSeconds':original_flags,'refinedFlagsSeconds':flags,'greenSeconds':g,'stillNotHeldSeconds':still}
                for v,data,diagnostic in [('CD4',cd4,cd4diag),('CD5',versions['CD5'],cd5diag),('CD6',versions['CD6'],diag)]:
                    g,h,flags,_=old.held(data['results'][i]);ex=sum(s for k,s in flags.items() if 'exitFull' in k)
                    row['values'].setdefault(v,{'full':100*h/g,'exclExit':[100*(h-ex)/g]*2})
                    row['branches'][v]={k:100*s/max(1,diagnostic[i]['green']) for k,s in diagnostic[i]['held'].items()}
                A['d4'].append(row)
                vals={}
                for v,d in long.items():
                    gm=d['results'][i]['globalMetrics'];cm,sm=gm['crossingMinutes'],gm['stoppedByMinute'];assert len(cm)==len(sm)==30
                    early,late=st.mean(cm[2:8]),st.mean(cm[24:30])
                    vals[v]={'early':early,'late':late,'stopped29':sm[29],'oldRatio':late/early if early else None}
                A['d7'].append({'area':area,'tier':tier,'seed':seed,'values':vals,
                    'pass':vals['CD6']['late']>=vals['live']['late'] and vals['CD6']['stopped29']<=vals['live']['stopped29']})
    for area in old.NAMES:
        for tier in [1,3]:
            rows=[r for r in A['matrix'] if r['area']==area and r['tier']==tier]
            values={v:{k:st.mean(r['values'][v][k] for r in rows) for k in old.METRICS} for v in ['live','CD','CD5','CD6']}
            A['means'].append({'area':area,'tier':tier,'values':values,
                'liveFails':[k for k in old.METRICS if old.worse(values['CD6'][k],values['live'][k],k,1)],
                'retentionFails':[k for k in old.METRICS if area!='ĐBP' and old.worse(values['CD6'][k],values['CD'][k],k)]})
    gate('Frozen observer and neutral labels',all(closure) and all(neutral),f'Closure checks {sum(closure)}/{len(closure)}; D4 metric neutrality {sum(neutral)}/{len(neutral)}')
    gate('D means against live',all(not r['liveFails'] for r in A['means']),'; '.join(r['area']+' T'+str(r['tier'])+': '+','.join(r['liveFails']) for r in A['means'] if r['liveFails']) or 'All means pass')
    for against,title in [('live','Per-seed live bound'),('CD','Retention against CD')]:
        bad=[r for r in A['seedFailures'] if r['against']==against]
        gate(title,not bad and (against!='CD' or all(not r['retentionFails'] for r in A['means'])),f'{len(bad)} metric/seed regressions')
    gate('Revised D7',all(r['pass'] for r in A['d7']),f"{sum(r['pass'] for r in A['d7'])}/{len(A['d7'])} cells")
    gate('Matrix no stationary >120 s',all(r['max']<=120 for r in A['locks']),f"Maximum {max(r['max'] for r in A['locks']):.2f} s")
    gate('Matrix zero wait-for cycles',all(not r['cycleSamples'] for r in A['locks']),f"{sum(r['cycleSamples'] for r in A['locks'])} cycle samples")
    gate('Matrix recoveries ≤ live',all(r['recovery']<=r['liveRecovery'] for r in A['locks']),f"{sum(r['recovery']>r['liveRecovery'] for r in A['locks'])} failing cells")
    gate('Continuous safety and heads',all(not r['headDisagree'] and not any(r['safety'].values()) for r in A['locks']),f"All continuous safety counters across {len(A['locks'])} cells must be zero")
    print('matrix and D4 read',flush=True)

    harness=read(OUT/'HARNESS_ANALYSIS.json.gz');A['harness']=harness
    for path,digest in harness['sourceHashes'].items():
        assert hashlib.sha256(Path(path).read_bytes()).hexdigest()==digest
        INPUTS[path]={'sha256':digest,'bytes':Path(path).stat().st_size}
    A['blobRepeatIdentity']=[];plan_count=len(read(O/'cd5/deadend-plan.json.gz')['plan'])
    for version in ['live','cd5']:
        for tier in [1,3]:
            for index in range(plan_count):
                paths=[OUT/f'seeded-harness/{tag}-t{tier}-b{index}.json.gz' for tag in [version,version+'-blob']]
                digests=[]
                for path in paths:
                    data=raw(path)
                    normalized,n=re.subn(rb'("source"\s*:\s*)"(?:[^"\\]|\\.)*"',rb'\1"<source-root>"',data,count=1)
                    assert n==1
                    digests.append(hashlib.sha256(normalized).hexdigest())
                A['blobRepeatIdentity'].append({'version':version,'tier':tier,'bubble':index,'paths':[str(p) for p in paths],
                    'normalizedPayloadHashes':digests,'equal':digests[0]==digests[1]})
    del data,normalized
    harness_current=[r for r in harness['table'] if r['version']=='CD6'];assert len(harness_current)==2*plan_count
    for k,title in [('max','Harness maximum versus live'),('episodes','Harness episode count versus live'),('recovery','Harness recoveries ≤ live'),('cycles','Harness cycles ≤10 s'),('spurs','Dead-end spur stationary ≤120 s')]:
        gate(title,all(r['passes'][k] for r in harness_current),f"{sum(r['passes'][k] for r in harness_current)}/{len(harness_current)} bubble × tier cells")
    remaining=sum(c['episodes'] for c in harness['counts'] if c['version']=='CD6' and c['class']!='c')
    gate('Every remaining lock has live map proof',remaining==0,f'{remaining} class (a), (b) or (d) episodes remain')
    gate('Harness body safety',all(r['overlapSamples']==0 for r in harness_current),f"{sum(r['overlapSamples'] for r in harness_current)} sampled body overlaps")
    harness_keyed={(r['version'],r['tier'],r['bubble']):r for r in harness['table']}
    A['knownSpurs']=[]
    for r in harness_current:
        baseline=harness_keyed['CD5',r['tier'],r['bubble']]
        for spur in baseline['spurDetails']:
            if spur['edge'] not in [411,681]:continue
            candidate=next((s for s in r['spurDetails'] if s['edge']==spur['edge']),None)
            assert candidate is not None,'Known spur must retain its observer coverage'
            A['knownSpurs'].append({'edge':spur['edge'],'tier':r['tier'],'bubble':r['bubble'],'center':r['center'],
                'CD5':spur,'CD6':candidate})
    # Emit one reviewable record for EVERY long episode; full changing chains
    # remain in the companion JSON, without discarding repeated dependencies.
    episodes=read(OUT/'LOCK_CLASSIFICATIONS.json.gz');csvbuf=io.StringIO();writer=csv.writer(csvbuf)
    writer.writerow(['version','tier','bubble','center','id','kind','edge','direction','location','start_s','max_s','ended','class','basis','first_wait_chain','live_map_proof'])
    top=[]
    for e in episodes:
        first=e['chains'][0]['vehicles'] if e['chains'] else [e]
        chain='; '.join(str(v['id'])+':'+str(v.get('kind',v['type']))+'@'+str(v['edge'])+' -> '+','.join(w['reason']+':'+str(w['to']) for w in v['waits']) for v in first)
        writer.writerow([e['version'],e['tier'],e['bubble'],e['center'],e['id'],e.get('kind'),e['edge'],e['dir'],[e['x'],e['z']],e['start'],e['max'],e['ended'],e['classification'],e['basis'],chain,json.dumps(e['classCProof'])])
        if e['version']=='CD6' and e['classification']!='c':top.append({k:v for k,v in e.items() if k not in ['chains','causes']})
    (OUT/'LOCK_EPISODES.csv.gz').write_bytes(gzip.compress(csvbuf.getvalue().encode('utf-8-sig')))
    A['largestUnresolved']=sorted(top,key=lambda e:-e['max'])[:20];A['episodeCount']=len(episodes);del episodes

    for tier in [1,3]:
        for index in range(4):
            attempts=[]
            for attempt in [0,1,2]:
                prefix=OUT/f'perf-{source}/tour-t{tier}-p{index}-r{attempt}'
                if attempt and all(attempts[0]['passes'].values()):break
                data={v:read(str(prefix)+'-'+v+'.json') for v in ['CD3','CD6']}
                runs={v:read(str(prefix)+'-'+v+'.run.json') for v in data}
                assert all(r['exit']==0 for r in runs.values())
                assert data['CD3']['tourHash']==data['CD6']['tourHash']
                assert [r['player'] for r in data['CD3']['rows']]==[r['player'] for r in data['CD6']['rows']]
                assert runs['CD3']['ended']<=runs['CD6']['started'] or runs['CD6']['ended']<=runs['CD3']['started']
                values={v:{**pair_values(d),'endGrowth':d['rows'][-1]['heapMB']-d['heapBuiltMB'],
                    'hostMean':st.mean(s['load'] for s in runs[v]['hostCpu']),
                    'forcedMajorMax':max([0]+[e['ms'] for e in d['gcEvents'] if e['kind']==4 and e['flags']&4]),
                    'dtZeroProbe':d['dtZeroProbe'],'nonFinite':d['nonFiniteSamples']} for v,d in data.items()}
                passes=pair_pass(data['CD3'],data['CD6'])
                attempts.append({'attempt':attempt,'values':values,'passes':passes,'tourHash':data['CD3']['tourHash']})
            A['tourPairs'].append({'tier':tier,'pair':index,'attempts':attempts,
                'pass':all(attempts[0]['passes'].values()) or len(attempts)==3 and all(all(a['passes'].values()) for a in attempts[1:])})
    for k,title in [('heap','Load heap'),('growth','Tour growth'),('gc','Major GC'),('build','Build time'),('max','Frame maximum'),('p99','Frame p99')]:
        resolved=[p['attempts'][0]['passes'][k] or len(p['attempts'])==3 and all(a['passes'][k] for a in p['attempts'][1:]) for p in A['tourPairs']]
        gate(title,all(resolved),f'{sum(resolved)}/{len(resolved)} original pairs pass or both prescribed reruns pass this limit')
    gate('CPU/memory complete-pair rule',all(p['pass'] for p in A['tourPairs']),f"{sum(p['pass'] for p in A['tourPairs'])}/{len(A['tourPairs'])} complete pairs pass")
    for index in range(3):
        ds={v:read(OUT/f'perf-{source}/cpu-t3-p{index}-{v}.json') for v in ['live','CD6']}
        assert [(r['center'],r['frames']) for r in ds['live']['results']]==[(r['center'],r['frames']) for r in ds['CD6']['results']]
        totals={v:sum(r['meanMs']*r['frames']/1000 for r in d['results']) for v,d in ds.items()}
        A['cpuPairs'].append({'pair':index,'totals':totals,'ratio':totals['CD6']/totals['live']})
    gate('D11 ≤1.2× live',st.median(r['ratio'] for r in A['cpuPairs'])<=1.2,f"Paired median {st.median(r['ratio'] for r in A['cpuPairs']):.3f}×")
    for tier in [1,3]:
        profiles={v:profile(OUT/f'profiles/{v}-t{tier}.cpuprofile') for v in ['cd3','cd5']}
        profile_data={v:read(OUT/f'profiles/{v}-t{tier}.json') for v in profiles}
        profile_runs={v:read(OUT/f'profiles/{v}-t{tier}.run.json') for v in profiles}
        assert all(d['tourHash']==A['tourPairs'][0]['attempts'][0]['tourHash'] and int(d['tier'])==tier
            and Path(d['jsDir']).resolve()==(OUT/f'src-{v}-exact/js').resolve()
            and profile_runs[v]['exit']==0 for v,d in profile_data.items())
        keys=set(profiles['cd3'])|set(profiles['cd5'])
        diffs=[{'function':k[0],'file':k[1],'CD3selfMs':profiles['cd3'][k],'CD5selfMs':profiles['cd5'][k],
            'addedMs':profiles['cd5'][k]-profiles['cd3'][k]} for k in keys]
        A['profiles'].append({'tier':tier,'largestAdded':sorted(diffs,key=lambda r:-r['addedMs'])[:18],
            'allFunctions':sorted(diffs,key=lambda r:-r['addedMs'])})
    repeats=[]
    for path in sorted((OUT/'cd5-trace-repeats').glob('*.json.gz')):
        d=read(path);log=text(path.with_name(path.name.replace('.json.gz','.log')))
        g=max((e for e in d['gcEvents'] if e['kind']==4),key=lambda e:e['ms'])
        repeats.append({'run':path.stem,'tier':d['tier'],'build':d['buildMs'],'maxGC':g,
            'traceForced':len(re.findall(r'testing; GC in old space requested',log))})
    assert len(repeats)>=6;A['cd5TraceRepeats']=repeats
    old_gc=read(O/'cd5/perf-final3/tour-t1-p1-CD5.json');old_build=read(O/'cd5/perf-final3/tour-t1-p0-CD5.json')
    A['oldOutliers']={'major':max((e for e in old_gc['gcEvents'] if e['kind']==4),key=lambda e:e['ms']),
        'build':old_build['buildMs']}
    print('performance read',flush=True)

    fps=read(OUT/f'browser-{source}/fps.json');assert len(fps['rows'])==30
    served=read(OUT/f'browser-{source}/served-source.json');source_checks=[]
    for server in served:
        expected=sources['src-live-blob' if server['version']=='live' else source]['files']
        source_checks.extend(expected.get(name)==digest for name,digest in server['files'].items())
    A['browserSource']=served
    gate('Chrome served immutable source',len(served)==2 and bool(source_checks) and all(source_checks),f'{sum(source_checks)}/{len(source_checks)} served JS hashes match exact source manifests')
    A['fps']=[]
    for view in ['central','dbp','caudat']:
        pairs=[]
        for index in range(5):
            pair={v:next(r for r in fps['rows'] if (r['view'],r['pair'],r['version'])==(view,index,v)) for v in ['live','CD6']}
            assert (pair['live']['tier'],pair['live']['gpu'])==(pair['CD6']['tier'],pair['CD6']['gpu'])
            pairs.append({'live':pair['live']['fps'],'CD6':pair['CD6']['fps'],'delta':pair['CD6']['fps']-pair['live']['fps']})
        mean=st.mean(p['delta'] for p in pairs);margin=2.7764451051977987*st.stdev(p['delta'] for p in pairs)/math.sqrt(len(pairs))
        A['fps'].append({'view':view,'pairs':pairs,'liveMean':st.mean(p['live'] for p in pairs),'candidateMean':st.mean(p['CD6'] for p in pairs),
            'meanDelta':mean,'ci95':[mean-margin,mean+margin],'pass':mean>=-1})
    gate('Chrome paired mean FPS ≥−1',all(r['pass'] for r in A['fps']),'; '.join(r['view']+': '+num(r['meanDelta'])+' FPS' for r in A['fps']))
    browser=read(OUT/f'browser-{source}/visual/browser.json');A['browser']=browser
    visual_observer=raw(OUT/f'browser-{source}/visual-observer.mjs')
    original_visual=raw(O/'cd5/browser.mjs')
    expected_visual=original_visual.decode('utf-8').replace(
        'file:///C:/Users/Admin/hp-world-work/traffic-cd-out/cd4/qa_host.mjs',
        (ROOT/'tools/qa/traffic_cd6_host.mjs').as_uri()).encode('utf-8')
    gate('Chrome visual observer preserved',visual_observer==expected_visual,'Only the immutable-source host import differs from the CD5 observer')
    browser_current=[r for r in browser['runs'] if r['revision'] in ['current','current-night']]
    errors=sum(len(r.get('errors',[])) for r in browser['runs'])+sum(len(r.get('errors',[])) for r in fps['rows'])
    safe=all(not v.get('diag') and not any(v.get('trafficCheck',v.get('check',{})).get(k,0) for k in ['overlap','wrongWay']) for r in browser_current for v in r['views'])
    gate('Chrome day/night, JS and diag',browser.get('diagExit')==0 and browser.get('meshChecks') and browser.get('pedestrianChecks') and errors==0 and safe and not browser.get('failure'),f"diag {browser.get('diagExit')}; JS errors {errors}; all views retain tier/GPU metadata")
    samples=next(r for r in reversed(browser_current) if r['revision']=='current')['avoidance']['rows']
    A['heading']=heading_stats(samples)
    cd5_browser=read(O/'cd5/browser3/browser.json')
    A['headingCD5']=heading_stats(next(r for r in reversed(cd5_browser['runs']) if r['revision']=='current')['avoidance']['rows'])
    gate('Moving heading follows displacement',A['heading']['max']<=5,f"Avoidance slip p99/max {A['heading']['p99']:.2f}/{A['heading']['max']:.2f} degrees; maximum limit 5 degrees")
    review=read(OUT/f'browser-{source}/visual-review.json');A['visualReview']=review
    gate('Chrome frame inspection',bool(review.get('inspected')),review.get('conclusion',''))
    sweeps=[read(OUT/f'aux-{source}/sweep-{i}.json') for i in range(len(old.NAMES))];A['sweeps']=sweeps
    gate('Admission sweep drift',all(r['lonOver1']==0 for r in sweeps),f"Maximum longitudinal error {max(r['lonMax'] for r in sweeps):.3f} m")
    for seed in [1,2]:
        ds=read(OUT/f'aux-{source}/sites-t3-s{seed}.json')
        live=read(O/f'cd4/verify/live-sites/t3-s{seed}.json')
        for i,r in enumerate(ds['results']):
            refs=[a for j in r['junctionDetail']['junctions'] for a in j['approaches'] if a['ref']==326]
            A['sites'].append({'center':r['center'],'seed':seed,'live':old.metrics(live['results'][i]),'CD6':old.metrics(r),'approach326':refs})
    a326=[a for r in A['sites'] for a in r['approach326']]
    gate('Approach 326 remains exercised',bool(a326) and all(sum(a.get('crossings',{}).values())>0 for a in a326),'Raw per-approach crossings retained in REPORT_ANALYSIS')
    testlog=text(OUT/('tests-final-'+source.removeprefix('src-')+'.log'));A['tests']={k:int(re.findall(rf'(?:ℹ |# ){k} (\d+)',testlog)[-1]) for k in ['tests','pass','fail','skipped']}
    gate('CD5 strict and complete test suite',A['tests']['tests']==A['tests']['pass'] and A['tests']['fail']==A['tests']['skipped']==0,f"{A['tests']['pass']}/{A['tests']['tests']}")
    gate('Zero-delta and finite tour state',all(not a['values']['CD6']['nonFinite'] and not a['values']['CD6']['dtZeroProbe']['nanAfterDt0'] and not a['values']['CD6']['dtZeroProbe']['nanAfter2Frames'] for p in A['tourPairs'] for a in p['attempts']), 'Every paired final-source tour plus the unchanged populated-fleet zero-delta regression; tour zero-delta probes also retain their fleet counts')
    A['gates']=gates;A['inputManifest']=INPUTS.copy();failed=[name for name,g in gates.items() if not g['pass']]

    lines=['# TRAFFIC-CD6 — live lock baselines, ownership lifecycle and frame costs','',
        f'Generated {datetime.now(timezone.utc).isoformat()}; base `059b1d70`; immutable final product `{source}`. No push or deploy.','',
        '**Verdict: '+('GO' if not failed else 'NO-GO')+'.** '+('; '.join(failed) if failed else 'All measured gates pass.')+'.','',
        f'Evidence: `{OUT.as_posix()}`. Every measured number below is recomputed by `tools/qa/traffic_cd6_report.py` from raw evidence. `REPORT_INPUTS.json` records hashes; `REPORT_ANALYSIS.json.gz` retains all cells, failures and decompositions.','',
        f"The headline maximum stationary time is {max(r['max'] for r in A['locks']):.2f} s; {sum(r['max']>120 for r in A['locks'])}/{len(A['locks'])} cells exceed the stop limit. The harness retains {remaining} class-(a)/(b)/(d) episodes requiring a fix. Frame p99: {gates['Frame p99']['detail']}. These failures prevent release despite the passing strict test suite."]
    section('Measurement and changes',[
        'Live is the literal `17b43484` Git blob closure; CD5 is `059b1d70`; CD3 is `b8ba9f3d`. Final live/CD5 harness sources are exported with git cat-file, bypassing Windows checkout conversion. Chrome live already served literal Git blobs. Historical CPU/profile snapshots used git archive, which applied CRLF conversion; every archived JS file is checked against the raw blob after line-ending normalization. The original timed runs are retained. '+gates['Archive versus literal Git blob identity']['detail']+'.',
        'The final dead-end observer is identical for every revision, runs each production fleet, and uses the saved CD5 bubble plan and duration. Each bubble loads a fresh query-qualified exact-source traffic module, resetting the private production seed without editing source bytes. The earlier continuous PRNG stream could diverge between versions across bubbles; those runs are exploratory. The seeded live/CD5 harness was also repeated from literal blobs after the archive conversion was discovered; archive-export runs remain available separately. Live has no exported generalized wait graph: its cycle result is unavailable, never zero.',
        f"Literal-blob rerun identity: {sum(r['equal'] for r in A['blobRepeatIdentity'])}/{len(A['blobRepeatIdentity'])} live/CD5 case payloads exactly match their archive-export run after replacing only the source-root field. This compares every episode and changing chain, not just summary counters.",
        f"The frozen headline observer covers {len(A['locks'])} area × tier × seed × duration cells. "+gates['Frozen observer and neutral labels']['detail']+'.',
        'Fixed near-end T projections that snapped a feeder onto a road without splitting it. Repairs append tail edges and preserve existing IDs; generated mapdata is untouched. Added tests for translated feeders.',
        'Indexed committed body ownership by final directed exit across adjacent controllers; merge followers retain prior grants through internal roads. A body already on its exit cannot be treated as an uncommitted pre-line grant. A skipped short final edge releases only after the whole body is outside the old box. Short empty outgoing links continue to an exit with actual storage.',
        'Reduced geometry work per frame, avoided cache signature allocations and redundant LRU touches, removed unrelated eager legacy centreline tables, and disabled geometry timing diagnostics in product construction. The deterministic work budget controls body-pair jobs; exact sweep construction is still synchronous on a cache miss. This is a remaining frame-time risk, not a claimed universal time cap.',
        'Avoidance offsets use the path tangent, and ordinary moving steps keep smoothed heading close to displacement. Rotating the collision retry too introduced strict long stops and was rejected; the retained retry can still exhibit slip. No new teleport, deletion, recovery or body-bypass path was added.',
        'Interrupted p1–p11 sources and measurements remain exploratory, including incomplete p7/p9/p11 runs. P7 Chrome used a mutable host during later source edits and cannot certify the final candidate. Final browser JS is served from the immutable snapshot.'])
    rows=[];keyed={(r['version'],r['tier'],r['bubble']):r for r in harness['table']}
    for r in harness_current:
        b=keyed['CD5',r['tier'],r['bubble']]
        rows.append([r['bubble'],r['center'],r['tier'],f"{r['liveMax']:.2f}/{b['candidateMax']:.2f}/{r['candidateMax']:.2f}",
            f"{r['liveEpisodes']}/{b['candidateEpisodes']}/{r['candidateEpisodes']}",f"{r['liveRecovered']}/{b['candidateRecovered']}/{r['candidateRecovered']}",
            r['maxCycleSeconds'],r['spurMax'],str(sum(s['visitors']>0 for s in r['spurDetails']))+'/'+str(len(r['spurDetails'])),','.join(f'{k}:{v}' for k,v in sorted(r['classes'].items())) or 'none',all(r['passes'].values())])
    section('Live versus CD5 versus CD6: identical wide-bubble harness',[
        'Slash-separated columns are live / CD5 / CD6. The maximum uses independent ≥1 m longitudinal progress observation, across the whole bubble. Recoveries are product totals. Every bubble is retained, including those without a spur visitor.',
        'Class (a): reachable directed CD wait cycle corroborated by the product detector at the trace time; (b): actual dead-end/U-turn in a dependency chain; (c): a blocked directed map sink without a legal continuation/return, also blocked live on the same authored road (within 12 m, directed cosine ≥0.9); (d): every other unproven lock. The authored-road content hash must match. A nearby live stop alone never excuses a CD cycle. Category (b) takes precedence where its bulb is in the causal chain.',
        f"All {A['episodeCount']} CD5/CD6 long episodes are listed in `LOCK_EPISODES.csv.gz` with location, edge, vehicle kind, first cause chain, ending and classification. `LOCK_CLASSIFICATIONS.json.gz` preserves every changing chain and each class-(c) live witness. A removal cannot individually be attributed to recovery versus ordinary cull; total recoveries are reported separately."],
        ['Bubble','Centre','Tier','Max stationary s L/5/6','>120 episodes L/5/6','Recoveries L/5/6','CD6 longest cycle s','CD6 spur max s','Visited/listed spurs','CD6 classes','All bubble gates'],rows)
    section('Lock classifications',headers=['Version','Tier','Class','Episodes'],rows=[[r['version'],r['tier'],r['class'],r['episodes']] for r in harness['counts']])
    section('Previously identified spur edges',[
        'The legacy plan still observes these edges after the T repair; visitor counts distinguish an exercised spur from an empty sample. The full-bubble gates remain independent of this focused check.'],
        ['Edge','Tier','Bubble','Centre','CD5/CD6 visitors','CD5/CD6 max stationary s','CD5/CD6 vehicles >120 s'],[
        [r['edge'],r['tier'],r['bubble'],r['center'],str(r['CD5']['visitors'])+'/'+str(r['CD6']['visitors']),
            num(r['CD5']['maxStationary'])+'/'+num(r['CD6']['maxStationary']),str(len(r['CD5']['over120']))+'/'+str(len(r['CD6']['over120']))] for r in A['knownSpurs']])
    section('Remaining dead-end spur violations',headers=['Edge','Tier','Bubble','Centre','Visitors','Max stationary s','Vehicles >120 s'],rows=[
        [s['edge'],r['tier'],r['bubble'],r['center'],s['visitors'],s['maxStationary'],s['over120']]
        for r in harness_current for s in r['spurDetails'] if s['over120']])
    section('Largest unresolved candidate locks',headers=['Tier','Bubble','Vehicle/kind','Edge/dir','Location','Max s','Class','Ending'],rows=[
        [r['tier'],r['bubble'],str(r['id'])+'/'+str(r.get('kind')),str(r['edge'])+'/'+str(r['dir']),[r['x'],r['z']],r['max'],r['classification'],r['ended']] for r in A['largestUnresolved']])
    section('Headline no-lock and safety audit',headers=['Area','Tier','Seed','Minutes','Max stopped s','>120 episodes','Cycle sets/samples','Recoveries CD6/live','Safety nonzero'],rows=[
        [r['area'],r['tier'],r['seed'],r['minutes'],r['max'],r['over120'],str(r['cycles'])+'/'+str(r['cycleSamples']),str(r['recovery'])+'/'+str(r['liveRecovery']),','.join(k for k,v in r['safety'].items() if v) or 'none'] for r in A['locks']])
    A['d4Means']=[]
    for area in old.NAMES:
        for tier in [1,3]:
            matched=[r for r in A['d4'] if r['area']==area and r['tier']==tier]
            A['d4Means'].append({'area':area,'tier':tier,
                'full':{v:st.mean(r['values'][v]['full'] for r in matched) for v in ['live','CD4','CD5','CD6']},
                'exitFull':{v:st.mean(r['branches'][v].get('exitFull',0) for r in matched) for v in ['CD4','CD5','CD6']}})
    section('D4 three-seed means',[
        'Full D4 and diagnostic exitFull percentages are arithmetic means of the three matched seeds. The full D4 value remains the release gate.'],
        ['Area','Tier','Live full','CD4 full','CD5 full','CD6 full','exitFull CD4/CD5/CD6'],[
        [r['area'],r['tier']]+[r['full'][v] for v in ['live','CD4','CD5','CD6']]+['/'.join(num(r['exitFull'][v]) for v in ['CD4','CD5','CD6'])] for r in A['d4Means']])
    section('Held-on-green, unchanged gate and extended like-for-like table',[
        'D4 remains summed (heldWhileGreen + stillNotHeld) / summed approach green seconds. No adjusted column changes the gate. Live simultaneous flags yield an interval: the lower endpoint removes every interval bearing an excluded flag; the upper removes only intervals with no other hold reason.',
        'Both sides now remove exitFull and collides in the last comparison. CD6 collides is its actual same-approach/same-next swept-body hold. Live collides labels the same-trajectory subset of actual incompatible-owner holds; overlaps which live permits create no invented hold. The collides subtype replaces its generic conflict umbrella for this adjustment; all other simultaneous causes remain. All metric neutrality checks above must pass. These labels describe controller decisions, not a counterfactual permission to overlap a body.',
        'Diagnostic branch percentages use their own unrounded green denominator; adjusted D4 uses the frozen approach denominator. All per-seed flags/seconds remain in REPORT_ANALYSIS.'],
        ['Area','T','Seed','Live full','CD5 full','CD6 full','Live excl exit','CD4 excl exit','CD5 excl exit','CD6 excl exit','Live excl exit+collides','CD6 excl exit+collides','exitFull CD4/5/6','collides CD4/5/6'],[
            [r['area'],r['tier'],r['seed'],r['values']['live']['full'],r['values']['CD5']['full'],r['values']['CD6']['full'],
             '/'.join(num(x) for x in r['values']['live']['exclExit']),r['values']['CD4']['exclExit'][0],r['values']['CD5']['exclExit'][0],r['values']['CD6']['exclExit'][0],
             '/'.join(num(x) for x in r['values']['live']['exclExitCollides']),'/'.join(num(x) for x in r['values']['CD6']['exclExitCollides']),
             '/'.join(num(r['branches'][v].get('exitFull',0)) for v in ['CD4','CD5','CD6']),'/'.join(num(r['branches'][v].get('collides',0)) for v in ['CD4','CD5','CD6'])] for r in A['d4']])
    ablations=[]
    for name in ['cd5-reference','sinks','routing','admission']:
        d=read(OUT/f'd4-ablation/{name}.json');dg=read(OUT/f'd4-ablation/{name}.diag.json')[0]
        ablations.append([name,old.metrics(d['results'][0])['D4'],100*dg['held'].get('exitFull',0)/dg['green']])
    A['d4Ablations']=ablations
    section('D4 cause isolation',[
        'CD4→CD5 did not change the exit-storage formula. At the same Centre T3 seed, disabling directed-sink pruning changes the fleet/routing population and exitFull time; restoring CD4 routeFor alone does not establish the same effect. The one-factor ablations below retain the exact CD5 base. Sink pruning is retained because removing it reintroduces routes without legal continuation.',
        'CD6 repairs an additional structural empty-exit hold: route selection could stop on a link whose length met its two-body heuristic but could never meet admission’s clearance-plus-body requirement. A two-controller fixture covers that short-link case. Physical necessity of residual holds remains unproved. The remaining D4 failures, cycles and holds are reported without relaxing safety or the gate.'],['CD5 one-factor ablation','Full D4','exitFull diagnostic %'],ablations)
    section('Fifteen-minute matrix: three-seed means',headers=['Area','Tier','Version']+old.METRICS,rows=[
        [r['area'],r['tier'],v]+[r['values'][v][k] for k in old.METRICS] for r in A['means'] for v in ['live','CD','CD5','CD6']])
    section('Per-seed and CD-retention regressions',headers=['Area','T','Seed','Against','Metric','Baseline','CD6'],rows=[
        [r['area'],r['tier'],r['seed'],r['against'],r['metric'],r['baseline'],r['candidate']] for r in A['seedFailures']])
    section('Revised D7',headers=['Area','T','Seed','Late crossings/min live/CD6','Stopped29 live/CD6','Old late/early live/CD6','Gate'],rows=[
        [r['area'],r['tier'],r['seed'],'/'.join(num(r['values'][v]['late']) for v in ['live','CD6']),'/'.join(num(r['values'][v]['stopped29']) for v in ['live','CD6']),'/'.join(num(r['values'][v]['oldRatio']) for v in ['live','CD6']),r['pass']] for r in A['d7']])
    profrows=[]
    for p in A['profiles']:
        profrows.extend([p['tier'],r['function'],r['file'],r['CD3selfMs'],r['CD5selfMs'],r['addedMs']] for r in p['largestAdded'])
    section('CD3 versus CD5 CPU profiles',[
        '`node --cpu-prof --trace-gc` uses the same saved tour in both tiers. Values are sampled self time, not additive inclusive time or a precise per-call timer. Largest positive additions follow; full function totals and raw profiles remain available.',
        'The added costs include body-pair jobs/spatial searches, swept paths, LRU work and admission/owner checks, plus stepAgent/update. Wait-for analysis is required by recovery decisions and also queried by diagnostic observers; tour acceptance uses the product closure without those observers. Geometry timing diagnostics are off in product construction.'],
        ['Tier','Function','File','CD3 self ms','CD5 self ms','Added self ms'],profrows)
    section('GC and build outliers: retained evidence and repeats',[
        f"The original recorded major GC was {A['oldOutliers']['major']['ms']:.2f} ms with flags {A['oldOutliers']['major']['flags']} (forced), at process time {A['oldOutliers']['major']['start']:.2f} ms; the original build was {A['oldOutliers']['build']:.0f} ms. These are real elapsed observations and are retained.",
        f"Exact-CD5 repetitions reached {max(r['maxGC']['ms'] for r in repeats):.2f} ms major GC, so a comparable long GC tail is reproducible. Repeated build times ranged from {min(r['build'] for r in repeats):.0f} to {max(r['build'] for r in repeats):.0f} ms. The final-source paired gates below determine whether the candidate resolves these tails.",
        'The tour harness explicitly requests a full GC at minute samples. Repeated exact-CD5 traces below retain the forced-GC marker. A forced collection does not prove that scheduling alone caused the long pause; the original run lacked a matching trace/CPU split, so its full cause cannot be reconstructed. The build also included the eager legacy centreline tables removed from CD6. Repeats test reproducibility; they do not erase either old outlier or excuse a failed final pair.'],
        ['Exact CD5 repetition','Tier','Build ms','Major GC max ms','Flags','Forced trace markers'],[[r['run'],r['tier'],r['build'],r['maxGC']['ms'],r['maxGC']['flags'],r['traceForced']] for r in repeats])
    tourrows=[]
    for p in A['tourPairs']:
        for a in p['attempts']:
            for v,d in a['values'].items():tourrows.append([p['tier'],p['pair'],a['attempt'],v,d['heap'],d['growth'],d['build'],d['gc'],d['max'],d['p99'],100*d['hostMean'],','.join(k for k,ok in a['passes'].items() if not ok) or 'PASS'])
    section('Memory and per-frame CPU: every adjacent pair and rerun',[
        'AB/BA order alternates; no quiet-host wait is used. Each pair uses the same saved tour hash and player path. Frame duration includes pauses inside traffic.update. Host CPU is supplemental; no noisy observation is removed. Original failures are rerun twice; both complete rerun pairs must pass to rescue that pair.',
        'Limits remain load heap ≤ CD3+15 MB; tour growth ≤25 MB; major GC ≤ CD3+10 ms; build ≤ CD3+100 ms; frame maximum ≤1.5× CD3; frame p99 ≤ CD3+0.5 ms.'],
        ['T','Pair','Attempt','Version','Heap MB','Growth MB','Build ms','GC ms','Frame max ms','Frame p99 ms','Host CPU %','Pair failing limits'],tourrows)
    section('D11',headers=['Pair','Live compute s','CD6 compute s','Ratio'],rows=[[r['pair'],r['totals']['live'],r['totals']['CD6'],r['ratio']] for r in A['cpuPairs']])
    section('Chrome: five adjacent fresh-browser pairs per view',[
        'Paired 95% confidence intervals use Student t with the pair as replicate. Gate: mean paired Δ ≥−1 FPS in every view. Each raw browser retains tier/GPU, frame samples, host ticks and errors.'],
        ['View','Live mean FPS','CD6 mean FPS','Mean Δ','Every pair Δ','Paired 95% CI','Gate'],[[r['view'],r['liveMean'],r['candidateMean'],r['meanDelta'],', '.join(num(p['delta']) for p in r['pairs']),' / '.join(num(v) for v in r['ci95']),r['pass']] for r in A['fps']])
    section('Sweep, approach 326, heading, tests and Chrome frames',[
        gates['Admission sweep drift']['detail']+'. '+gates['CD5 strict and complete test suite']['detail']+' automated tests pass. The unchanged strict tests include both ten-minute views; approach-326 and zero-delta regressions remain enabled.',
        f"Avoidance samples: {A['heading']['samples']}; moving segments: {A['heading']['movingSegments']}; heading slip median/p99/max: {A['heading']['median']:.2f}/{A['heading']['p99']:.2f}/{A['heading']['max']:.2f} degrees.",
        f"Moving-sample time gaps median/max: {A['heading']['sampleGapMedianMs']:.2f}/{A['heading']['sampleGapMaxMs']:.2f} ms. The unchanged observer compares each sampled displacement with the ending heading; a longer gap may span several product updates. No sample is discarded or gate relaxed for that reason.",
        review.get('conclusion',''),gates['Chrome day/night, JS and diag']['detail']+'.'],
        ['Area','Samples','Longitudinal max m','Longitudinal >1 m'],[[old.NAMES[i],r.get('samples',r.get('n','see raw')),r['lonMax'],r['lonOver1']] for i,r in enumerate(sweeps)])
    section('Compound-site retention and approach 326',headers=['Centre','Seed','D4 live/CD6','D6 live/CD6','Approach 326 data'],rows=[
        [r['center'],r['seed'],num(r['live']['D4'])+'/'+num(r['CD6']['D4']),num(r['live']['D6'])+'/'+num(r['CD6']['D6']),json.dumps(r['approach326'],ensure_ascii=False)] for r in A['sites']])
    section('Unchanged Chrome avoidance observer: heading comparison',[
        'Both versions use the same moving-segment filter and displacement-to-ending-heading calculation. The captured bike and real-time trajectory differ between browser runs; this is a repeated observer fixture, not a claim of identical vehicle poses.',
        'The observer collects a fixed block of RAF samples, then takes a screenshot before collecting the next block. Separate within-block and between-block maxima below explain the sampling gaps. The gate retains every moving segment, including screenshot gaps.'],
        ['Version','Samples','Moving segments','Median slip deg','p99 slip deg','Max slip deg','Within-shot max deg','Across-shot max deg','Median/max sample gap ms'],[
        [v,d['samples'],d['movingSegments'],d['median'],d['p99'],d['max'],d['withinShotMax'],d['acrossShotMax'],num(d['sampleGapMedianMs'])+'/'+num(d['sampleGapMaxMs'])] for v,d in [('CD5',A['headingCD5']),('CD6',A['heading'])]])
    section('Ship-bar decision',[
        'D4 is not the only open gate when any lock, safety, CPU or other gate below fails. The D4-only stop condition therefore does not waive those failures. This commit is a measured candidate, with all residual blockers preserved.'],
        ['Gate','Result','Raw-derived detail'],[[name,g['pass'],g['detail']] for name,g in gates.items()])
    lines.extend(['','STATUS: '+('GO' if not failed else 'NO-GO: '+'; '.join(failed)),''])
    report='\n'.join(lines)
    A['inputManifest']=INPUTS.copy();gzwrite(OUT/'REPORT_ANALYSIS.json.gz',A)
    (OUT/'REPORT_INPUTS.json').write_text(json.dumps(INPUTS,ensure_ascii=False,indent=1),encoding='utf-8')
    for target in [ROOT/'docs/TRAFFIC-CD6_REPORT.md',ROOT.parent/'traffic/TRAFFIC-CD6_REPORT.md']:
        target.parent.mkdir(parents=True,exist_ok=True);target.write_text(report,encoding='utf-8')
    print(json.dumps({'failed':failed,'gates':len(gates),'tests':A['tests'],'report':str(ROOT/'docs/TRAFFIC-CD6_REPORT.md')},ensure_ascii=False))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--source',default='src-p12');main(parser.parse_args().source)
