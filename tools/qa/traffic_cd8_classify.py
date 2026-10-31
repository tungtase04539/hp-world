"""Stream each lock trace once; retain all raw chains in the original gzip cells."""
import argparse,collections,csv,gzip,json,math
from ijson.common import ObjectBuilder
import ijson
from traffic_cd8_run import OUT,EVIDENCE,dump
from traffic_cd8_analyze import openraw,items
from traffic_cd6_classify import cycle_in,directed_vector,map_sink

def graph(path):
    return {key:list(items(path,key+'.item')) for key in ['nodes','edges']}

def compact_episodes(path,g,cycles=(),traces=True):
    episode=None;builder=None;building=None
    def uturn(v):
        if v['type']=='walk':return False
        edge=g['edges'][v['edge']];node=g['nodes'][edge['a'] if v['dir'] else edge['b']];n=v.get('next')
        can_return=not edge['oneway'] or edge['oneway']==(1 if v['dir'] else 2)
        return bool(n and n[0]==v['edge'] and n[1]!=v['dir'] or len(node['out'])==1 and can_return)
    prefix0='cells.item.episodes.item'
    with openraw(path) as f:
        for prefix,event,value in ijson.parse(f,use_float=True):
            if prefix==prefix0 and event=='start_map':episode={'firstTrace':None,'bulbWitness':None,'cycleWitness':None}
            if episode is None:continue
            if prefix.startswith(prefix0+'.') and prefix.count('.')==4 and event in ['number','string','boolean','null']:
                episode[prefix.rsplit('.',1)[1]]=value
            if prefix in [prefix0+'.next',prefix0+'.causes']+( [prefix0+'.chains.item'] if traces else []) and event in ['start_array','start_map']:
                builder=ObjectBuilder();building=prefix
            if builder is not None:
                builder.event(event,value)
                if prefix==building and event in ['end_map','end_array']:
                    d=builder.value
                    if building.endswith('.chains.item'):
                        if episode['firstTrace'] is None:episode['firstTrace']=d
                        if not episode['bulbWitness']:
                            episode['bulbWitness']=next((v for v in d['vehicles'] if uturn(v)),None)
                        if not episode['cycleWitness']:
                            found=cycle_in(d['vehicles'],episode['id'])
                            if found and any(c['start']<=d['time']<=c['end']+.05 and set(map(int,c['key'].split(',')))<=set(found) for c in cycles):episode['cycleWitness']={'time':d['time'],'ids':found}
                    else:episode[building.rsplit('.',1)[1]]=d
                    builder=None;building=None
            if prefix==prefix0 and event=='end_map':
                if uturn(episode) and not episode['bulbWitness']:episode['bulbWitness']={k:episode.get(k) for k in ['id','type','edge','dir','next']}
                if episode.get('max',0)>120:yield episode
                episode=None

def main(source):
    manifests=[json.loads((OUT/label/'manifest.json').read_text(encoding='utf-8')) for label in [source,'src-live']]
    assert manifests[0]['files']['js/mapdata.js']==manifests[1]['files']['js/mapdata.js'],'Authored map identity required for class (c)'
    gs={'candidate':graph(OUT/source/'graph.json.gz'),'live':graph(EVIDENCE/'cd6/graph-live.json.gz')}
    counts=collections.Counter();rows=[]
    dest=OUT/source/'locks';dest.mkdir(parents=True,exist_ok=True)
    with gzip.open(dest/'episodes.jsonl.gz','wt',encoding='utf-8') as data,gzip.open(dest/'episodes.csv.gz','wt',encoding='utf-8',newline='') as cf:
        writer=csv.DictWriter(cf,fieldnames=['tier','bubble','id','kind','edge','dir','x','z','start','max','ended','class','basis','firstWaitChain','liveMapProof']);writer.writeheader()
        for tier in [1,3]:
            for index in range(27):
                livepath=EVIDENCE/f'cd6/seeded-harness/live-blob-t{tier}-b{index}.json.gz'
                live=[{k:e.get(k) for k in ['id','edge','dir','x','z','start','max','ended','next']} for e in compact_episodes(livepath,gs['live'],traces=False)]
                byroad=collections.defaultdict(list)
                for e in live:byroad[gs['live']['edges'][e['edge']]['sourceRoad']].append(e)
                path=OUT/source/f'harness/t{tier}-b{index}.json.gz'
                cycles=list(items(path,'cells.item.cycleEpisodes.item'));cellcounts=collections.Counter()
                for e in compact_episodes(path,gs['candidate'],cycles):
                    proof=None
                    if e['bulbWitness']:category,basis='b','dead-end or U-turn in the dependency chain'
                    elif e['cycleWitness']:category,basis='a','reachable wait cycle corroborated by the simultaneous product detector'
                    else:
                        vector=directed_vector(gs['candidate'],e)
                        if e.get('next') and e['next'][2] and map_sink(gs['candidate'],e):
                            for le in byroad[gs['candidate']['edges'][e['edge']]['sourceRoad']]:
                                distance=math.hypot(le['x']-e['x'],le['z']-e['z']);v=directed_vector(gs['live'],le);denom=math.hypot(*v)*math.hypot(*vector)
                                if distance<=12 and denom and sum(a*b for a,b in zip(v,vector))/denom>=.9 and le.get('next') and le['next'][2] and map_sink(gs['live'],le):
                                    proof={k:le.get(k) for k in ['id','edge','dir','x','z','start','max','ended','next']};proof['distance']=distance;break
                        category,basis=('c','same directed map sink, authored source road and nearby live witness') if proof else ('d','other lock without qualifying live map proof')
                    counts[category]+=1;cellcounts[category]+=1
                    record=dict(e,tier=tier,bubble=index,classification=category,basis=basis,classCProof=proof)
                    json.dump(record,data,ensure_ascii=False,separators=(',',':'));data.write('\n')
                    row={k:e.get(k) for k in ['id','kind','edge','dir','x','z','start','max','ended']}
                    trace=e['firstTrace']['vehicles'] if e['firstTrace'] else [e]
                    chain='; '.join(str(v['id'])+':'+str(v.get('kind',v['type']))+'@'+str(v['edge'])+' -> '+','.join(w['reason']+':'+str(w['to']) for w in v.get('waits',[])) for v in trace)
                    row.update(tier=tier,bubble=index,**{'class':category,'basis':basis,'firstWaitChain':chain,'liveMapProof':json.dumps(proof,separators=(',',':'))});writer.writerow(row)
                rows.append({'tier':tier,'bubble':index,'classes':dict(cellcounts)})
                print('CLASSIFIED',tier,index,dict(cellcounts),flush=True)
    result={'source':source,'counts':dict(counts),'cells':rows,'unprovenOrFixRequired':sum(n for k,n in counts.items() if k!='c')}
    dump(dest/'SUMMARY.json',result);return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('source');main(p.parse_args().source)
