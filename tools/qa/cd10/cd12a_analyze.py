"""Raw-derived E1aB waits and per-cell physical locality (no acceptance waiver)."""
from common import *
from traffic_cd9_analyze import read,summary,key
from analyze import compare
import argparse,json,itertools,re,shutil

def gate_summary(label):
    # Existing frozen analyzer globs t*.json.gz; keep sidecars out of its view.
    view=OUT/label/'gate-inputs'
    for folder in ['matrix-15','matrix-30','harness']:
        for p in (OUT/label/folder).glob('*'):
            if not re.fullmatch(r't[13]-[sb]\d+(\.diag)?\.json\.gz|t[13]-[sb]\d+\.run\.json',p.name):continue
            dst=view/folder/p.name;dst.parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(p,dst)
    return summary(label,view)

def wait_summary(label):
    rows=[];long=[]
    for path in sorted((OUT/label).glob('**/*.walk.json.gz')):
        run=Path(str(path).replace('.walk.json.gz','.run.json'))
        if not run.exists() or read(run).get('exit')!=0:continue
        for area,r in enumerate(read(path)):
            if not r['center']:continue
            sites={}
            for name,point in [('signal',[-211,116]),('court',[670.1,24.9])]:
                candidates=[s for s in r['crossings'].values() if sum((x-y)**2 for x,y in zip(s['junction'],point))<1]
                sites[name]=max(candidates,key=lambda s:s['max']) if candidates else None
            episodes=[e for e in r['episodes'] if e['duration']>60+1e-7]
            for e in episodes:long.append({'file':str(path.relative_to(OUT)), 'area':area,'center':r['center'],**e})
            rows.append({'file':str(path.relative_to(OUT)),'area':area,'center':r['center'],'seconds':r['seconds'],
              'sites':sites,'over60':len(episodes),'maxReplanWait':r['maxReplanWait'],'maxReplanEpisode':r['maxReplanEpisode'],
              'replanEvents':r['replanEvents'],'overlap':r['overlap']})
    data={'label':label,'rows':rows,'over60':long}
    save(OUT/'E1aB'/f'{label}-waits.json.gz',data)
    return data

def locality(base,after):
    bs=gate_summary(base);fs=gate_summary(after);comparison=compare(bs,fs)
    maps={kind:{key(kind,r):r for r in bs[kind]} for kind in ['headline','harness']}
    rows=[]
    for path in sorted((OUT/after).glob('**/*.walk.json.gz')):
        rel=path.relative_to(OUT/after);bp=OUT/base/rel
        run=Path(str(path).replace('.walk.json.gz','.run.json'))
        if not bp.exists() or not run.exists() or read(run).get('exit')!=0:continue
        before=read(bp);final=read(path)
        for area,(b,f) in enumerate(zip(before,final)):
            if not b['center']:continue
            name=path.name.split('.')[0];tier=int(name.split('-')[0][1:]);part=int(name.split('-')[1][1:])
            kind='harness' if path.parent.name=='harness' else 'headline'
            k=(tier,part) if kind=='harness' else (int(path.parent.name.split('-')[1]),tier,part,area)
            changed=[c for c in comparison['changes'] if c['kind']==kind and tuple(c['cell'])==k]
            bh,fh=b['hashes'],f['hashes'];mh1,mh2=b['motionHashes'],f['motionHashes']
            first=next((i for i,(u,v) in enumerate(zip(bh,fh)) if u!=v),None)
            events1=b['decisions'];events2=f['decisions']
            event=next(((u,v) for u,v in itertools.zip_longest(events1,events2) if u!=v),None)
            times=[x['now'] for x in event or [] if x]
            first_event=min(times) if times else None
            at_first=[x for x in event or [] if x and abs(x['now']-(first*.05 if first is not None else -1))<.051]
            def affected(x):
                at=x.get('attempt')
                waits=[e for e in b['episodes'] if e['id']==x['id'] and e['start']<=x['now']<=e['last']+.1]
                age=max((x['now']-e['start'] for e in waits),default=0)
                return x['type']=='walk' and at and (at['signal'] or at['court']) and (at['need']>at['W'] or age+1e-7>=at['C'])
            intended=bool(at_first) and all(affected(x) for x in at_first)
            rows.append({'kind':kind,'cell':k,'center':b['center'],'resultEqual':not changed,'changes':changed,
              'stateHashes':len(bh),'stateEqual':bh==fh,'motionSamples':len(mh1),'motionEqual':mh1==mh2,
              'firstStateTime':first*.05 if first is not None else None,'firstDecisionTime':first_event,
              'firstDecision':event,'firstIsAffectedWalker':intended if first is not None else None})
    result={'before':base,'after':after,'rows':rows,'gateWorse':comparison['gateWorse'],'DMeanFailures':comparison['DMeanFailures']}
    save(OUT/'E1aB'/f'locality-{after}.json.gz',result);return result

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('mode',choices=['waits','locality','gate']);p.add_argument('labels',nargs='+');a=p.parse_args()
    if a.mode=='waits':
        for label in a.labels:
            d=wait_summary(label)
            print(json.dumps({'label':label,'rows':len(d['rows']),'over60':len(d['over60']),
              'sites':{name:max((r['sites'][name]['max'] for r in d['rows'] if r['sites'][name]),default=None) for name in ['signal','court']},
              'replan':max((r['maxReplanWait'] for r in d['rows']),default=None)}))
    elif a.mode=='locality':
        d=locality(*a.labels);print(json.dumps({'cells':len(d['rows']),'identical':sum(r['stateEqual'] for r in d['rows']),
          'gateWorse':d['gateWorse'],'localityBugs':[r['cell'] for r in d['rows'] if r['stateEqual'] is False and not r['firstIsAffectedWalker']]}))
    else:
        label=a.labels[0];s=gate_summary(label);c=compare(read(OUT/'cd9/summary.json.gz'),s)
        print(json.dumps({'label':label,'counts':c['counts'],'gateWorse':c['gateWorse'],'DMeanFailures':c['DMeanFailures']}))
