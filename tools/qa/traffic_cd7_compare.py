"""Compute reproduction and one-factor A/B results from raw replay outputs."""
import argparse, gzip, hashlib, json, re, subprocess
from pathlib import Path
from traffic_cd7_work import ROOT, OUT, ATTACH, read, write
from traffic_cd5_report import metrics, NAMES, METRICS, SAFETY

def headline(label,minutes=15,slim=False):
    rows={}
    for p in sorted((OUT/f'matrix-{label}-{minutes}').glob('t*-s*.json.gz')):
        if '.diag.' in p.name:continue
        d=read(p);diag=read(str(p).replace('.json.gz','.diag.json.gz')) if Path(str(p).replace('.json.gz','.diag.json.gz')).exists() else None
        for i,r in enumerate(d['results']):
            g=diag[i] if diag else None
            rows[(r['tier'],d['seed'],i)]={'area':NAMES[i],'values':metrics(r),'result':r,'diagnostic':g,
                'safety':sum(r['globalMetrics'][k] for k in SAFETY),'harnessHashes':d['harnessHashes'],
                'headDisagree':d['summary']['heads']['disagreeFrac'],
                'uncontrolledEntries':sum(r['uncontrolledEntries'].values()),
                'uncontrolledApproaches':len(r['uncontrolledApproaches'])}
            if slim:
                row=rows[(r['tier'],d['seed'],i)]
                row['result']={'globalMetrics':{k:r['globalMetrics'][k] for k in ['crossingMinutes','stoppedByMinute']}}
                row['diagnostic']={k:g[k] for k in ['maxStationary','cycleSamples']} if g else None
    return rows

_harness_cache={}
def harness(label):
    files=sorted((OUT/f'harness-{label}').glob('t*-b*.json.gz'))
    signature=tuple((str(p),p.stat().st_size,p.stat().st_mtime_ns) for p in files)
    cached=_harness_cache.get(label)
    if cached and cached[0]==signature:return cached[1]
    rows={}
    for p in files:
        # Rejected heading runs can exceed the memory budget when their full
        # changing chains are parsed. Scalar comparisons never use those arrays.
        compact=OUT/'compact'/label/p.name
        if not compact.exists():
            compact.parent.mkdir(parents=True,exist_ok=True)
            subprocess.run(['node',str(ROOT/'tools/qa/traffic_cd7_compact.mjs'),str(p),str(compact)],check=True,stdout=subprocess.DEVNULL)
        d=read(compact)
        assert d['analysisCopy']['sha256']==hashlib.sha256(p.read_bytes()).hexdigest()
        for c in d['cells']:rows[d['tier'],c['index']]=harness_values(c)
    # Cache only the compact scalar table, never the large changing chains.
    # New or changed raw files invalidate the table within a resumed process.
    _harness_cache[label]=(signature,rows)
    return rows

def harness_values(c):
    return {'max':c['maxStationaryAnywhere'],'episodes':sum(e['max']>120 for e in c['episodes']),
        'cycles':c['cycleSamples'],'longestCycle':c['maxCycleSeconds'],'recovered':c['recovered'],
        'spurMax':max([0]+[s['maxStationary'] for s in c['spurs']]),
        'spurOver120':sum(len(s['over120']) for s in c['spurs']),'safety':c['overlapSamples']}

def published_locks():
    path=ATTACH/'reports/TRAFFIC-CD5_REPORT.md';source=path.read_text(encoding='utf-8-sig')
    section=source.split('## No-lock audit',1)[1].split('Cycle rows retain',1)[0]
    expected={}
    for line in section.splitlines():
        cells=[v.strip() for v in line.strip().strip('|').split('|')]
        if len(cells)!=8 or cells[0] not in NAMES:continue
        area,tier,seed,minutes=map(int,[NAMES.index(cells[0]),cells[1],cells[2],cells[3]])
        sets,samples=map(int,cells[6].split('/'));recovered,live=map(int,cells[7].split('/'))
        expected[tier,seed,area,minutes]=dict(max=float(cells[4]),over120=int(cells[5]),sets=sets,samples=samples,recovered=recovered,live=live)
    rows=[]
    for minutes in [15,30]:
        for tier in [1,3]:
            for seed in [1,2,3]:
                name=f't{tier}-s{seed}'
                data=read(OUT/f'matrix-cd5-{minutes}/{name}.json.gz')
                diag=read(OUT/f'matrix-cd5-{minutes}/{name}.diag.json.gz')
                live=read(OUT/f'matrix-live-{minutes}/{name}.json.gz')
                for area,(r,g,lr) in enumerate(zip(data['results'],diag,live['results'])):
                    key=tier,seed,area,minutes
                    actual=dict(max=g['maxStationary'],over120=sum(e['max']>120 for e in g['episodes']+g['openEpisodes']),
                        sets=len(g['cycles']),samples=g['cycleSamples'],recovered=r['recoveredKills'],live=lr['recoveredKills'])
                    rows.append({'cell':key,'repeat':actual,'published':expected.get(key),
                        'equal':key in expected and all(abs(actual[k]-expected[key][k])<1e-8 for k in actual)})
    return {'reference':str(path),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),
        'referenceKind':'published CD5 lock table; original historical diagnostic files were not supplied',
        'cells':len(rows),'matches':sum(r['equal'] for r in rows),'differences':[r for r in rows if not r['equal']]}

def reproduction():
    report=read(ATTACH/'cd6/REPORT_ANALYSIS.json.gz')
    historical={(r['tier'],r['seed'],NAMES.index(r['area'])):r['values']['CD5'] for r in report['matrix']}
    data=headline('cd5');errors=[]
    for key,r in data.items():
        for m,v in r['values'].items():
            if abs(v-historical[key][m])>1e-8:errors.append({'cell':key,'metric':m,'repeat':v,'reference':historical[key][m]})
    matches=[];diff=[]
    for tier in [1,3]:
        ref=OUT/f'reference/cd5-t{tier}/manifest.json'
        if not ref.exists():continue
        for c in read(ref)['cells']:
            key=(tier,c['index']);p=OUT/f'harness-cd5/t{tier}-b{c["index"]}.json.gz'
            if not p.exists():continue
            raw=gzip.decompress(p.read_bytes());start=re.search(rb'"cells"\s*:\s*\[',raw).end()
            cell=raw[start:-2];equal=hashlib.sha256(cell).hexdigest()==c['sha256'];matches.append({'cell':key,'equal':equal})
            if not equal:
                a=json.loads(cell);old=read(OUT/f'reference/cd5-t{tier}/b{c["index"]}.json.gz')
                matches[-1]['equal']=a==old
                if a!=old:diff.append({'cell':key,'repeat':harness_values(a),'reference':harness_values(old),
                    'changedFields':[k for k in old if old[k]!=a.get(k)]})
    return {'headlineCells':len(data),'headlineMetrics':len(data)*len(METRICS),'metricDifferences':errors,
        'harnessCases':len(matches),'harnessExactMatches':sum(r['equal'] for r in matches),'harnessDifferences':diff,
        'publishedLocks':published_locks()}

def compare(label,base='cd5'):
    a=headline(base,slim=True);b=headline(label,slim=True);metrics_worse=[];large=[];means=[];locks=[];hlocks=[];d7=[]
    for key,r in b.items():
        if key not in a:continue
        for m,v in r['values'].items():
            av=a[key]['values'][m];bad=v<av-1e-8 if m=='D6' else v>av+1e-8
            if bad:
                item={'cell':key,'metric':m,'base':av,'candidate':v};metrics_worse.append(item)
                if v<av*.9-1e-8 if m=='D6' else v>av*1.1+1e-8:large.append(item)
    for tier in [1,3]:
        for area in range(len(NAMES)):
            keys=[(tier,s,area) for s in [1,2,3]]
            if any(k not in a or k not in b for k in keys):continue
            for m in METRICS:
                av=sum(a[k]['values'][m] for k in keys)/len(keys);bv=sum(b[k]['values'][m] for k in keys)/len(keys)
                if (bv<av-1e-8 if m=='D6' else bv>av+1e-8):means.append({'tier':tier,'area':NAMES[area],'metric':m,'base':av,'candidate':bv})
    for minutes in [15,30]:
        aa=headline(base,minutes,slim=True);bb=headline(label,minutes,slim=True)
        for key,r in bb.items():
            if key not in aa:continue
            d=r['diagnostic'];ad=aa[key]['diagnostic']
            for m in ['maxStationary','cycleSamples']:
                if d[m]>ad[m]+1e-8:locks.append({'cell':[*key,minutes],'metric':m,'base':ad[m],'candidate':d[m]})
            if r['safety']>aa[key]['safety']:locks.append({'cell':[*key,minutes],'metric':'safety','base':aa[key]['safety'],'candidate':r['safety']})
            for metric in ['headDisagree','uncontrolledEntries','uncontrolledApproaches']:
                if r[metric]>aa[key][metric]:locks.append({'cell':[*key,minutes],'metric':metric,'base':aa[key][metric],'candidate':r[metric]})
            if minutes==30:
                old=aa[key]['result']['globalMetrics'];new=r['result']['globalMetrics']
                for metric,av,bv,lower in [
                    ('late crossings',sum(old['crossingMinutes'][24:30]),sum(new['crossingMinutes'][24:30]),True),
                    ('late stopped',old['stoppedByMinute'][29],new['stoppedByMinute'][29],False)]:
                    if bv<av if lower else bv>av:d7.append({'cell':key,'metric':metric,'base':av,'candidate':bv})
    aa=harness(base);bb=harness(label)
    for key,c in bb.items():
        if key not in aa:continue
        av=aa[key];bv=c
        for m in av:
            if bv[m]>av[m]+1e-8:hlocks.append({'cell':key,'metric':m,'base':av[m],'candidate':bv[m]})
    return {'candidate':label,'base':base,'headline15Cells':len(b),'headline30Cells':len(headline(label,30,slim=True)),
        'harnessCases':len(bb),'worseMetrics':metrics_worse,'worseMetrics10pct':large,'worseMeans':means,
        'worseHeadlineLocks':locks,'worseHarness':hlocks,'worseD7':d7}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('label',nargs='?');p.add_argument('--base',default='cd5');a=p.parse_args()
    d=compare(a.label,a.base) if a.label else reproduction();write(OUT/((('ab-'+a.label) if a.label else 'reproduction')+'.json.gz'),d)
    print(json.dumps({k:(len(v) if isinstance(v,list) else v) for k,v in d.items()},ensure_ascii=False))
    for k,v in d.items():
        if isinstance(v,list) and v:print(k,json.dumps(v[:6],ensure_ascii=False))
