"""Raw-derived CD9 comparisons, including stdlib-only historical cell streaming."""
from pathlib import Path
import argparse,gzip,json,statistics,hashlib
from traffic_cd9_run import OUT,ATTACH,save
from traffic_cd5_report import metrics,METRICS,SAFETY,NAMES
EXTRA30=['D7late','D7stopped29']
HIGHER={'D6','D7late'}

def read(p):
    with gzip.open(p,'rt',encoding='utf-8') if str(p).endswith('.gz') else open(p,encoding='utf-8') as f:return json.load(f)

def historical_cells(path):
    # Historical exports contain all 27 bubbles. Decode one cell at a time.
    buf=''
    with gzip.open(path,'rt',encoding='utf-8') as f:
        while '"cells"' not in buf:
            chunk=f.read(65536)
            if not chunk:raise ValueError('missing cells')
            buf+=chunk
        buf=buf.split('"cells"',1)[1];buf=buf[buf.index('[')+1:]
        depth=0;quoted=False;escape=False;parts=[]
        while buf:
            start=0
            for i,ch in enumerate(buf):
                if not depth:
                    if ch==']':return
                    if ch!='{':start=i+1;continue
                    depth=1;start=i;continue
                if quoted:
                    if escape:escape=False
                    elif ch==chr(92):escape=True
                    elif ch=='"':quoted=False
                elif ch=='"':quoted=True
                elif ch in '[{':depth+=1
                elif ch in ']}':
                    depth-=1
                    if not depth:
                        parts.append(buf[start:i+1]);yield json.loads(''.join(parts));parts=[];start=i+1
            if depth:parts.append(buf[start:])
            buf=f.read(1048576)
        if depth:raise ValueError('incomplete cell')

def harness_row(r,tier):
    return dict(tier=tier,index=r['index'],center=r['center'],max=r['maxStationaryAnywhere'],
        episodes=sum(e['max']>120 for e in r['episodes']),cycleSamples=r.get('cycleSamples'),
        maxCycle=r.get('maxCycleSeconds'),safety=r.get('overlapSamples',0),recovered=r['recovered'])

def summary(label,root=None):
    root=Path(root or OUT/label);out={'label':label,'root':str(root),'harness':[],'headline':[],'inputs':{}}
    def completed(p):
        run=p.with_name(p.name.replace('.json.gz','.run.json'))
        return not run.exists() or read(run).get('exit')==0
    def raw(p):
        out['inputs'][str(p)]=hashlib.sha256(p.read_bytes()).hexdigest();return read(p)
    for p in sorted(root.glob('harness/t*-b*.json.gz')):
        if not completed(p):continue
        d=raw(p);out['harness'] += [harness_row(r,d['tier']) for r in d['cells']]
    for minutes in [15,30]:
        for p in sorted((root/f'matrix-{minutes}').glob('t*-s*.json.gz')):
            if '.diag.' in p.name or not completed(p):continue
            d=raw(p);diag=p.with_name(p.name.replace('.json.gz','.diag.json.gz'));diags=raw(diag) if diag.exists() else []
            for area,r in enumerate(d['results']):
                D=metrics(r)
                if minutes==30:D.update(D7late=statistics.mean(r['globalMetrics']['crossingMinutes'][24:30]),D7stopped29=r['globalMetrics']['stoppedByMinute'][29])
                row=dict(tier=r['tier'],seed=d['seed'],area=area,minutes=minutes,D=D,
                    safety={k:r['globalMetrics'].get(k,0) for k in SAFETY},check=r['check'],
                    uncontrolled=len(r.get('uncontrolledApproaches',[])),headDisagreement=d['summary'].get('heads',{}).get('disagreeFrac',0),uncontrolledEntries=len(r.get('uncontrolledEntries',[])))
                if diags:
                    n=diags[area];es={(e['id'],e['start'],e['edge']):e for e in n.get('episodes',[])+n.get('openEpisodes',[])}
                    row['lock']={'max':n['maxStationary'],'episodes':sum(e['max']>120 for e in es.values()),'cycleSamples':sum(c['samples'] for c in n['cycles']),'recovered':n['recovered']}
                out['headline'].append(row)
    save(OUT/label/'summary.json.gz',out);return out

def live_summary():
    out=summary('live',ATTACH/'cd8/src-live');existing={(r['tier'],r['index']) for r in out['harness']}
    for tier in [1,3]:
        path=ATTACH/f'cd6/archive-export-seeded-live-t{tier}.json.gz'
        out['inputs'][str(path)]=hashlib.sha256(path.read_bytes()).hexdigest()
        out['harness'] += [harness_row(r,tier) for r in historical_cells(path) if (tier,r['index']) not in existing]
    out['harness'].sort(key=lambda r:(r['tier'],r['index']));save(OUT/'live/summary.json.gz',out);return out

def key(kind,r):
    return (r['tier'],r['index']) if kind=='harness' else (r['minutes'],r['tier'],r['seed'],r['area'])

def compare(a,b):
    result={'before':a['label'],'after':b['label'],'changes':[],'counts':{}}
    for kind in ['harness','headline']:
        before={key(kind,r):r for r in a[kind]};count=0
        for r in b[kind]:
            k=key(kind,r);old=before.get(k)
            if old is None:continue
            count+=1
            fields=[(m,old[m],r[m],False) for m in ['max','episodes','cycleSamples','safety','recovered'] if old.get(m) is not None and r.get(m) is not None] if kind=='harness' else (
                [('D.'+m,old['D'][m],r['D'][m],m in HIGHER) for m in METRICS+(EXTRA30 if r['minutes']==30 else [])]+
                [('safety.'+m,old['safety'][m],r['safety'][m],False) for m in SAFETY]+[('safety.check.'+m,old['check'].get(m,0),r['check'].get(m,0),False) for m in ['overlap','wrongWay']]+
                [('safety.'+m,old.get(m,0) or 0,r.get(m,0) or 0,False) for m in ['uncontrolled','uncontrolledEntries','headDisagreement']]+
                [('lock.'+m,old['lock'][m],r['lock'][m],False) for m in ['max','episodes','cycleSamples','recovered'] if 'lock' in old and 'lock' in r])
            for m,x,y,higher in fields:
                if abs(y-x)>1e-7:result['changes'].append(dict(kind=kind,cell=k,metric=m,before=x,after=y,worse=(y<x if higher else y>x),relative=(y-x)/x if x else None))
        result['counts'][kind]=count
    result['gateWorse']=[c for c in result['changes'] if c['worse'] and (c['kind']=='harness' and c['metric'] in ['max','episodes','safety'] or c['kind']=='headline' and (c['metric'] in ['lock.max','lock.episodes','lock.cycleSamples'] or c['metric'].startswith('safety.') or c['metric'].startswith('D.') and (c['relative'] is None or abs(c['relative'])>.1+1e-8)))]
    result['DMeans']=[]
    for minutes in [15,30]:
        for tier in [1,3]:
            for area in range(3):
                ar=[r for r in a['headline'] if (r['minutes'],r['tier'],r['area'])==(minutes,tier,area)]
                br=[r for r in b['headline'] if (r['minutes'],r['tier'],r['area'])==(minutes,tier,area)]
                if len(ar)!=3 or len(br)!=3:continue
                for m in METRICS+(EXTRA30 if minutes==30 else []):
                    x=statistics.mean(r['D'][m] for r in ar);y=statistics.mean(r['D'][m] for r in br)
                    result['DMeans'].append(dict(minutes=minutes,tier=tier,area=area,metric=m,before=x,after=y,passGate=(y>=.9*x-1e-7 if m in HIGHER else y<=1.1*x+1e-7)))
    result['DMeanFailures']=[r for r in result['DMeans'] if not r['passGate']]
    save(OUT/f'AB-{a["label"]}-{b["label"]}.json.gz',result);return result

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('mode',choices=['summary','compare','baselines']);p.add_argument('labels',nargs='*');p.add_argument('--root');a=p.parse_args()
    if a.mode=='baselines':
        rows=[live_summary(),summary('cd8',ATTACH/'cd8/src-own')]
        print(json.dumps([{k:len(r[k]) for k in ['harness','headline']} for r in rows]))
    elif a.mode=='summary':
        r=summary(a.labels[0],a.root);print(json.dumps({k:len(r[k]) for k in ['harness','headline']}))
    else:
        r=compare(*[read(OUT/l/'summary.json.gz') for l in a.labels]);print(json.dumps({k:v if k=='counts' else len(v) for k,v in r.items() if k in ['counts','changes','gateWorse','DMeanFailures']}))
