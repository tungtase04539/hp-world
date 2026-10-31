"""Independent final-source/evidence coverage audit for the generated CD6 report."""
import collections, gzip, hashlib, io, json, math, re, statistics, subprocess, tarfile
from pathlib import Path
from traffic_cd6_work import ROOT, OUT

def read(path):
    path=Path(path)
    if not path.exists():path=Path(str(path)+'.gz')
    b=path.read_bytes();return json.loads(gzip.decompress(b) if path.suffix=='.gz' else b)

def main():
    analysis=read(OUT/'REPORT_ANALYSIS.json.gz');inputs=read(OUT/'REPORT_INPUTS.json');source=analysis['source'];checks=[]
    def check(name,ok):
        checks.append({'name':name,'pass':bool(ok)})
        if not ok:raise AssertionError(name)
    check('Every report input retains its raw SHA256',all(hashlib.sha256(Path(p).read_bytes()).hexdigest()==v['sha256'] for p,v in inputs.items()))
    manifest=read(OUT/source/'manifest.json')
    final_files={str(p.relative_to(ROOT)).replace('\\','/'):hashlib.sha256(p.read_bytes()).hexdigest() for p in (ROOT/'js').rglob('*.js')}
    check('Every measured product JS byte equals the final tree',final_files==manifest['files'])
    for revision,label in [('17b43484','live'),('059b1d70','cd5'),('b8ba9f3d','cd3')]:
        canonical=OUT/f'src-{label}-blob';archive=OUT/f'src-{label}-exact'
        listing=subprocess.check_output(['git','ls-tree','-rz','--full-tree',revision,'js'],cwd=ROOT)
        expected={}
        for record in listing.split(b'\0'):
            if not record:continue
            metadata,name=record.split(b'\t',1);mode,kind,oid=metadata.split();assert kind==b'blob'
            expected[name.decode('utf-8')]=oid.decode()
        cm=read(canonical/'manifest.json');actual={}
        for name in expected:
            b=(canonical/name).read_bytes();actual[name]=hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
        check('Literal Git blob closure '+revision,actual==expected==cm['gitOids'] and all(
            hashlib.sha256((canonical/k).read_bytes()).hexdigest()==v for k,v in cm['files'].items()))
        am=read(archive/'manifest.json')['files']
        check('Historical archive has only CRLF/LF differences '+revision,am.keys()==cm['files'].keys() and all(
            hashlib.sha256((archive/k).read_bytes()).hexdigest()==v
            and (archive/k).read_bytes().replace(b'\r\n',b'\n')==(canonical/k).read_bytes().replace(b'\r\n',b'\n') for k,v in am.items()))
    expected_plan=read(OUT.parent/'cd5/deadend-plan.json')['plan'];sampler=None
    raw_cells={};live_proofs={}
    for tier in [1,3]:
        for version,prefix in [('live','seeded-live'),('CD5','seeded-cd5'),('CD6','seeded-candidate-'+source.removeprefix('src-'))]:
            d=read(OUT/f'{prefix}-t{tier}.json');sampler=sampler or d['samplerHash']
            check(f'Complete frozen 30-minute harness {version} T{tier}',
                len(d['cells'])==len(expected_plan) and d['plan']==expected_plan and d['samplerHash']==sampler
                and d['frames']==36000 and d['tier']==tier and 'fresh exact-source' in d['seedPolicy'] and all(c['frames']==36000 for c in d['cells'])
                and Path(d['source']).resolve()==(OUT/({'live':'src-live-blob','CD5':'src-cd5-blob'}.get(version,source))).resolve())
            for cell in d['cells']:
                raw_cells[version,tier,cell['index']]={'max':cell['maxStationaryAnywhere'],
                    'episodes':sum(e['max']>120 for e in cell['episodes']),'recovered':cell['recovered']}
                if version=='live':
                    for e in cell['episodes']:
                        if e['max']>120:live_proofs[tier,cell['index'],e['id'],e['edge'],e['dir'],e['start']]={k:e[k] for k in ['x','z','max','next']}
    del d,cell
    e=None
    check('Observer has not changed since baseline',hashlib.sha256((ROOT/'tools/qa/traffic_cd6_seeded_observer.mjs').read_bytes()).hexdigest()==sampler)
    for row in analysis['blobRepeatIdentity']:
        digests=[]
        for path in row['paths']:
            b=gzip.decompress(Path(path).read_bytes())
            normalized,n=re.subn(rb'("source"\s*:\s*)"(?:[^"\\]|\\.)*"',rb'\1"<source-root>"',b,count=1);assert n==1
            digests.append(hashlib.sha256(normalized).hexdigest())
        check(f"Literal-blob repeat payload {row['version']} T{row['tier']} #{row['bubble']}",
            row['normalizedPayloadHashes']==digests and row['equal']==(digests[0]==digests[1]))
    del b,normalized
    h=read(OUT/'HARNESS_ANALYSIS.json')
    for row in h['table']:
        cur=raw_cells[row['version'],row['tier'],row['bubble']];live=raw_cells['live',row['tier'],row['bubble']]
        check(f"Raw harness row {row['version']} T{row['tier']} #{row['bubble']}",
            row['candidateMax']==cur['max'] and row['liveMax']==live['max']
            and row['candidateEpisodes']==cur['episodes']
            and row['candidateRecovered']==cur['recovered'])
    episodes=read(OUT/'LOCK_CLASSIFICATIONS.json.gz')
    counts=collections.Counter((e['version'],e['tier'],e['classification']) for e in episodes)
    check('Classification counts and complete episode coverage',
        counts==collections.Counter({(r['version'],r['tier'],r['class']):r['episodes'] for r in h['counts']})
        and len(episodes)==sum(r['candidateEpisodes'] for r in h['table']))
    graphs={v:read(OUT/f'graph-{label}.json.gz') for v,label in [('live','live'),('CD5','cd5'),('CD6',source.removeprefix('src-'))]}
    check('Class-c geometry uses identical authored roads',len({g['roadsHash'] for g in graphs.values()})==1)
    def directed_sink(g,e,d):
        road=g['edges'][e];node=g['nodes'][road['a'] if d else road['b']]
        allowed=lambda edge,direction:not edge['oneway'] or edge['oneway']==(2 if direction else 1)
        if allowed(road,d^1):return False
        for ref in node['out']:
            other=g['edges'][ref>>1];far=g['nodes'][other['a'] if ref&1 else other['b']]
            if ref>>1!=e and allowed(other,ref&1) and math.hypot(far['x'],far['z'])<=1618:return False
        return True
    proofs=[]
    for e in episodes:
        if e['classification']!='c':continue
        witness=e['classCProof'];g=graphs[e['version']];live=graphs['live']
        key=e['tier'],e['bubble'],witness['id'],witness['edge'],witness['dir'],witness['start']
        recorded=live_proofs.get(key)
        a=g['edges'][e['edge']];b=live['edges'][witness['edge']]
        av=[(a['points'][-1][i]-a['points'][0][i])*(-1 if e['dir'] else 1) for i in range(2)]
        bv=[(b['points'][-1][i]-b['points'][0][i])*(-1 if witness['dir'] else 1) for i in range(2)]
        denominator=math.hypot(*av)*math.hypot(*bv)
        proofs.append(recorded is not None and recorded['max']==witness['max']
            and [recorded['x'],recorded['z']]==witness['location'] and recorded['next']==witness['next']
            and math.hypot(e['x']-recorded['x'],e['z']-recorded['z'])<=12 and a['sourceRoad']==b['sourceRoad']
            and denominator>0 and sum(x*y for x,y in zip(av,bv))/denominator>=.9
            and bool(e.get('next') and e['next'][2] and recorded.get('next') and recorded['next'][2])
            and directed_sink(g,e['edge'],e['dir']) and directed_sink(live,witness['edge'],witness['dir'])
            and not e.get('cycleWitness') and not e.get('bulbWitness'))
    check('Every class-c exemption has a raw live witness at the same directed sink',all(proofs))
    del episodes,live_proofs,graphs
    for pair in analysis['tourPairs']:
        attempts=[]
        for attempt in pair['attempts']:
            ds={v:read(OUT/f"perf-{source}/tour-t{pair['tier']}-p{pair['pair']}-r{attempt['attempt']}-{v}.json") for v in ['CD3','CD6']}
            runs={v:read(OUT/f"perf-{source}/tour-t{pair['tier']}-p{pair['pair']}-r{attempt['attempt']}-{v}.run.json") for v in ds}
            first,second=('CD6','CD3') if (pair['pair']+attempt['attempt'])%2 else ('CD3','CD6')
            check(f"Alternating adjacent source order T{pair['tier']} p{pair['pair']} r{attempt['attempt']}",
                runs[first]['ended']<=runs[second]['started'] and all(
                    Path(ds[v]['jsDir']).resolve()==(OUT/('src-cd3-exact' if v=='CD3' else source)/'js').resolve()
                    and int(ds[v]['tier'])==pair['tier'] and runs[v]['exit']==0 for v in ds))
            a,b=ds['CD3'],ds['CD6']
            p={'heap':b['memoryBuilt']['heapUsed']<=a['memoryBuilt']['heapUsed']+15*1048576,
               'growth':max(r['heapMB'] for r in b['rows'])-b['heapBuiltMB']<=25,
               'gc':b['majorGcMaxMs']<=a['majorGcMaxMs']+10,'build':b['buildMs']<=a['buildMs']+100,
               'max':b['maxFrame']<=1.5*a['maxFrame'],'p99':b['frameP99']<=a['frameP99']+.5}
            check(f"Raw paired gates T{pair['tier']} p{pair['pair']} r{attempt['attempt']}",p==attempt['passes'] and a['tourHash']==b['tourHash'])
            attempts.append(all(p.values()))
        check(f"Original plus two-rerun rule T{pair['tier']} p{pair['pair']}",
            pair['pass']==(attempts[0] or len(attempts)==3 and all(attempts[1:])))
    check('Four original CPU/memory pairs in each tier',
        {(p['tier'],p['pair']) for p in analysis['tourPairs']}=={(t,p) for t in [1,3] for p in range(4)})
    fps=read(OUT/f'browser-{source}/fps.json')['rows']
    for result in analysis['fps']:
        deltas=[]
        for pair in range(5):
            rows={v:next(r for r in fps if r['view']==result['view'] and r['pair']==pair and r['version']==v) for v in ['live','CD6']}
            deltas.append(rows['CD6']['fps']-rows['live']['fps'])
        mean=statistics.mean(deltas)
        check('Paired FPS gate '+result['view'],math.isclose(mean,result['meanDelta']) and result['pass']==(mean>=-1))
        margin=2.7764451051977987*statistics.stdev(deltas)/math.sqrt(len(deltas))
        check('Paired FPS confidence interval '+result['view'],all(math.isclose(x,y) for x,y in zip(result['ci95'],[mean-margin,mean+margin])))
    review=read(OUT/f'browser-{source}/visual-review.json')
    check('Inspected original Chrome frames retain their hashes',review['inspected'] and all(
        hashlib.sha256(Path(f['path']).read_bytes()).hexdigest()==f['sha256'] for f in review['files']))
    browser=read(OUT/f'browser-{source}/visual/browser.json')
    check('Chrome day and night cover all requested views',all(
        {v['name'] for r in browser['runs'] if r['revision']==revision for v in r['views']}=={'central','dbp','caudat'}
        for revision in ['current','current-night']))
    report=(ROOT/'docs/TRAFFIC-CD6_REPORT.md').read_bytes();copy=(ROOT.parent/'traffic/TRAFFIC-CD6_REPORT.md').read_bytes()
    failed=[name for name,g in analysis['gates'].items() if not g['pass']]
    expected='STATUS: '+('GO' if not failed else 'NO-GO: '+'; '.join(failed))
    check('Exact external report copy and verdict',report==copy and report.decode().strip().splitlines()[-1]==expected)
    output={'checks':checks,'pass':all(c['pass'] for c in checks),'source':source,'reportSha256':hashlib.sha256(report).hexdigest()}
    (OUT/'AUDIT.json').write_text(json.dumps(output,indent=1),encoding='utf-8')
    print(json.dumps({'pass':output['pass'],'checks':len(checks),'source':source}))

if __name__=='__main__':main()
