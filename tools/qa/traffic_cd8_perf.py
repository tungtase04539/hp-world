"""Unchanged CD6 pair gates, serial adjacent AB/BA, all failures rerun twice."""
import argparse,gzip,json,shutil,statistics
from pathlib import Path
from traffic_cd8_run import ROOT,OUT,EVIDENCE,launch,dump

def read(prefix):
    path=Path(str(prefix)+'.json')
    if path.exists():
        target=Path(str(path)+'.gz')
        with path.open('rb') as src,gzip.open(target,'wb') as dst:shutil.copyfileobj(src,dst,1048576)
        path.unlink();path=target
    else:path=Path(str(path)+'.gz')
    with gzip.open(path,'rt',encoding='utf-8') as f:return json.load(f)

def values(d):
    return {'heap':d['memoryBuilt']['heapUsed']/1048576,'growth':max(r['heapMB'] for r in d['rows'])-d['heapBuiltMB'],
        'gc':d['majorGcMaxMs'],'build':d['buildMs'],'max':d['maxFrame'],'p99':d['frameP99']}

def passes(a,b):
    a,b=values(a),values(b)
    return {'heap':b['heap']<=a['heap']+15,'growth':b['growth']<=25,'gc':b['gc']<=a['gc']+10,
        'build':b['build']<=a['build']+100,'max':b['max']<=a['max']*1.5,'p99':b['p99']<=a['p99']+.5}

def main(source,profiles=False):
    # Untimed queues must already be drained. Metadata with exit=None is an
    # unfinished run, never evidence that this is an idle measurement window.
    active=[]
    for path in OUT.glob('src-*/**/*.run.json'):
        d=json.loads(path.read_text(encoding='utf-8'))
        if d.get('exit') is None:active.append(str(path))
    assert not active,active
    dest=OUT/source/'perf';tour=EVIDENCE/'cd5/perf-final3/tour.json';tool=EVIDENCE/'cd5/memtour_fixed.mjs'
    pairs=[]
    def pair(tier,index,attempt):
        versions=[('CD3',OUT/'src-cd3'),('CD8',OUT/source)]
        if (index+attempt)%2:versions.reverse()
        data={}
        for label,root in versions:
            prefix=dest/f'tour-t{tier}-p{index}-r{attempt}-{label}'
            launch({'id':prefix.relative_to(OUT).as_posix(),'prefix':str(prefix),'kind':'timed-tour','timed':True,
                'command':['node','--expose-gc','--trace-gc','--import','./tests/net/register.mjs',str(tool),str(root/'js'),'60','12',str(prefix)+'.json'],
                'env':{'HP_TIER':str(tier),'TRAFFIC_FIXED_TOUR':str(tour)}})
            data[label]=read(prefix)
        assert data['CD3']['tourHash']==data['CD8']['tourHash']
        assert [r['player'] for r in data['CD3']['rows']]==[r['player'] for r in data['CD8']['rows']]
        result={'tier':tier,'pair':index,'attempt':attempt,'order':[v for v,_ in versions],'values':{v:values(d) for v,d in data.items()},'passes':passes(data['CD3'],data['CD8'])}
        pairs.append(result);dump(dest/'PAIRS.json',pairs);return result
    failures=[]
    for tier in [1,3]:
        for index in range(4):
            result=pair(tier,index,0)
            if not all(result['passes'].values()):failures.append((tier,index))
    for tier,index in failures:
        for attempt in [1,2]:pair(tier,index,attempt)
    for index in range(3):
        versions=[('live',OUT/'src-live'),('CD8',OUT/source)]
        if index%2:versions.reverse()
        for label,root in versions:
            prefix=dest/f'd11-p{index}-{label}'
            launch({'id':prefix.relative_to(OUT).as_posix(),'prefix':str(prefix),'kind':'timed-d11','timed':True,
                'command':['node','--import','./tests/net/register.mjs','tools/qa/traffic_cpu_ab.mjs','--minutes','4','--out',str(prefix)+'.json'],
                'env':{'ROOT':str(root),'HP_TIER':'3'}});read(prefix)
    if profiles:
        for tier in [1,3]:
            for label,root in [('CD3',OUT/'src-cd3'),('CD8',OUT/source)]:
                prefix=dest/f'profile-t{tier}-{label}'
                launch({'id':prefix.relative_to(OUT).as_posix(),'prefix':str(prefix),'kind':'profile','command':[
                    'node','--expose-gc','--cpu-prof','--cpu-prof-dir='+str(dest),'--cpu-prof-name='+prefix.name+'.cpuprofile',
                    '--import','./tests/net/register.mjs',str(tool),str(root/'js'),'60','12',str(prefix)+'.json'],
                    'env':{'HP_TIER':str(tier),'TRAFFIC_FIXED_TOUR':str(tour)}});read(prefix)
                raw=dest/(prefix.name+'.cpuprofile')
                if raw.exists():
                    with raw.open('rb') as src,gzip.open(str(raw)+'.gz','wb') as dst:shutil.copyfileobj(src,dst,1048576)
                    raw.unlink()
    dump(dest/'COMPLETE.json',{'source':source,'pairs':len(pairs),'originalPairs':8,'rerunPairs':len(pairs)-8,'d11Pairs':3,'profiles':profiles})

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('source');p.add_argument('--profiles',action='store_true');a=p.parse_args();main(a.source,a.profiles)
