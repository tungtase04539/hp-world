"""Audit evidence identity, adjacent timing order and same-place live witnesses.

This checks the measurement record, not whether the product passes release gates.
"""
import argparse, hashlib, math
from pathlib import Path
from traffic_cd7_work import ROOT, OUT, ATTACH, manifest, read, write
from traffic_cd6_classify import directed_vector, map_sink


def audit(candidate):
    checks=[]
    def check(name,passed,detail):
        checks.append({'name':name,'pass':bool(passed),'detail':detail})
    source=read(OUT/candidate/'manifest.json')
    check('Final product manifest',manifest(ROOT)==source['files'],candidate)
    inputs=read(OUT/'REPORT_INPUTS.json')
    bad=[]
    for name,record in inputs.items():
        path=Path(name)
        if not path.exists() or hashlib.sha256(path.read_bytes()).hexdigest()!=record['sha256']:bad.append(name)
    check('Report input hashes',not bad,{'files':len(inputs),'changed':bad})
    observed=read(OUT/(candidate+'-observed')/'manifest.json')['files'];source_errors=[];matrix_files=[]
    for minutes in [15,30]:
        for path in (OUT/f'matrix-{candidate}-{minutes}').glob('t*-s*.json.gz'):
            if '.diag.' in path.name:continue
            matrix_files.append(str(path));raw=read(path)
            if any(observed.get('js/'+name)!=sha for name,sha in raw['sourceHashes'].items()):source_errors.append(str(path))
    check('Headline measured source hashes',bool(matrix_files) and not source_errors,
        {'runs':len(matrix_files),'mismatches':source_errors})

    perf=OUT/f'perf-{candidate}'
    timings=[(p,read(p)) for p in sorted(perf.glob('*.run.json'))]
    others=[(p,read(p)) for p in OUT.rglob('*.run.json') if p.parent!=perf]
    others.extend((p,read(p)) for p in (OUT/'tests').glob('*.json') if p.name!='inventory.json')
    overlaps=[];isolation=[];timed_sources=[]
    for path,row in timings:
        marker=read(str(path).replace('.run.json','.isolation.json'))
        if marker['activeOwnWorkers'] or marker['checked']>row['started']:isolation.append(str(path))
        files=manifest(OUT/marker['source']);raw=read(str(path).replace('.run.json','.json.gz'))
        correct=marker['sourceFiles']==files
        if path.name.startswith('d11-'):
            correct=correct and Path(raw['root'])==OUT/marker['source'] and all(
                files.get('js/'+name)==sha for name,sha in raw['sourceHashes'].items())
        else:correct=correct and Path(raw['jsDir'])==OUT/marker['source']/'js'
        if not correct:timed_sources.append(str(path))
        for other,record in others:
            if 'started' not in record or 'ended' not in record:continue
            if max(row['started'],record['started'])<min(row['ended'],record['ended']):
                overlaps.append([str(path),str(other)])
    check('No own timing overlap',bool(timings) and not overlaps,{'runs':len(timings),'overlaps':overlaps})
    check('Pre-run isolation records',bool(timings) and not isolation,isolation)
    check('Timed source identity',bool(timings) and not timed_sources,timed_sources)
    ordered=sorted(timings,key=lambda item:item[1]['started']);positions={p.name:i for i,(p,_) in enumerate(ordered)}
    pair_rows=read(perf/'pairs.json');order_errors=[]
    for pair in pair_rows:
        stem=f"t{pair['tier']}-p{pair['pair']}-r{pair['attempt']}-"
        expected=['cd3',candidate]
        if (pair['pair']+pair['attempt'])%2:expected.reverse()
        paths=[perf/(stem+label+'.run.json') for label in expected]
        rows=[read(p) for p in paths]
        if pair['order']!=expected or rows[0]['ended']>rows[1]['started'] or positions[paths[1].name]!=positions[paths[0].name]+1:
            order_errors.append(stem)
    for pair in range(3):
        expected=['live',candidate] if pair%2==0 else [candidate,'live']
        paths=[perf/f'd11-p{pair}-{label}.run.json' for label in expected];rows=[read(p) for p in paths]
        if rows[0]['ended']>rows[1]['started'] or positions[paths[1].name]!=positions[paths[0].name]+1:order_errors.append(f'd11-p{pair}')
    check('Alternating adjacent pairs',not order_errors,{'pairs':len(pair_rows),'errors':order_errors})

    graph=read(OUT/f'graph-{candidate}.json.gz');live_graph=read(ATTACH/'cd6/graph-live.json.gz')
    check('Authored road identity',graph['roadsHash']==live_graph['roadsHash'],graph['roadsHash'])
    proofs=[r for r in read(OUT/f'classifications-{candidate}.json.gz') if r['classification']=='c']
    cache={};bad=[]
    for episode in proofs:
        key=episode['tier'],episode['bubble']
        if key not in cache:cache[key]=read(OUT/f'reference/live-t{key[0]}/b{key[1]}.json.gz')['episodes']
        proof=episode['classCProof']
        raw=next((r for r in cache[key] if r['id']==proof['id'] and r['start']==proof['start']),None)
        equal=raw is not None and all(raw.get(k)==proof.get(k) for k in ['edge','dir','x','z','next','max','ended'])
        if equal:
            av=directed_vector(graph,episode);bv=directed_vector(live_graph,raw)
            denominator=math.hypot(*av)*math.hypot(*bv)
            equal=(raw['max']>120 and math.hypot(raw['x']-episode['x'],raw['z']-episode['z'])<=12
                and graph['edges'][episode['edge']]['sourceRoad']==live_graph['edges'][raw['edge']]['sourceRoad']
                and denominator>0 and sum(a*b for a,b in zip(av,bv))/denominator>=.9
                and map_sink(graph,episode) and map_sink(live_graph,raw))
        if not equal:bad.append([*key,episode['episodeIndex']])
    check('Every map-sink exemption has raw live proof',not bad,{'episodes':len(proofs),'invalid':bad})
    result={'candidate':candidate,'checks':checks,'pass':all(c['pass'] for c in checks)}
    write(OUT/'AUDIT.json',result)
    for row in checks:print(row)
    if not result['pass']:raise SystemExit(1)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('candidate');audit(parser.parse_args().candidate)
