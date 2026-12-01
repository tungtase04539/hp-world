"""Stream raw gzip evidence to compact CD8 summaries and pair comparisons."""
from pathlib import Path
import argparse, gzip, hashlib, json, statistics
import ijson
from ijson.common import ObjectBuilder
from traffic_cd8_run import OUT, EVIDENCE, digest, dump
from traffic_cd5_report import metrics, held, worse, METRICS, SAFETY, NAMES

def openraw(path):
    path=Path(path)
    if not path.exists():path=Path(str(path)+'.gz')
    return gzip.open(path,'rb') if path.suffix=='.gz' else path.open('rb')

def items(path,prefix):
    with openraw(path) as f:yield from ijson.items(f,prefix,use_float=True)

def harness(path):
    rows=[];cell=None;builder=None;root=None
    with openraw(path) as f:
        for prefix,event,value in ijson.parse(f,use_float=True):
            if prefix=='cells.item' and event=='start_map':cell={'episodes':0,'episodeCount':0,'cycleEpisodeCount':0,'spurs':[]}
            if cell is None:continue
            # Changing dependency chains dominate large files. Discard their
            # events immediately; only the episode's own maximum is a scalar.
            if prefix.startswith('cells.item.episodes.'):
                if prefix=='cells.item.episodes.item' and event=='start_map':cell['episodeCount']+=1
                elif prefix=='cells.item.episodes.item.max' and event=='number':cell['episodes']+=int(value>120)
                continue
            if prefix.startswith('cells.item.cycleEpisodes.'):
                if prefix=='cells.item.cycleEpisodes.item' and event=='start_map':cell['cycleEpisodeCount']+=1
                continue
            if prefix=='cells.item.spurs.item' and event=='start_map' or prefix=='cells.item.center' and event=='start_array':builder=ObjectBuilder();root=prefix
            if builder is not None:
                builder.event(event,value)
                if prefix==root and event in ['end_map','end_array']:
                    d=builder.value
                    if root=='cells.item.center':cell['center']=d
                    else:cell['spurs'].append({'edge':d['edge'],'max':d['maxStationary'],'over120':len(d['over120']),'visitors':d['visitors']})
                    builder=None
            if prefix.startswith('cells.item.') and prefix.count('.')==2 and event in ['number','string','boolean','null']:cell[prefix.rsplit('.',1)[1]]=value
            if prefix=='cells.item' and event=='end_map':
                cell['max']=cell.pop('maxStationaryAnywhere');cell['cycles']=cell.pop('maxCycleSeconds');cell['spurMax']=max([s['max'] for s in cell['spurs']]+[0]);cell['spurOver120']=sum(s['over120'] for s in cell['spurs']);rows.append(cell);cell=None
    return rows

def headline(path):
    rows=[]
    for index,r in enumerate(items(path,'results.item')):
        rows.append({'area':index,'center':r['center'],'minutes':r['minutes'],'tier':r['tier'],
            'D':metrics(r),'safety':{k:r['globalMetrics'].get(k,0) for k in SAFETY},
            'held':dict(zip(['green','total','flags','still'],held(r))),
            'crossingMinutes':r['globalMetrics']['crossingMinutes'],'stoppedByMinute':r['globalMetrics']['stoppedByMinute'],
            'maxFrozen':max([e['dur'] for e in r['stuck60']['worst']]+[0]),'episodesFrozen':r['stuck60']['total'],
            'fleet':r['fleet'],'check':r['check'],'uncontrolledApproaches':r['uncontrolledApproaches'],'uncontrolledEntries':r['uncontrolledEntries']})
    return rows

def diagnostic(path):
    result=[]
    for row in items(path,'item'):
        unique={(e['id'],e['start'],e['edge']):e for e in row.get('episodes',[])+row.get('openEpisodes',[])}
        result.append({'max':row['maxStationary'],'episodes':sum(e['max']>120 for e in unique.values()),
            'cycleSamples':sum(c['samples'] for c in row['cycles']),'cycleSets':len(row['cycles']),'cycles':row['cycles'],
            'green':row['green'],'held':row['held'],'recovered':row['recovered']})
    return result

def summarize(label,allow_partial=False):
    root=OUT/label;result={'source':label,'harness':[],'headline':[],'missing':[]}
    for tier in [1,3]:
        for index in range(27):
            path=root/f'harness/t{tier}-b{index}.json.gz'
            if path.exists():
                row=harness(path)[0];result['harness'].append(dict(row,tier=tier))
            else:result['missing'].append(str(path))
        for minutes in [15,30]:
            for seed in [1,2,3]:
                path=root/f'matrix-{minutes}/t{tier}-s{seed}.json.gz';diag=root/f'matrix-{minutes}/t{tier}-s{seed}.diag.json.gz'
                if path.exists() and diag.exists():
                    rows=headline(path);ds=diagnostic(diag)
                    for row,d in zip(rows,ds):result['headline'].append(dict(row,seed=seed,lock=d))
                else:result['missing'].append(str(path))
    if not allow_partial:assert not result['missing'],result['missing']
    dump(OUT/(label+'-summary.json'),result);return result

def baselines():
    for label in ['live','cd5','CD']:
        result={'source':label,'harness':[],'headline':[]}
        if label!='CD':
            for tier in [1,3]:
                rows=harness(EVIDENCE/f'cd6/seeded-{label}-t{tier}.json.gz')
                result['harness'].extend(dict(row,tier=tier) for row in rows)
        for minutes in [15,30]:
            for tier in [1,3]:
                for seed in [1,2,3]:
                    if label=='live':rel=f'cd2/pending-owner-matrix-live/t{tier}-s{seed}.json' if minutes==15 else f'cd3/d7-live/t{tier}-s{seed}.json'
                    elif label=='cd5':rel=f'cd5/{"final3" if minutes==15 else "final3-long"}/t{tier}-s{seed}.json'
                    elif minutes==15:rel=f'cd-final-v5/cd-final-v5-t{tier}-s{seed}.json'
                    else:continue
                    path=EVIDENCE/rel
                    rows=headline(path)
                    ds=diagnostic(str(path).removesuffix('.json')+'.diag.json') if label=='cd5' else None
                    for i,row in enumerate(rows):
                        if ds:row['lock']=ds[i]
                        result['headline'].append(dict(row,seed=seed,raw=str(path)))
        dump(OUT/(label+'-summary.json'),result)

def compare(a,b):
    hkeys=['max','nativeMaxStationary','episodes','episodeCount','cycles','cycleSamples','cycleEpisodeCount','recovered','overlapSamples','spurMax','spurOver120']
    changes=[]
    for kind,keyfn in [('harness',lambda r:(r['tier'],r['index'])),('headline',lambda r:(r['tier'],r['seed'],r['area'],r['minutes']))]:
        before={keyfn(r):r for r in a[kind]}
        for row in b[kind]:
            key=keyfn(row)
            if key not in before:continue
            old=before[key]
            if kind=='harness':
                pairs=[(k,old[k],row[k],False) for k in hkeys if k in old and k in row]
                spurs={s['edge']:s for s in old['spurs']}
                for spur in row['spurs']:
                    if spur['edge'] in spurs:pairs.extend((f"spur.{spur['edge']}.{k}",spurs[spur['edge']][k],spur[k],False) for k in ['max','over120'])
            else:
                pairs=[(k,old['D'][k],row['D'][k],k=='D6') for k in METRICS]
                if row['minutes']==30:
                    pairs.extend([('D7.late',statistics.mean(old['crossingMinutes'][24:30]),statistics.mean(row['crossingMinutes'][24:30]),True),
                                  ('D7.stopped29',old['stoppedByMinute'][29],row['stoppedByMinute'][29],False)])
                if 'lock' in old and 'lock' in row:pairs.extend(('lock.'+k,old['lock'][k],row['lock'][k],False) for k in ['max','episodes','cycleSamples','recovered'])
                pairs.extend(('safety.'+k,old['safety'][k],row['safety'][k],False) for k in SAFETY)
                if 'check' in old and 'check' in row:pairs.extend(('check.'+k,old['check'][k],row['check'][k],False) for k in ['overlap','wrongWay'])
            for metric,v0,v1,higher in pairs:
                delta=v1-v0
                if abs(delta)>1e-7:changes.append({'kind':kind,'cell':key,'metric':metric,'before':v0,'after':v1,'worse':delta<0 if higher else delta>0})
    return {'before':a['source'],'after':b['source'],'changes':changes,'worse':sum(c['worse'] for c in changes),
        'better':sum(not c['worse'] for c in changes),'byKind':{k:sum(c['worse'] and c['kind']==k for c in changes) for k in ['headline','harness']}}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);s=p.add_subparsers(dest='mode',required=True)
    s.add_parser('baselines')
    a=s.add_parser('summarize');a.add_argument('source');a.add_argument('--partial',action='store_true')
    c=s.add_parser('compare');c.add_argument('before');c.add_argument('after')
    args=p.parse_args()
    if args.mode=='baselines':baselines()
    elif args.mode=='summarize':
        r=summarize(args.source,args.partial);print(json.dumps({'source':r['source'],'harness':len(r['harness']),'headline':len(r['headline']),'missing':len(r['missing'])}))
    else:
        r=compare(*[json.loads((OUT/(label+'-summary.json')).read_text(encoding='utf-8')) for label in [args.before,args.after]])
        dump(OUT/f'AB-{args.before}-{args.after}.json',r);print(json.dumps({k:v for k,v in r.items() if k!='changes'}))
