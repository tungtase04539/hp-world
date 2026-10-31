"""Recompute TRAFFIC-CD5 from immutable raw evidence; contains no measured constants.

python tools/qa/traffic_cd5_report.py --evidence C:/Users/Admin/hp-world-work/traffic-cd-out/cd5
"""
from __future__ import annotations
import argparse
import gzip
import hashlib
import json
import math
from pathlib import Path
import re
import statistics as stats
import subprocess
from datetime import datetime, timezone

NAMES = ['Centre', 'ĐBP', 'Cầu Đất']
METRICS = ['D1', 'D2', 'D3', 'D3s', 'D4', 'D5mean', 'D5p90', 'D5max', 'D6', 'D8']
SAFETY = ['conflictingGreenS', 'overlapContinuous', 'wrongWayContinuous',
          'overlapSteps', 'wrongWaySteps', 'redEntries', 'overlapMax', 'wrongWayMax']
INPUTS = {}


def file_bytes(p):
    p = Path(p)
    if not p.exists():
        p = Path(str(p) + '.gz')
    b = p.read_bytes()
    INPUTS[str(p)] = {'sha256': hashlib.sha256(b).hexdigest(), 'bytes': len(b)}
    return gzip.decompress(b) if p.suffix == '.gz' else b


def read(p):
    return json.loads(file_bytes(p).decode('utf-8-sig'))


def text_file(p):
    b = file_bytes(p)
    return b.decode('utf-16' if b[:2] in [b'\xff\xfe', b'\xfe\xff'] else 'utf-8-sig')


def approaches(r):
    return [a for j in r['junctions'] for a in j['approaches']]


def held(r):
    ap = approaches(r)
    flags = {}
    for a in ap:
        for k, v in a['green']['heldFlags'].items():
            flags[k] = flags.get(k, 0) + v
    green = sum(a['green']['T'] for a in ap)
    still = sum(a['green']['stillNotHeld'] for a in ap)
    total = sum(a['green']['heldWhileGreen'] + a['green']['stillNotHeld'] for a in ap)
    return green, total, flags, still


def metrics(r):
    green, total, _, _ = held(r)
    w = r['waitAtLightAll']
    return dict(D1=max([0] + [max([0] + a['observed']['red']) for a in approaches(r)]),
                D2=r['stuck60']['total'], D3=r['boxEpisodes10'],
                D3s=r['globalMetrics']['boxConflictVehS'], D4=100 * total / max(1, green),
                D5mean=w['mean'], D5p90=w['p90'], D5max=w['max'],
                D6=r['crossTotal'], D8=r['recoveredKills'])


def worse(cur, base, metric, factor=1.1):
    return cur < base * (2-factor)-1e-8 if metric == 'D6' else cur > base * factor+1e-8


def num(v, digits=2):
    if v is None:
        return '—'
    if isinstance(v, bool):
        return 'PASS' if v else 'FAIL'
    if isinstance(v, float):
        return f'{v:.{digits}f}'
    return str(v).replace('|', '/').replace('\n', ' ')


def table(headers, rows):
    return '\n'.join(['| ' + ' | '.join(headers) + ' |',
                      '| ' + ' | '.join(['---'] * len(headers)) + ' |'] +
                     ['| ' + ' | '.join(num(v) for v in row) + ' |' for row in rows])


def episodes(d):
    unique = {}
    for e in d.get('episodes', []) + d.get('openEpisodes', []):
        unique[e['id'], e['start'], e['edge']] = e
    return list(unique.values())


def quantile(xs, p):
    a = sorted(xs)
    return a[min(len(a)-1, int(len(a)*p))]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--evidence', type=Path, required=True)
    parser.add_argument('--repo', type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument('--report', type=Path)
    opt = parser.parse_args()
    P, R = opt.evidence.resolve(), opt.repo.resolve()
    O = P.parent
    A = {'cells': [], 'means': [], 'failures': [], 'd4': [], 'd7': [], 'locks': [], 'cycles': [],
         'episodes': [], 'deadends': [], 'tourPairs': [], 'cpuPairs': [], 'sites': []}
    gates = {}
    def gate(name, passed, detail):
        gates[name] = {'pass': bool(passed), 'detail': detail}

    basepaths = {'live': 'cd2/pending-owner-matrix-live/t{t}-s{s}.json',
                 'CD': 'cd-final-v5/cd-final-v5-t{t}-s{s}.json',
                 'CD3': 'cd3/matrix-final/t{t}-s{s}.json'}
    d15, d30 = {}, {}
    frozen = None
    hash_ok = True
    source_ok = True
    live_neutral = []
    for t in [3, 1]:
        for s in [1, 2, 3]:
            versions = {v: read(O/p.format(t=t, s=s)) for v, p in basepaths.items()}
            versions['CD5'] = read(P/f'final3/t{t}-s{s}.json')
            d15[t, s] = versions
            long = {'live': read(O/f'cd3/d7-live/t{t}-s{s}.json'),
                    'CD5': read(P/f'final3-long/t{t}-s{s}.json')}
            d30[t, s] = long
            live_path = (O/'cd4/verify/live-instr' if (t, s) in [(3, 1), (3, 2), (1, 1)]
                         else P/'live-labelled')
            labelled = read(live_path/f't{t}-s{s}.json')
            for i in range(len(NAMES)):
                same = metrics(labelled['results'][i]) == metrics(versions['live']['results'][i])
                live_neutral.append(same)
                ms = {v: metrics(d['results'][i]) for v, d in versions.items()}
                row = {'area': NAMES[i], 'tier': t, 'seed': s, 'metrics': ms}
                A['cells'].append(row)
                for against in ['live', 'CD']:
                    if against == 'CD' and i == 1:
                        continue
                    for k in METRICS:
                        if worse(ms['CD5'][k], ms[against][k], k):
                            A['failures'].append(dict(area=NAMES[i], tier=t, seed=s,
                                against=against, metric=k, baseline=ms[against][k], candidate=ms['CD5'][k]))
                g, h, flags, still = held(labelled['results'][i])
                cg, ch, cf, cs = held(versions['CD5']['results'][i])
                diag = read(P/f'final3/t{t}-s{s}.diag.json')[i]
                old = read(O/f'cd4/final/t{t}-s{s}.json')['results'][i]
                og, oh, of, _ = held(old)
                old_diag = read(O/f'cd4/final/t{t}-s{s}.diag.json')[i]
                exit_any = sum(v for k, v in flags.items() if 'exitFull' in k)
                exit_only = flags.get('exitFull', 0)
                cexit = sum(v for k, v in cf.items() if 'exitFull' in k)
                A['d4'].append(dict(area=NAMES[i], tier=t, seed=s, liveFull=100*h/g,
                    candidateFull=100*ch/cg, liveExclMin=100*(h-exit_any)/g,
                    liveExclMax=100*(h-exit_only)/g, candidateExcl=100*(ch-cexit)/cg,
                    liveFlags=flags, candidateFlags=cf, liveStill=still, candidateStill=cs,
                    liveGreen=g, candidateGreen=cg, diagnosticGreen=diag['green'],
                    CD4Full=100*oh/og,
                    CD4Excl=100*(oh-sum(v for k,v in of.items() if 'exitFull' in k))/og,
                    CD4BranchPct={k:100*v/max(1,old_diag['green']) for k,v in old_diag['held'].items()},
                    branchPct={k: 100*v/max(1, diag['green']) for k, v in diag['held'].items()},
                    liveBoxStopAll=versions['live']['results'][i]['globalMetrics']['boxStopVehSAll'],
                    candidateBoxStopAll=versions['CD5']['results'][i]['globalMetrics']['boxStopVehSAll'],
                    liveBoxVehS=versions['live']['results'][i]['globalMetrics']['boxConflictVehS'],
                    candidateBoxVehS=versions['CD5']['results'][i]['globalMetrics']['boxConflictVehS']))
                vals = {}
                for v, d in long.items():
                    gm = d['results'][i]['globalMetrics']
                    cm, sm = gm['crossingMinutes'], gm['stoppedByMinute']
                    assert len(cm) == len(sm) == 30
                    early, late = stats.mean(cm[2:8]), stats.mean(cm[24:30])
                    vals[v] = dict(late=late, stopped29=sm[29], early=early,
                                   oldRatio=late/early if early else None)
                A['d7'].append(dict(area=NAMES[i], tier=t, seed=s, values=vals,
                    passed=vals['CD5']['late'] >= vals['live']['late'] and
                           vals['CD5']['stopped29'] <= vals['live']['stopped29']))
            for minutes, groups, tag in [(15, versions, 'final3'), (30, long, 'final3-long')]:
                diags = read(P/f'{tag}/t{t}-s{s}.diag.json')
                for v, d in groups.items():
                    if frozen is None:
                        frozen = d['harnessHashes']
                    hash_ok &= d['harnessHashes'] == frozen
                    if v == 'CD5':
                        for name, digest in d['sourceHashes'].items():
                            source_ok &= hashlib.sha256((P/'src-final3/js'/name).read_bytes()).hexdigest() == digest
                cur = groups['CD5']
                for i, dg in enumerate(diags):
                    r = cur['results'][i]
                    cycles = dg['cycles']
                    row = dict(area=NAMES[i], tier=t, seed=s, minutes=minutes,
                        maxStationary=dg['maxStationary'], over120=len(dg['over120']),
                        cycles=len(cycles), cycleSamples=sum(c['samples'] for c in cycles),
                        recovered=r['recoveredKills'], liveRecovered=groups['live']['results'][i]['recoveredKills'],
                        safety={k: r['globalMetrics'][k] for k in SAFETY}, check=r['check'],
                        heads=cur['summary']['heads']['disagreeFrac'])
                    A['locks'].append(row)
                    for cycle in cycles:
                        A['cycles'].append({**cycle, 'area': NAMES[i], 'tier': t, 'seed': s, 'minutes': minutes})
                    for e in episodes(dg):
                        A['episodes'].append({**e, 'area': NAMES[i], 'tier': t, 'seed': s, 'minutes': minutes})
    for i, area in enumerate(NAMES):
        for t in [3, 1]:
            values = {v: {k: stats.mean(metrics(d15[t, s][v]['results'][i])[k] for s in [1, 2, 3])
                          for k in METRICS} for v in [*basepaths, 'CD5']}
            row = dict(area=area, tier=t, values=values,
                liveFailures=[k for k in METRICS if worse(values['CD5'][k], values['live'][k], k, 1)],
                retentionFailures=[k for k in METRICS if i != 1 and worse(values['CD5'][k], values['CD'][k], k)])
            A['means'].append(row)
    gate('D means against live', not any(r['liveFailures'] for r in A['means']),
         '; '.join(f"{r['area']} T{r['tier']}: {','.join(r['liveFailures'])}" for r in A['means'] if r['liveFailures']) or 'All area × tier means pass')
    seed_bad = [r for r in A['failures'] if r['against'] == 'live']
    gate('Per-seed live bound', not seed_bad, f'{len(seed_bad)} metric/seed failures')
    retained_bad = [r for r in A['failures'] if r['against'] == 'CD']
    gate('Retention against CD', not retained_bad and not any(r['retentionFailures'] for r in A['means']),
         f'{len(retained_bad)} metric/seed failures; Centre and Cầu Đất, unchanged 10% bound')
    gate('D7 revised', all(r['passed'] for r in A['d7']),
         f"{sum(r['passed'] for r in A['d7'])}/{len(A['d7'])} cells")
    gate('Safety and heads', all(not r['heads'] and all(v == 0 for v in r['safety'].values()) for r in A['locks']),
         f"Continuous observer across {len(A['locks'])} cells")
    gate('No stationary vehicle over 120 s', all(r['maxStationary'] <= 120 for r in A['locks']),
         f"Matrix maximum {max(r['maxStationary'] for r in A['locks']):.2f} s")
    gate('No wait-for cycle', all(r['cycles'] == 0 for r in A['locks']),
         f"{sum(r['cycles'] for r in A['locks'])} matrix cycle episodes")
    gate('Recoveries no greater than live', all(r['recovered'] <= r['liveRecovered'] for r in A['locks']),
         f"{sum(r['recovered'] > r['liveRecovered'] for r in A['locks'])} failing matrix cells")

    for t in [1, 3]:
        d = read(P/f'deadends3-t{t}.json')
        assert len(d['cells']) == len(d['plan'])
        rows = [s for c in d['cells'] for s in c['spurs']]
        row = dict(tier=t, nodes=d['totalDeadEndNodes'], bubbles=len(d['cells']), minutes=d['minutes'],
                   covered=len({n for c in d['cells'] for n in c['nodes']}),
                   exercised=sum(s['visitors'] > 0 for s in rows), unvisited=[s['edge'] for s in rows if not s['visitors']],
                   maxSpur=max(s['maxStationary'] for s in rows),
                   over120=sum(len(s['over120']) for s in rows),
                   cycles=sum(c['cycles'] for c in d['cells']),
                   maxAnywhere=max(c['maxStationaryAnywhere'] for c in d['cells']),
                   overlaps=sum(c['aiOverlapSamples'] for c in d['cells']),
                   recovered=sum(c['recovered'] for c in d['cells']), cells=d['cells'])
        A['deadends'].append(row)
    A['spurRegressions'] = [read(P/f'spurtrack-t{t}.json') for t in [1,3]]
    gate('Dead-end spatial coverage', all(r['covered'] == r['nodes'] for r in A['deadends']),
         '; '.join(f"T{r['tier']}: {r['covered']}/{r['nodes']} endpoints" for r in A['deadends']))
    gate('Dead-end stationary gate', all(r['over120'] == 0 and r['overlaps'] == 0 for r in A['deadends']),
         '; '.join(f"T{r['tier']}: max {r['maxSpur']:.2f} s, {r['over120']} over 120 s" for r in A['deadends']))
    gate('Wide-bubble lock and cycle audit', all(r['cycles'] == 0 and r['maxAnywhere'] <= 120 for r in A['deadends']),
         '; '.join(f"T{r['tier']}: {r['cycles']} cycle samples, max {r['maxAnywhere']:.2f} s" for r in A['deadends']))

    for t in [1, 3]:
        for pair in range(2):
            ds = {v: read(P/f'perf-final3/tour-t{t}-p{pair}-{v}.json') for v in ['CD3', 'CD5']}
            runs = {v: read(P/f'perf-final3/tour-t{t}-p{pair}-{v}.run.json') for v in ds}
            assert ds['CD3']['tourHash'] == ds['CD5']['tourHash']
            assert [r['player'] for r in ds['CD3']['rows']] == [r['player'] for r in ds['CD5']['rows']]
            values = {}
            for v, d in ds.items():
                values[v] = dict(heap=d['memoryBuilt']['heapUsed']/1048576, build=d['buildMs'],
                    peakGrowth=max(r['heapMB'] for r in d['rows'])-d['heapBuiltMB'],
                    endGrowth=d['rows'][-1]['heapMB']-d['heapBuiltMB'], majorGc=d['majorGcMaxMs'],
                    frameMax=d['maxFrame'], p99=d['frameP99'], computeMax=d['maxCompute'], computeP99=d['computeP99'],
                    cachePeak=max([0]+[r['memo']['cacheBytes'] for r in d['rows'] if r['memo']]),
                    hostMean=stats.mean(x['load'] for x in runs[v]['hostCpu']),
                    start=runs[v]['started'], end=runs[v]['ended'])
            c, b = values['CD5'], values['CD3']
            passes = dict(heap=c['heap'] <= b['heap']+15, growth=c['peakGrowth'] <= 25,
                gc=c['majorGc'] <= b['majorGc']+10, build=c['build'] <= b['build']+100,
                max=c['frameMax'] <= 1.5*b['frameMax'], p99=c['p99'] <= b['p99']+.5)
            A['tourPairs'].append(dict(tier=t, pair=pair, values=values, passes=passes, tourHash=ds['CD3']['tourHash']))
    for k, title in [('heap', 'Load heap'), ('growth', 'Tour heap growth'), ('gc', 'Major GC'),
                     ('build', 'Build time'), ('max', 'Maximum frame compute'), ('p99', 'Frame p99')]:
        gate(title, all(r['passes'][k] for r in A['tourPairs']),
             f"{sum(r['passes'][k] for r in A['tourPairs'])}/{len(A['tourPairs'])} adjacent pairs")
    for pair in range(3):
        ds = {v: read(P/f'perf-final3/cpu-t3-p{pair}-{v}.json') for v in ['live', 'CD5']}
        assert ds['live']['minutes'] == ds['CD5']['minutes']
        assert [(r['center'],r['frames']) for r in ds['live']['results']] == [(r['center'],r['frames']) for r in ds['CD5']['results']]
        assert ds['CD5']['sourceHash'] == hashlib.sha256((P/'src-product3/js/traffic.js').read_bytes()).hexdigest()
        assert ds['live']['sourceHash'] == hashlib.sha256((O/'src-live/js/traffic.js').read_bytes()).hexdigest()
        # Reconstruct total traffic compute from every measured frame.
        totals = {v: sum(r['meanMs']*r['frames']/1000 for r in d['results']) for v, d in ds.items()}
        A['cpuPairs'].append(dict(pair=pair, totals=totals, ratio=totals['CD5']/totals['live']))
    d11 = stats.median(r['ratio'] for r in A['cpuPairs'])
    gate('D11 paired median ≤ 1.2×', d11 <= 1.2, f'{d11:.3f}× live')

    for s in [1, 2]:
        ds = {'live': read(O/f'cd4/verify/live-sites/t3-s{s}.json'), 'CD5': read(P/f'sites3/t3-s{s}.json')}
        for i, cur in enumerate(ds['CD5']['results']):
            live = ds['live']['results'][i]
            j = min(cur['junctionDetail']['junctions'], key=lambda j: (j['x']-cur['center'][0])**2+(j['z']-cur['center'][1])**2)
            ref326 = [a for jj in cur['junctionDetail']['junctions'] for a in jj['approaches'] if a['ref'] == 326]
            A['sites'].append(dict(center=cur['center'], seed=s, members=len(j['members']),
                live=metrics(live), candidate=metrics(cur),
                regressions=[k for k in METRICS if worse(metrics(cur)[k], metrics(live)[k], k)],
                approach326=ref326, diag=read(P/f'sites3/t3-s{s}.diag.json')[i]))
    site_bad = [r for r in A['sites'] if r['regressions']]
    A['siteRegressions'] = site_bad

    sweeps = [read(P/f'aux-final3/sweep-{i}.json') for i in range(len(NAMES))]
    A['sweeps'] = sweeps
    independent_locks = [read(P/f'aux-final3/{tag}.json') for tag in ['deadlock-dbp', 'deadlock-boundary', 'deadlock-east']]
    A['independentLocks'] = independent_locks
    gate('Admission sweep drift', all(r['lonOver1'] == 0 for r in sweeps),
         f"Maximum longitudinal error {max(r['lonMax'] for r in sweeps):.3f} m")

    test_log = text_file(P/'tests-final3.log')
    def test_count(label):
        return int(re.findall(rf'(?:ℹ |# ){label} (\d+)', test_log)[-1])
    A['tests'] = {k: test_count(k) for k in ['tests', 'pass', 'fail', 'skipped']}
    gate('Automated tests', A['tests']['fail'] == A['tests']['skipped'] == 0 and A['tests']['tests'] == A['tests']['pass'],
         f"{A['tests']['pass']}/{A['tests']['tests']}")
    browser = read(P/'browser3/browser.json')
    A['browser'] = browser
    review = read(P/'browser3/visual-review.json')
    base = [r for r in browser['runs'] if r['revision'] == 'baseline']
    current = [r for r in browser['runs'] if r['revision'] == 'current']
    night = [r for r in browser['runs'] if r['revision'] == 'current-night']
    assert len(base) == len(current) == 3 and len(night) == 1
    avoidance = current[-1].get('avoidance', {})
    samples = avoidance.get('rows', [])
    slips = []
    for a,b in zip(samples,samples[1:]):
        distance = math.hypot(b['x']-a['x'],b['z']-a['z'])
        if distance <= .01 or b['v'] <= .5:
            continue
        direction = math.atan2(b['x']-a['x'],b['z']-a['z'])
        slips.append(abs((direction-b['h']+math.pi)%(2*math.pi)-math.pi))
    A['heading'] = dict(samples=len(samples), movingSegments=len(slips),
        avoidMin=min((s['avoid'] for s in samples),default=None),
        avoidMax=max((s['avoid'] for s in samples),default=None),
        medianSlipDegrees=math.degrees(stats.median(slips)) if slips else None,
        p99SlipDegrees=math.degrees(quantile(slips,.99)) if slips else None,
        maxSlipDegrees=math.degrees(max(slips)) if slips else None,
        visual=review)
    fps_rows = []
    for name in [v['name'] for v in base[0]['views']]:
        pairs = []
        for b, c in zip(base, current):
            bv, cv = next(v for v in b['views'] if v['name'] == name), next(v for v in c['views'] if v['name'] == name)
            assert (bv['tier'], bv['gpu']) == (cv['tier'], cv['gpu'])
            pairs.append(dict(base=bv['fps'], candidate=cv['fps'], delta=cv['fps']-bv['fps'],
                              baseP95=bv['p95'], candidateP95=cv['p95']))
        # Report observed range instead of silently assigning a percentage noise tolerance.
        brange = [min(r['base'] for r in pairs), max(r['base'] for r in pairs)]
        crange = [min(r['candidate'] for r in pairs), max(r['candidate'] for r in pairs)]
        delta_mean = stats.mean(r['delta'] for r in pairs)
        # Exact Student-t quantile for df=2 (the protocol has three pairs).
        y = 2*.975-1
        critical = (2**.5)*y/(1-y*y)**.5
        interval = critical*stats.stdev(r['delta'] for r in pairs)/len(pairs)**.5
        within_noise = delta_mean+interval >= 0
        fps_rows.append(dict(view=name, pairs=pairs, baseMean=stats.mean(r['base'] for r in pairs),
            candidateMean=stats.mean(r['candidate'] for r in pairs), baseRange=brange, candidateRange=crange,
            deltaMean=delta_mean, paired95CI=[delta_mean-interval,delta_mean+interval], withinObservedNoise=within_noise))
    A['fps'] = fps_rows
    errors = sum(len(r.get('errors', [])) for r in browser['runs'])
    responses = sum(len(r.get('failedResponses', [])) for r in browser['runs'])
    browser_safety = all(not v.get('diag') and all(v.get('trafficCheck',v.get('check',{})).get(k,0) == 0 for k in ['overlap','wrongWay'])
                         for r in [*current,*night] for v in r['views'])
    gate('Chrome day/night and diag', browser.get('diagExit') == 0 and browser.get('meshChecks') and browser.get('pedestrianChecks') and errors == 0 and browser_safety and not browser.get('failure'),
         f"diag {browser.get('diagExit')}; {errors} JS errors; {responses} failed responses")
    gate('FPS within observed live noise', all(r['withinObservedNoise'] for r in fps_rows),
         'Three adjacent fresh-browser pairs; paired 95% interval does not show a regression')
    served = read(P/'browser3/served-source.json')
    gate('Browser served source', all(r['equal'] for r in served),
         f"{sum(r['equal'] for r in served)}/{len(served)} served-file comparisons match the candidate snapshot or exact baseline Git blob")
    neutral = all(live_neutral)
    gate('Raw/source/observer reproducibility', hash_ok and source_ok and neutral,
         f"Frozen closure equal: {hash_ok}; measured source hashes equal: {source_ok}; live labels neutral: {sum(live_neutral)}/{len(live_neutral)}")
    manifest = read(P/'src-product3/manifest.json')
    product_equal = all(hashlib.sha256((R/k).read_bytes()).hexdigest() == v for k, v in manifest.items())
    gate('Measured product equals final tree', product_equal, 'Every JS file checked against src-product3/manifest.json')
    instrument_equal = True
    for name in manifest:
        before = (P/'src-product3'/name).read_text(encoding='utf-8')
        if name == 'js/traffic.js':
            before = before.replace('export function createTraffic(', 'function baseCreateTraffic(')
            before = before.replace('if(!wasKilled && a.kill)recovered++;', 'if(!wasKilled && a.kill){a.__cd5Recovered=true;recovered++;}')
            before += '\nimport {observe} from "'+(P/'src-final3/diagnostic.mjs').as_uri()+'";\nexport function createTraffic(...args){return observe(baseCreateTraffic(...args));}\n'
        elif name == 'js/traffic_control.js':
            before = before.replace("blocked=true;a.holdReason='conflict';a.conflictBlocker=owner;break;",
                "blocked=true;a.holdReason='conflict';a.__heldBranch=hit.reason||'conflict';a.conflictBlocker=owner;break;")
        instrument_equal &= before == (P/'src-final3'/name).read_text(encoding='utf-8')
    file_bytes(P/'src-final3/diagnostic.mjs')
    gate('Instrumentation transformation', instrument_equal, 'Plain-to-instrumented source transform checked file by file')
    A['gates'] = gates
    A['frozenHarness'] = frozen
    A['inputManifest'] = INPUTS.copy()
    (P/'REPORT_ANALYSIS.json.gz').write_bytes(gzip.compress(json.dumps(A, ensure_ascii=False, separators=(',', ':')).encode()))
    (P/'REPORT_INPUTS.json').write_text(json.dumps(INPUTS, ensure_ascii=False, indent=1), encoding='utf-8')

    failed = [name for name, g in gates.items() if not g['pass']]
    verdict = 'GO' if not failed else 'NO-GO'
    locked_spurs = sorted({s['edge'] for r in A['deadends'] for c in r['cells']
                           for s in c['spurs'] if s['over120']})
    residual_summary = (
        f"The matrix maximum stationary time is {max(r['maxStationary'] for r in A['locks']):.2f} s, "
        f"with {sum(r['cycles'] for r in A['locks'])} cycle member sets counted within cells. "
        f"Dead-end stops exceed the limit on edges {', '.join(map(str, locked_spurs)) or 'none'}. "
        f"Load heap passes {sum(r['passes']['heap'] for r in A['tourPairs'])}/{len(A['tourPairs'])} pairs, "
        f"tour growth {sum(r['passes']['growth'] for r in A['tourPairs'])}/{len(A['tourPairs'])}, "
        f"and frame p99 {sum(r['passes']['p99'] for r in A['tourPairs'])}/{len(A['tourPairs'])}."
    )
    if slips and max(slips)>math.pi/2:
        residual_summary += ' Heading alignment also remains unresolved in the short-step observations.'
    lines = ['# TRAFFIC-CD5 — dead-end ordering, bounded geometry and full lock audit', '',
        f"Generated {datetime.now(timezone.utc).isoformat()}. Base `{subprocess.check_output(['git', 'rev-parse', '5017ffc8'], cwd=R, text=True).strip()}`; branch `{subprocess.check_output(['git', 'branch', '--show-current'], cwd=R, text=True).strip()}`.", '',
        f"**Verdict: {verdict}.** " + ('All measured gates pass.' if not failed else 'Remaining failed gates: ' + '; '.join(failed) + '.'), '',
        f'Evidence: `{P.as_posix()}`. No push or deploy.', '',
        residual_summary, '',
        '## Measurement and reproducibility', '',
        'This report is generated by `tools/qa/traffic_cd5_report.py` directly from raw outputs. `REPORT_INPUTS.json` records their SHA-256 hashes; `REPORT_ANALYSIS.json.gz` contains every recomputed metric and failure. No CD4 report writer or summary supplies a measured value.', '',
        f"Authoritative matrix: `final3/` and `final3-long/`, {len(A['locks'])} cells. Product closure: `src-product3/`; instrumented closure: `src-final3/`. Frozen observer: `cd3/observer/`. " + gates['Raw/source/observer reproducibility']['detail'] + '.', '',
        'Only the diagnostic wrapper, recovery label and held-conflict branch label differ between the two candidate closures. Generalized cycle observation only reads decisions; it does not execute elections or conflict geometry. Earlier snapshots and interrupted runs remain exploratory evidence and are excluded.', '',
        'CPU runs use adjacent interleaved pairs on the shared host without quiet-host waiting. Memory/frame runs use one saved CD3 tour for both sources; independently generated nearest-neighbour tours were rejected because junction counts differ. Frame times include traffic update and any pauses inside it. Thread CPU times are also recorded; gates use the requested elapsed frame measure.', '',
        '## Physical changes and remaining limitations', '',
        '- Removed the same-edge early collision return. Turning vehicles reserve the U-turn bulb across lateral slots; a blocked lateral retry can still advance along its safe corridor.',
        '- Removed startup sweep priming. Committed paths use exact lateral/control geometry in typed arrays, numeric signature keys, bounded LRU sweeps/body frontiers, bounded pending jobs, distance eviction and teleport invalidation. Body-pair work is shared across frames through a spatial index.',
        '- Wait-for analysis covers every road vehicle, including non-front agents, through leader, rollback, slot, kinematic, yield/election, active merge-order, occupied-path and exit-storage dependencies. Stale merge grants expire. The detector exposes residual locks outside the headline views; it is not a claim that every cycle is repaired.',
        '- Internal compound connectors can select their legal turn lane, restoring the approach-326 route. Admission checks actual stopped bodies on another approach. Directed one-way terminal sinks are pruned upstream from spawning/routing while legal two-way U-turns remain available.',
        '- Merge followers use normal car-following and brake toward the frontier. Zero-delta advancement stays finite. Travelling player avoidance permits a bounded heading slip; filtering at a standstill keeps the road tangent.', '',
        '## Held-on-green, compared like for like', '',
        'D4 = 100 × summed (heldWhileGreen + stillNotHeld) / summed approach green.T, using the frozen observer. Both sources exclude exitFull in the adjusted columns. Live has simultaneous labels: the lower endpoint removes every exitFull-labelled interval, the upper removes exitFull-only intervals. The full D4 gate is unchanged.', '',
        table(['Area', 'Tier', 'Seed', 'live full', 'CD5 full', 'live excl exit range', 'CD4 excl exit', 'CD5 excl exit', 'collides CD4→CD5', 'cross slot CD4→CD5', 'CD5 exitFull', 'CD5 ped'],
            [[r['area'], r['tier'], r['seed'], r['liveFull'], r['candidateFull'],
              f"{r['liveExclMin']:.2f}–{r['liveExclMax']:.2f}", r['CD4Excl'], r['candidateExcl'],
              f"{r['CD4BranchPct'].get('collides',0):.2f}→{r['branchPct'].get('collides',0):.2f}",
              f"{r['CD4BranchPct'].get('cross-approach slot',0):.2f}→{r['branchPct'].get('cross-approach slot',0):.2f}",
              r['branchPct'].get('exitFull', 0), r['branchPct'].get('ped', 0)] for r in A['d4']]), '',
        'Branch columns use the diagnostic sampler and its own unrounded green denominator. They explain held time; the full and exit-adjusted gate columns use frozen observer sums. Unlisted causes and raw seconds are preserved in REPORT_ANALYSIS. A physically occupied sweep and an unavailable downstream slot remain necessary holds; upstream portions of a clear cross-approach path can now advance behind the prior grant frontier.', '',
        table(['Area', 'Tier', 'Seed', 'crosses', 'diverges', 'merge', 'collides', 'cross slot', 'slot', 'exitFull', 'ped', 'other'],
              [[r['area'],r['tier'],r['seed'],r['branchPct'].get('crosses',0),
                sum(v for k,v in r['branchPct'].items() if k.startswith('diverge')),
                *[r['branchPct'].get(k,0) for k in ['merge','collides','cross-approach slot','slot','exitFull','ped']],
                sum(v for k,v in r['branchPct'].items() if k not in ['crosses','merge','collides','cross-approach slot','slot','exitFull','ped'] and not k.startswith('diverge'))]
               for r in A['d4']]), '',
        table(['Centre T3 seed', 'live all box stops veh·s', 'CD5 all box stops veh·s', 'live conflict stops veh·s', 'CD5 conflict stops veh·s'],
              [[r['seed'], r['liveBoxStopAll'], r['candidateBoxStopAll'], r['liveBoxVehS'], r['candidateBoxVehS']]
               for r in A['d4'] if r['area'] == NAMES[0] and r['tier'] == 3]), '',
        'The formerly misreported live box total comes directly from globalMetrics.boxStopVehSAll. Conflict-stopped time is a distinct counter, globalMetrics.boxConflictVehS (D3s), and is shown separately. Neither counter excuses a D4 failure.', '',
        '## Fifteen-minute matrix', '',
        table(['Area', 'Tier', 'Version', *METRICS], [[r['area'], r['tier'], v, *[r['values'][v][k] for k in METRICS]]
              for r in A['means'] for v in ['live', 'CD', 'CD3', 'CD5']]), '',
        'D3s is conflict-stopped vehicle-seconds. D5 columns are completed-wait mean/p90/max. D6 is higher-is-better; all other columns are lower-is-better. The seed bound and CD retention retain the original thresholds.', '',
        table(['Area', 'Tier', 'Seed', 'Against', 'Metric', 'Baseline', 'CD5'],
              [[r['area'], r['tier'], r['seed'], r['against'], r['metric'], r['baseline'], r['candidate']] for r in A['failures']])
              if A['failures'] else 'No per-seed metric bound fails.', '',
        '## Wait tails and compound sites against live', '',
        'Every site screen uses the independent live screen at the same camera, tier, seed and duration. These are whole-bubble comparisons; they do not isolate the causal effect of merging.', '',
        f"{len(site_bad)}/{len(A['sites'])} screens have a metric beyond the existing per-seed comparison bound; every such metric is listed. No new site threshold replaces a ship gate.", '',
        table(['Site', 'Seed', 'Members', 'D2 live→CD5', 'D3 live→CD5', 'D4 live→CD5', 'wait max live→CD5', 'D6 live→CD5', 'recovery live→CD5', 'Regressions'],
              [[f"({r['center'][0]:.1f},{r['center'][1]:.1f})", r['seed'], r['members'],
                *[f"{r['live'][k]:.2f}→{r['candidate'][k]:.2f}" for k in ['D2', 'D3', 'D4', 'D5max', 'D6', 'D8']],
                ','.join(r['regressions']) or 'none'] for r in A['sites']]), '',
        table(['Approach', 'Site seed', 'Crossings', 'Green s', 'Held s', 'exitFull s', 'Queue max'],
              [[a['ref'], r['seed'], sum(a['crossings'].values()), a['greenS'], a['heldS'], a['heldReasons'].get('exitFull', 0), a['queueMax']]
               for r in A['sites'] if abs(r['center'][0]-505.5) < 1 for a in r['approach326']]), '',
        '## No-lock audit', '',
        'Stationary time uses the production one-metre progress timer, continuously throughout the bubble. Cycle sets identify unique member sets; samples count frames with a generalized wait-for cycle across all vehicles. Every stationary episode over 60 s follows the cell table; causes are sampled after the episode crosses 60 s.', '',
        table(['Area', 'Tier', 'Seed', 'Min', 'Max stationary s', '>120 episodes', 'Cycle sets/samples', 'Recoveries CD5/live'],
              [[r['area'], r['tier'], r['seed'], r['minutes'], r['maxStationary'], r['over120'],
                f"{r['cycles']}/{r['cycleSamples']}", f"{r['recovered']}/{r['liveRecovered']}"] for r in A['locks']]), '',
        'Cycle rows retain the first and last observation of each member set in a cell. A set may recur between those observations; the sample count does not assert continuous duration.', '',
        table(['Area', 'Tier', 'Seed', 'Run min', 'Vehicle IDs', 'Edges', 'Locations x,z', 'First/last s', 'Samples', 'Initial dependencies'],
              [[r['area'], r['tier'], r['seed'], r['minutes'], ','.join(map(str,r['ids'])),
                ','.join(map(str,r['edges'])), '; '.join(f'{x:.1f},{z:.1f}' for x,z in r['location']),
                f"{r['start']:.2f}/{r['end']:.2f}", r['samples'], ','.join(r['causes'])]
               for r in A['cycles']]), '',
        table(['Area', 'Tier', 'Seed', 'Run min', 'Vehicle/edge', 'Start s', 'Max s', 'Location x,z', 'Observed causes after 60 s', 'End'],
              [[r['area'], r['tier'], r['seed'], r['minutes'], f"{r['id']}/{r['edge']}", r['start'], r['max'],
                f"{r['location'][0]:.1f},{r['location'][1]:.1f}",
                ', '.join(f'{k} {v:.1f}s' for k, v in sorted(r['causes'].items(), key=lambda kv: -kv[1])),
                f"{r['ended']} @ {r['end']:.1f}s"] for r in sorted(A['episodes'], key=lambda r: (r['minutes'], r['tier'], r['seed'], r['area'], r['start']))])
              if A['episodes'] else 'No episode exceeds 60 s.', '',
        '## Dead-end test', '',
        'The independent dead-end enumeration supplies the spatial coverage. A greedy cover places production-fleet bubbles close to every enumerated endpoint, with full-duration runs at both requested tiers. The per-spur visitor counters distinguish geometric coverage from actual vehicle exercise: disconnected stubs and forbidden one-way sinks can have no visitors. They are not described as exercised U-turns.', '',
        table(['Tier', 'Endpoints covered', 'Bubbles × min', 'Spurs with visitors', 'Unvisited edges', 'Max spur stationary s', '>120', 'Spur overlap samples', 'All-bubble max s', 'Cycle samples', 'Recoveries'],
              [[r['tier'], f"{r['covered']}/{r['nodes']}", f"{r['bubbles']} × {r['minutes']}", r['exercised'],
                ','.join(map(str, r['unvisited'])) or 'none', r['maxSpur'], r['over120'], r['overlaps'],
                r['maxAnywhere'], r['cycles'], r['recovered']] for r in A['deadends']]), '',
        table(['Tier', 'Bubble', 'Endpoint edges', 'Max spur s', 'All-bubble max s', 'Cycle samples', 'Recoveries'],
              [[r['tier'], f"({c['center'][0]:.1f},{c['center'][1]:.1f})", ','.join(map(str,c['edges'])),
                max(s['maxStationary'] for s in c['spurs']), c['maxStationaryAnywhere'], c['cycles'], c['recovered']]
               for r in A['deadends'] for c in r['cells']]), '',
        table(['Tier', 'Edge', 'Visitors', 'Max stationary s', '>120 vehicle IDs'],
              [[r['tier'], s['edge'], s['visitors'], s['maxStationary'], str(s['over120'])]
               for r in A['deadends'] for c in r['cells'] for s in c['spurs'] if s['edge'] in [677, 678]]), '',
        'Supplemental original-view regressions reseed the production fleet exactly as the frozen observer does and track both named spurs throughout each run. The only source addition is the RNG export used by the frozen observer. These runs prevent a zero-visitor spatial cell from being mistaken for a successful traffic exercise.', '',
        table(['Tier', 'Seed', 'Run min', 'Edge', 'Visitors', 'Max stationary s', '>120', 'Bubble cycle samples', 'Recoveries'],
              [[d['tier'], c['seed'], d['minutes'], s['edge'], s['visitors'], s['maxStationary'], len(s['over120']), c['cycles'], c['recovered']]
               for d in A['spurRegressions'] for c in d['cells'] for s in c['rows']]), '',
        table(['Tier', 'Bubble', 'Vehicle/edge', 'Location x,z', 'Start/max s', 'Causes after 60 s', 'End'],
              [[r['tier'], str(c['center']), f"{e['id']}/{e['edge']}",
                f"{e['location'][0]:.1f},{e['location'][1]:.1f}", f"{e['start']:.1f}/{e['max']:.1f}",
                ', '.join(f'{k} {v:.1f}s' for k,v in sorted(e['causes'].items(),key=lambda kv:-kv[1])),
                f"{e['ended']} @ {e['end']:.1f}s"]
               for r in A['deadends'] for c in r['cells'] for e in c['episodes']]), '',
        'The wider scan also observes locks away from the spurs. Any nonzero cycle count or bubble maximum over the stationary threshold is an unresolved failure; passing the spur-only column cannot establish that there is no lock anywhere.', '',
        'The dead-end harness logs episode details on its selected spur edges and maximum stationary time/cycles throughout the bubble. It does not retain episode details for every off-spur stop. The matrix episode table is exhaustive for the headline cells; that wider episode-detail limitation is disclosed here.', '',
        table(['Independent deadlock centre', 'Minutes', 'Frozen-by-held samples', 'Max stationary s', 'AI overlap samples', 'Recoveries'],
              [[str(r['center']), r['minutes'], r['frozenByHeld'], r['maxStationary'], r['aiOverlapSamples'], r['recovered']] for r in independent_locks]), '',
        '## Memory and per-frame CPU', '',
        'Node runs expose GC. Each adjacent pair uses the same saved junction tour at the same speed and duration. AB then BA order is alternated per tier. Memory MB uses 2^20 bytes, matching the verifier. Heap growth is the maximum minute sample minus load heap, so an empty final bubble cannot hide earlier growth. GC includes forced full collections in both sources. Host-load means are observed during each run.', '',
        table(['Tier', 'Pair', 'Version', 'Load heap MB', 'Peak/end growth MB', 'Build ms', 'Major GC max ms', 'Frame max/p99 ms', 'Thread CPU max/p99 ms', 'Cache peak MB', 'Host CPU %'],
              [[r['tier'], r['pair'], v, m['heap'], f"{m['peakGrowth']:.2f}/{m['endGrowth']:.2f}", m['build'],
                m['majorGc'], f"{m['frameMax']:.2f}/{m['p99']:.2f}", f"{m['computeMax']:.2f}/{m['computeP99']:.2f}",
                m['cachePeak']/1048576, 100*m['hostMean']] for r in A['tourPairs'] for v,m in r['values'].items()]), '',
        table(['Tier', 'Pair', 'Heap', 'Growth', 'GC', 'Build', 'Frame max', 'Frame p99'],
              [[r['tier'], r['pair'], *[r['passes'][k] for k in ['heap','growth','gc','build','max','p99']]] for r in A['tourPairs']]), '',
        'Limits remain CD3 + 15 MB load heap; 25 MB tour growth; CD3 + 10 ms maximum major GC; CD3 + 100 ms build; 1.5 × maximum frame compute; CD3 + 0.5 ms frame p99. No noisy result is removed. Windows thread-CPU counters have coarse resolution here and are supplemental; they do not replace elapsed frame measurements.', '',
        table(['D11 pair', 'Live compute s', 'CD5 compute s', 'Ratio'],
              [[r['pair'], r['totals']['live'], r['totals']['CD5'], r['ratio']] for r in A['cpuPairs']]), '',
        gates['D11 paired median ≤ 1.2×']['detail'] + ' median ratio.', '',
        '## D7, sweep geometry, tests and Chrome', '',
        table(['Area', 'Tier', 'Seed', 'Late/min live→CD5', 'Stopped29 live→CD5', 'Old late/early live→CD5', 'Gate'],
              [[r['area'], r['tier'], r['seed'], f"{r['values']['live']['late']:.2f}→{r['values']['CD5']['late']:.2f}",
                f"{r['values']['live']['stopped29']}→{r['values']['CD5']['stopped29']}",
                '→'.join(num(r['values'][v]['oldRatio']) for v in ['live','CD5']), r['passed']] for r in A['d7']]), '',
        table(['Area', 'Samples', 'Clean samples', 'p99 error m', 'Max error m', 'Max lateral m', 'Max longitudinal m', '>1 m longitudinal'],
              [[NAMES[i], r['samples'], r['clean'], r['p99'], r['max'], r['latMax'], r['lonMax'], r['lonOver1']] for i,r in enumerate(sweeps)]), '',
        f"Automated tests: {A['tests']['pass']}/{A['tests']['tests']} pass, {A['tests']['fail']} failures, {A['tests']['skipped']} skipped. Existing strict stalls and mixed-body checks remain enabled. Test source includes many shallow/sharp/U-turn fixtures, both car/bike dead-end grant orders, exact real compound routing, mixed-dependency cycles, cache eviction, and zero-delta updates.", '',
        table(['View', 'Live mean FPS', 'CD5 mean FPS', 'Paired Δ FPS', 'Each pair Δ FPS', 'Paired Δ 95% CI', 'Live range', 'CD5 range', 'Within observed noise'],
              [[r['view'], r['baseMean'], r['candidateMean'], r['deltaMean'],
                '/'.join(num(p['delta']) for p in r['pairs']),
                f"{r['paired95CI'][0]:.2f}–{r['paired95CI'][1]:.2f}",
                f"{r['baseRange'][0]:.2f}–{r['baseRange'][1]:.2f}", f"{r['candidateRange'][0]:.2f}–{r['candidateRange'][1]:.2f}",
                r['withinObservedNoise']] for r in fps_rows]), '',
        f"Browser GPU: `{current[0]['gpu']}`, tier {current[0]['tier']}. Baseline source is exact Git revision `17b43484`. " + gates['Chrome day/night and diag']['detail'] + '.', '',
        'Chrome runs use gpulock through openGame. Day/night screenshots, actual head/countdown samples, full pedestrian cycles and player-avoidance frames are retained in `browser3/`. FPS ranges describe the observed spread; no new numeric ship tolerance is introduced.', '',
        review.get('sceneAssessment',''), '',
        table(['Avoidance samples', 'Moving segments', 'Offset min/max m', 'Heading–motion median/p99/max °'],
              [[A['heading']['samples'], A['heading']['movingSegments'],
                f"{num(A['heading']['avoidMin'])}/{num(A['heading']['avoidMax'])}",
                '/'.join(num(A['heading'][k]) for k in ['medianSlipDegrees','p99SlipDegrees','maxSlipDegrees'])]]), '',
        review['assessment'], '',
        ('Short recorded steps still move backward or sideways relative to the body heading. Heading smoothing is therefore not established as fully resolved by these screenshots.'
         if slips and max(slips)>math.pi/2 else 'Recorded travelling avoidance shows body-heading alignment within the observed clip.'), '',
        '## Ship-bar decision', '',
        table(['Gate', 'Result', 'Evidence'], [[k, g['pass'], g['detail']] for k,g in gates.items()]), '',
        ('D4 is the only remaining failure; the like-for-like table above is the requested stopping evidence.'
         if failed and set(failed) <= {'D means against live', 'Per-seed live bound', 'Retention against CD'} and all(r['metric']=='D4' for r in A['failures'])
         else 'All measured failures remain failures under the requested gates. This candidate is not cleared for shipment.' if failed else 'The requested measured gates are satisfied.'), '',
        'STATUS: ' + ('GO' if not failed else 'NO-GO: ' + '; '.join(failed))]
    report = '\n'.join(lines)+'\n'
    (R/'docs/TRAFFIC-CD5_REPORT.md').write_text(report, encoding='utf-8')
    external = opt.report or R.parent/'traffic/TRAFFIC-CD5_REPORT.md'
    external.write_text(report, encoding='utf-8')
    print(report.splitlines()[-1])
    print(f'Inputs: {len(INPUTS)}; report: {external}')


if __name__ == '__main__':
    main()
