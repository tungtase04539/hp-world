"""Serial adjacent CPU/memory pairs on one saved CD3 tour, with all raw frames.

No own simulation may overlap these acceptance runs. No quiet-host filtering.
"""
import argparse, gzip, json, os, time
from pathlib import Path
from traffic_cd7_work import ROOT, OUT, ATTACH, execute, read, write, manifest
from traffic_cd6_accept import pair_pass, pair_values

def isolated(prefix,label):
    """Record an empty own-worker set before every acceptance subprocess."""
    record=Path(str(prefix)+'.isolation.json')
    if Path(str(prefix)+'.run.json').exists():
        assert record.exists(),('Completed acceptance run has no original isolation record',prefix)
        assert read(record)['sourceFiles']==manifest(OUT/label),('Measured source changed',label)
        return
    active=[]
    for process in Path('/proc').iterdir():
        if not process.name.isdigit():continue
        try:
            args=(process/'cmdline').read_bytes().split(b'\0')
            if not args or Path(args[0].decode()).name!='node':continue
            decoded=[arg.decode() for arg in args if arg]
            if any('tests/net/' in arg or 'traffic_' in arg or arg=='--test' for arg in decoded):
                active.append({'pid':int(process.name),'command':decoded})
        except (OSError,UnicodeError):continue
    files=manifest(OUT/label)
    assert files==read(OUT/label/'manifest.json')['files'],('Immutable source changed',label)
    write(str(prefix)+'.isolation.json',{'checked':time.time(),'activeOwnWorkers':active,
        'source':label,'sourceFiles':files})
    assert not active,('Drain own simulations and tests before timing',active)

def tour(label,tier,prefix,profile=False,minutes=60):
    prefix.parent.mkdir(parents=True,exist_ok=True)
    cmd=['node','--expose-gc','--trace-gc']
    if profile:cmd+=['--cpu-prof','--cpu-prof-dir='+str(prefix.parent),'--cpu-prof-name='+prefix.name+'.cpuprofile']
    cmd+=['--import','./tests/net/register.mjs','tools/qa/traffic_cd7_memtour.mjs',str(OUT/label/'js'),str(minutes),'12',str(prefix)+'.json']
    execute(cmd,prefix,{'HP_TIER':str(tier),'TRAFFIC_FIXED_TOUR':str(OUT/'tour.json')})
    if profile:
        p=prefix.with_suffix('.cpuprofile')
        if p.exists():p.with_suffix('.cpuprofile.gz').write_bytes(gzip.compress(p.read_bytes()));p.unlink()
    return read(str(prefix)+'.json')

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('mode',choices=['profile','pairs','quick']);p.add_argument('candidate',default='cd5',nargs='?');p.add_argument('--pairs',type=int,default=4);p.add_argument('--reruns',action='store_true');a=p.parse_args()
    if a.mode=='profile':
        for tier in [1,3]:
            for label in ['cd3',a.candidate]:tour(label,tier,OUT/'profiles'/f'{label}-t{tier}',True)
        return
    if a.mode=='quick':
        for label in ['cd3',a.candidate]:tour(label,3,OUT/'quick-perf'/label,minutes=10)
        return
    data=[];failures=[]
    def pair(tier,index,attempt):
        rows={};order=['cd3',a.candidate]
        if (index+attempt)%2:order.reverse()
        for label in order:
            prefix=OUT/f'perf-{a.candidate}'/f't{tier}-p{index}-r{attempt}-{label}'
            isolated(prefix,label);rows[label]=tour(label,tier,prefix)
        av,bv=rows['cd3'],rows[a.candidate]
        assert av['tourHash']==bv['tourHash']
        assert [r['player'] for r in av['rows']]==[r['player'] for r in bv['rows']]
        r={'tier':tier,'pair':index,'attempt':attempt,'order':order,'tourHash':av['tourHash'],
            'base':pair_values(av),'candidate':pair_values(bv),'gates':pair_pass(av,bv)}
        data.append(r);write(OUT/f'perf-{a.candidate}/pairs.json',data);print(json.dumps(r),flush=True)
        return all(r['gates'].values())
    # Ensure the saved route was authored by the baseline even if the first
    # requested candidate order changes in a future run.
    assert (OUT/'tour.json').exists(),'Run profile or quick first to save the CD3 route'
    for tier in [1,3]:
        for index in range(a.pairs):
            if not pair(tier,index,0):failures.append((tier,index))
    if a.reruns:
        for tier,index in failures:
            for attempt in [1,2]:pair(tier,index,attempt)
    for index in range(3):
        order=['live',a.candidate]
        if index%2:order.reverse()
        for label in order:
            prefix=OUT/f'perf-{a.candidate}'/f'd11-p{index}-{label}'
            isolated(prefix,label)
            execute(['node','--import','./tests/net/register.mjs',str(ATTACH/'observer/tools/qa/traffic_jam_metrics.mjs'),
                '--minutes','15','--centers','-5,72;150,-455;260,450','--seed','1','--instr','--junctions','--out',str(prefix)+'.json'],prefix,
                {'ROOT':str(OUT/label),'HP_TIER':'3','GIT_DIR':str(ROOT/'.git')})

if __name__=='__main__':main()
