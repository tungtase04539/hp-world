"""CD6 lock definitions applied cell-by-cell, retaining explicit raw witnesses."""
import argparse, collections, csv, gzip, hashlib, io, json, math, time
from pathlib import Path
from traffic_cd7_work import OUT, ATTACH, read, write
from traffic_cd7_compare import harness_values
from traffic_cd6_classify import cycle_in, directed_vector, map_sink

def classify(label,wait_for_runs=False):
    graph=read(OUT/f'graph-{label}.json.gz');livegraph=read(ATTACH/'cd6/graph-live.json.gz')
    assert graph['roadsHash']==livegraph['roadsHash']
    counts=collections.Counter();tables=[];records=[];inputs={}
    def tracked(p):
        if wait_for_runs and p.parent==OUT/f'harness-{label}':
            metadata=Path(str(p).removesuffix('.json.gz')+'.run.json')
            while not metadata.exists():time.sleep(1)
            assert read(metadata)['exit']==0,('Failed harness cell',metadata)
        inputs[str(p)]=hashlib.sha256(p.read_bytes()).hexdigest();return read(p)
    for tier in [1,3]:
        for index in range(len(read(OUT/'plan.json.gz')['plan'])):
            p=OUT/f'harness-{label}/t{tier}-b{index}.json.gz';lp=OUT/f'reference/live-t{tier}/b{index}.json.gz'
            cell=tracked(p)['cells'][0];live=tracked(lp);long_live=[e for e in live['episodes'] if e['max']>120]
            classes=collections.Counter()
            for ei,e in enumerate(cell['episodes']):
                if e['max']<=120:continue
                cycle=None;trace_index=None;bulb=None
                def uturn(v):
                    edge=graph['edges'][v['edge']];node=graph['nodes'][edge['a'] if v['dir'] else edge['b']];n=v.get('next')
                    return v['type']!='walk' and bool(n and n[0]==v['edge'] and n[1]!=v['dir'] or len(node['out'])==1 and (not edge['oneway'] or edge['oneway']==(1 if v['dir'] else 2)))
                if uturn(e):bulb=e
                for ti,trace in enumerate(e['chains']):
                    if bulb is None:bulb=next((v for v in trace['vehicles'] if uturn(v)),None)
                    if cycle is not None:continue
                    found=cycle_in(trace['vehicles'],e['id'])
                    if found and any(c['start']<=trace['time']<=c['end']+.05 and set(map(int,c['key'].split(',')))<=set(found) for c in cell['cycleEpisodes']):
                        cycle=found;trace_index=ti
                vector=directed_vector(graph,e);matches=[]
                for le in long_live:
                    if graph['edges'][e['edge']]['sourceRoad']!=livegraph['edges'][le['edge']]['sourceRoad']:continue
                    distance=math.hypot(le['x']-e['x'],le['z']-e['z'])
                    if distance>12:continue
                    lv=directed_vector(livegraph,le);denom=math.hypot(*vector)*math.hypot(*lv)
                    if denom and sum(a*b for a,b in zip(lv,vector))/denom>=.9:
                        matches.append({k:le.get(k) for k in ['id','edge','dir','x','z','next','max','start','ended']}|{'distance':distance})
                proof=next((m for m in sorted(matches,key=lambda r:r['distance']) if m.get('next') and m['next'][2] and map_sink(livegraph,m)),None)
                if bulb:category,why='b','dead-end/U-turn in dependency chain'
                elif cycle:category,why='a','directed wait cycle corroborated at the trace time'
                elif e.get('next') and e['next'][2] and map_sink(graph,e) and proof:category,why='c','same directed authored-road map sink also blocked live'
                else:category,why='d','other; no qualifying live map-route proof'
                classes[category]+=1;counts[tier,category]+=1
                records.append({'tier':tier,'bubble':index,'episodeIndex':ei,'raw':str(p),
                    **{k:e.get(k) for k in ['id','kind','type','edge','dir','x','z','start','max','end','ended','causes']},
                    'classification':category,'basis':why,'cycleWitness':cycle,'traceIndex':trace_index,
                    'bulbWitness':bulb and {k:bulb.get(k) for k in ['id','edge','dir','next']},
                    'classCProof':proof if category=='c' else None,'liveRaw':str(lp)})
            values=harness_values(cell);lv=harness_values(live)
            tables.append({'tier':tier,'bubble':index,'center':cell['center'],'candidate':values,'live':lv,'classes':dict(classes),
                'spurs':cell['spurs'],'gates':{'max':values['max']<=max(120,lv['max'])+1e-8,
                    'episodes':values['episodes']<=lv['episodes'],'recovery':values['recovered']<=lv['recovered'],
                    'cycles':values['longestCycle']<=10+1e-8,'spurs':values['spurOver120']==0,'safety':values['safety']==0}})
    summary={'candidate':label,'table':tables,'counts':[{'tier':t,'class':c,'episodes':n} for (t,c),n in counts.items()],'inputs':inputs}
    write(OUT/f'classifications-{label}.json.gz',records);write(OUT/f'harness-analysis-{label}.json.gz',summary)
    with gzip.open(OUT/f'lock-episodes-{label}.csv.gz','wt',newline='') as f:
        keys=['tier','bubble','id','kind','edge','dir','x','z','start','max','end','ended','classification','basis','raw','episodeIndex','liveRaw']
        writer=csv.DictWriter(f,fieldnames=keys,extrasaction='ignore');writer.writeheader();writer.writerows(records)
    print(json.dumps({'label':label,'cells':len(tables),'counts':summary['counts']}))

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('label');p.add_argument('--wait-for-runs',action='store_true')
    a=p.parse_args();classify(a.label,a.wait_for_runs)
