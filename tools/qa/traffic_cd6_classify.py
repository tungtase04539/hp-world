"""Classify every CD5/CD6 >120s episode from raw wait chains and exact live evidence.

Location proximity alone never excuses a wait-for cycle. Category (c) requires
a blocked route on both revisions, on the same directed physical road segment.
"""
from pathlib import Path
import argparse, collections, gzip, hashlib, json, math
from traffic_cd6_work import OUT

def read(path):
    return json.loads(gzip.decompress(Path(path).read_bytes()))

def cycle_in(trace, root):
    rows={v['id']:v for v in trace};seen=set();active=set()
    def visit(node):
        if node in active:return [node]
        if node in seen:return None
        seen.add(node);active.add(node)
        for edge in rows.get(node,{}).get('waits',[]):
            found=visit(edge['to'])
            if found:return [node]+found
        active.remove(node)
    return visit(root)

def directed_vector(graph, episode):
    points=graph['edges'][episode['edge']]['points'];sign=-1 if episode['dir'] else 1
    return [(points[-1][i]-points[0][i])*sign for i in range(2)]

def map_sink(graph,episode):
    edge=graph['edges'][episode['edge']]
    def allowed(e,d):return not e['oneway'] or e['oneway']==(2 if d else 1)
    node=graph['nodes'][edge['a'] if episode['dir'] else edge['b']]
    exits=[]
    for ref in node['out']:
        other=graph['edges'][ref>>1];direction=ref&1
        far=graph['nodes'][other['a'] if direction else other['b']]
        if ref>>1!=episode['edge'] and allowed(other,direction) and math.hypot(far['x'],far['z'])<=1618:
            exits.append(ref)
    return not exits and not allowed(edge,episode['dir']^1)

def main(suffix='p12'):
    graphs={v:read(OUT/f'graph-{v}.json.gz') for v in ['live','cd5',suffix]}
    table=[];counts=collections.Counter();all_episodes=[]
    files=[OUT/f'graph-{v}.json.gz' for v in graphs]
    assert len({g['roadsHash'] for g in graphs.values()})==1, 'Road identity matching requires the same authored roads'
    for tier in [1,3]:
        livepath=OUT/f'seeded-live-t{tier}.json.gz';live=read(livepath);files.append(livepath)
        assert Path(live['source']).resolve()==(OUT/'src-live-blob').resolve(), 'Final live harness requires literal Git blobs'
        livecells={c['index']:c for c in live['cells']}
        for label,prefix,graph in [('CD5','seeded-cd5',graphs['cd5']),('CD6','seeded-candidate-'+suffix,graphs[suffix])]:
            path=OUT/f'{prefix}-t{tier}.json.gz'
            candidate=read(path);files.append(path)
            expected_root=OUT/('src-cd5-blob' if label=='CD5' else 'src-'+suffix)
            assert Path(candidate['source']).resolve()==expected_root.resolve(), 'Final baseline source closure mismatch'
            assert len(candidate['cells'])==len(live['cells'])==len(live['plan']), 'Incomplete harness cannot certify a final source'
            assert candidate['planHash']==live['planHash'] and candidate['samplerHash']==live['samplerHash']
            for cell in candidate['cells']:
                if cell['index'] not in livecells:continue
                lc=livecells[cell['index']];long_live=[e for e in lc['episodes'] if e['max']>120]
                classifications=collections.Counter()
                actual_cycles=cell.get('cycleEpisodes',[])
                for episode in cell['episodes']:
                    if episode['max']<=120:continue
                    traces=episode['chains'];flat=[v for trace in traces for v in trace['vehicles']]
                    # A blocker pointer alone can outlive the decision which
                    # populated it. Require a simultaneous cycle from the
                    # product detector, which filters moving/stale decisions.
                    cycle=None
                    for trace in traces:
                        found=cycle_in(trace['vehicles'],episode['id'])
                        if not found:continue
                        witnessed=set(found)
                        if any(c['start']<=trace['time']<=c['end']+.05 and set(map(int,c['key'].split(',')))<=witnessed for c in actual_cycles):
                            cycle=found;break
                    def uturn(v):
                        if v['type']=='walk':return False
                        n=v.get('next');e=graph['edges'][v['edge']]
                        node=graph['nodes'][e['a'] if v['dir'] else e['b']]
                        can_return=not e['oneway'] or e['oneway']==(1 if v['dir'] else 2)
                        return bool(n and n[0]==v['edge'] and n[1]!=v['dir'] or len(node['out'])==1 and can_return)
                    bulb=next((v for v in [episode]+flat if uturn(v)),None)
                    vector=directed_vector(graph,episode)
                    matches=[]
                    for le in long_live:
                        if graph['edges'][episode['edge']]['sourceRoad']!=graphs['live']['edges'][le['edge']]['sourceRoad']:continue
                        distance=math.hypot(le['x']-episode['x'],le['z']-episode['z'])
                        if distance>12:continue
                        lv=directed_vector(graphs['live'],le)
                        denom=math.hypot(*vector)*math.hypot(*lv)
                        if denom and sum(a*b for a,b in zip(lv,vector))/denom>=.9:
                            matches.append({'id':le['id'],'edge':le['edge'],'dir':le['dir'],'location':[le['x'],le['z']],
                                'max':le['max'],'distance':distance,'next':le.get('next'),'start':le['start'],'ended':le['ended'],
                                'sourceRoad':graphs['live']['edges'][le['edge']]['sourceRoad']})
                    blocked=episode.get('next') and episode['next'][2]
                    map_match=next((m for m in sorted(matches,key=lambda x:x['distance']) if m.get('next') and m['next'][2]
                        and map_sink(graphs['live'],{'edge':m['edge'],'dir':m['dir']})),None)
                    if bulb:category,why='b','dead-end/U-turn in the dependency chain'
                    elif cycle:category,why='a','reachable directed wait-for cycle corroborated by the simultaneous product detector'
                    elif blocked and map_sink(graph,episode) and map_match:category,why='c','directed map sink without a legal return also stops live at the same physical place'
                    else:category,why='d','other lock; no qualifying live map-route proof'
                    classifications[category]+=1;counts[label,tier,category]+=1
                    all_episodes.append({'version':label,'tier':tier,'bubble':cell['index'],'center':cell['center'],
                        **episode,'classification':category,'basis':why,'cycleWitness':cycle,'bulbWitness':bulb,
                        'liveMatches':sorted(matches,key=lambda x:x['distance'])[:3], 'classCProof':map_match if category=='c' else None})
                table.append({'version':label,'tier':tier,'bubble':cell['index'],'center':cell['center'],
                    'liveMax':lc['maxStationaryAnywhere'],'candidateMax':cell['maxStationaryAnywhere'],
                    'liveEpisodes':len(long_live),'candidateEpisodes':sum(e['max']>120 for e in cell['episodes']),
                    'liveRecovered':lc['recovered'],'candidateRecovered':cell['recovered'],
                    'maxCycleSeconds':cell['maxCycleSeconds'],'cycleSamples':cell['cycleSamples'],
                    'spurMax':max([0]+[s['maxStationary'] for s in cell['spurs']]),
                    'spurOver120':sum(len(s['over120']) for s in cell['spurs']),
                    'spurDetails':cell['spurs'],
                    'overlapSamples':cell['overlapSamples'],'classes':dict(classifications),
                    'passes':{'max':cell['maxStationaryAnywhere']<=max(120,lc['maxStationaryAnywhere'])+1e-8,
                        'episodes':sum(e['max']>120 for e in cell['episodes'])<=len(long_live),
                        'recovery':cell['recovered']<=lc['recovered'],'cycles':cell['maxCycleSeconds']<=10+1e-8,
                        'spurs':all(not s['over120'] for s in cell['spurs'])}})
    inventory={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
    summary={'table':table,'counts':[{'version':v,'tier':t,'class':c,'episodes':n} for (v,t,c),n in counts.items()],
        'sourceHashes':inventory,'notes':['All episodes and changing cause chains are preserved in LOCK_CLASSIFICATIONS.json.gz.',
        'Removed means the observer saw removal; recovery versus ordinary cull is not individually attributed.',
        'Live has no exported generalized wait graph. Its cycle count is unavailable, not zero.']}
    for name,data in [('LOCK_CLASSIFICATIONS',all_episodes),('HARNESS_ANALYSIS',summary)]:
        (OUT/f'{name}.json.gz').write_bytes(gzip.compress(json.dumps(data,ensure_ascii=False).encode()))
    print(json.dumps({'cells':len(table),'episodes':len(all_episodes),'counts':summary['counts']}))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--candidate',default='p12');main(parser.parse_args().candidate)
