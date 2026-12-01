"""Audit launch resource evidence and immutable observer/source coverage."""
import argparse,collections,json
from traffic_cd8_run import OUT,FROZEN,dump,digest

def main(source=None):
    records=[]
    kinds={'headline','harness','harness-smoke','d4','sites','sweep','timed-tour','timed-d11','profile','untimed-state-tour','timed-probe','job-proof','graph','chrome'}
    for path in OUT.rglob('*.run.json'):
        d=json.loads(path.read_text(encoding='utf-8'))
        if d['kind'] in kinds:records.append(dict(d,record=str(path)))
    events=[];launches=[]
    for d in records:
        events.append((d['started'],1,d['id']))
        if d.get('ended'):events.append((d['ended'],-1,d['id']))
        launches.append({'id':d['id'],'exit':d.get('exit'),'quietBefore':d.get('quietBefore'),
            'freeRamBefore':d.get('freeRamBefore'),'pass':d.get('quietBefore') is False and d.get('freeRamBefore',0)>=3*1024**3})
    active=set();peak=0;over=[]
    for when,delta,label in sorted(events):
        if delta<0:active.discard(label)
        else:active.add(label)
        peak=max(peak,len(active))
        if len(active)>6:over.append({'time':when,'active':sorted(active)})
    expected=json.loads((OUT/'frozen-observer.json').read_text(encoding='utf-8'))
    actual={p.relative_to(FROZEN).as_posix():digest(p) for p in FROZEN.rglob('*') if p.is_file()}
    result={'launches':launches,'peakSimulations':peak,'overLimit':over,'unfinished':sorted(active),
        'allLaunchesGuarded':all(r['pass'] for r in launches),'observerByteIdentical':expected==actual,
        'observerFiles':len(expected),'source':source}
    if source:
        tests=[]
        for p in (OUT/'tests').glob('*.result.json'):
            d=json.loads(p.read_text(encoding='utf-8'));runs=d.get('fileRuns',[d])
            tests.append({'path':str(p),'pass':all(r['quietBefore'] is False and r['freeRamBefore']>=3*1024**3 for r in runs)})
        result['tests']=tests
        path=OUT/('browser-'+source)/'launch-windows.jsonl'
        rows=[json.loads(line) for line in path.read_text(encoding='utf-8').splitlines()] if path.exists() else []
        result['chrome']={'checks':len(rows),'launches':sum(not r['blocked'] for r in rows),
            'pass':all(r['blocked'] or not r['quietBefore'] and r['freeRamBefore']>=3*1024**3 for r in rows)}
    dump(OUT/'LAUNCH_AUDIT.json',result)
    print(json.dumps({k:v for k,v in result.items() if k not in ['launches','overLimit','tests']},ensure_ascii=False))
    return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('source',nargs='?');a=p.parse_args();main(a.source)
