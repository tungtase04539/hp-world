"""Resumable CD6 acceptance. Sources are immutable; timed versions are adjacent.

No quiet-host wait. Keep every failed pair and both prescribed reruns.
"""
from pathlib import Path
import argparse, ctypes, gzip, hashlib, json, os, shutil, subprocess, threading, time
from concurrent.futures import ThreadPoolExecutor
from traffic_cd6_work import ROOT, OUT, snapshot

def read(path):
    path = Path(path)
    if not path.exists(): path = Path(str(path)+'.gz')
    return json.loads(gzip.decompress(path.read_bytes()) if path.suffix == '.gz' else path.read_bytes())

def ticks():
    if os.name != 'nt':
        values = list(map(int, Path('/proc/stat').read_text().splitlines()[0].split()[1:]))
        return values[3] + values[4], sum(values[:8])
    idle, kernel, user = ctypes.c_ulonglong(), ctypes.c_ulonglong(), ctypes.c_ulonglong()
    ctypes.windll.kernel32.GetSystemTimes(ctypes.byref(idle), ctypes.byref(kernel), ctypes.byref(user))
    return idle.value, kernel.value+user.value

def execute(cmd, prefix, env=None):
    prefix = Path(prefix)
    metadata = Path(str(prefix)+'.run.json')
    if metadata.exists():
        previous = read(metadata)
        if previous['exit']: raise RuntimeError('previous failed command: '+str(metadata))
        return
    prefix.parent.mkdir(parents=True, exist_ok=True)
    samples, stop, start = [], threading.Event(), time.time()
    def observe():
        previous = ticks()
        while not stop.wait(.5):
            current = ticks(); delta = current[1]-previous[1]
            samples.append({'elapsed':time.time()-start,'load':1-(current[0]-previous[0])/delta if delta else 0})
            previous = current
    monitor = threading.Thread(target=observe); monitor.start()
    try:
        with Path(str(prefix)+'.log').open('wb') as log:
            code = subprocess.call(cmd, cwd=ROOT, env={**os.environ, **(env or {})}, stdout=log, stderr=subprocess.STDOUT)
    finally:
        stop.set(); monitor.join()
    metadata.write_text(json.dumps({'command':cmd,'env':env,'started':start,'ended':time.time(),
        'exit':code,'hostCpu':samples},indent=1),encoding='utf-8')
    output = Path(str(prefix)+'.json')
    if output.exists():
        Path(str(output)+'.gz').write_bytes(gzip.compress(output.read_bytes()));output.unlink()
    print(prefix.name, code, round(time.time()-start,1),flush=True)
    if code: raise RuntimeError(str(prefix))

def instrument(source):
    dest = OUT/(source+'-observed')
    if (dest/'manifest.json').exists(): return dest
    shutil.copytree(OUT/source/'js',dest/'js')
    diagnostic = (OUT.parent/'cd5/diagnostic.mjs').read_text(encoding='utf-8')
    # Discard the CD5 one-site debug dump; retain its read-only metric observer.
    begin = diagnostic.index('  if(frame%600===0')
    end = diagnostic.index('  const present=', begin)
    diagnostic = diagnostic[:begin]+diagnostic[end:]
    (dest/'diagnostic.mjs').write_text(diagnostic,encoding='utf-8')
    path = dest/'js/traffic.js'; code = path.read_text(encoding='utf-8')
    code = code.replace('export function createTraffic(', 'function baseCreateTraffic(')
    code = code.replace('if(!wasKilled && a.kill)recovered++;','if(!wasKilled && a.kill){a.__cd5Recovered=true;recovered++;}')
    code += '\nimport {observe} from "'+(dest/'diagnostic.mjs').as_uri()+'";\nexport function createTraffic(...args){return observe(baseCreateTraffic(...args));}\n'
    path.write_text(code,encoding='utf-8')
    path = dest/'js/traffic_control.js'; code = path.read_text(encoding='utf-8')
    code = code.replace("blocked=true;a.holdReason='conflict';a.conflictBlocker=owner;break;", "blocked=true;a.holdReason='conflict';a.__heldBranch=hit.reason||'conflict';a.conflictBlocker=owner;break;")
    path.write_text(code,encoding='utf-8')
    manifest = {'product':source,'files':{str(p.relative_to(dest)).replace('\\','/'):hashlib.sha256(p.read_bytes()).hexdigest() for p in (dest/'js').rglob('*.js')},
        'observerHash':hashlib.sha256(diagnostic.encode()).hexdigest()}
    (dest/'manifest.json').write_text(json.dumps(manifest,indent=1),encoding='utf-8')
    subprocess.run(['git','init','-q',str(dest)],check=True)
    subprocess.run(['git','-C',str(dest),'add','manifest.json'],check=True)
    subprocess.run(['git','-C',str(dest),'-c','user.name=Traffic evidence','-c','user.email=traffic-evidence@localhost','commit','-q','-m','Record source closure hashes'],check=True)
    return dest

def matrix(source,workers=1):
    root = instrument(source)
    observer = OUT.parent/'cd3/observer/tools/qa/traffic_jam_metrics.mjs'
    jobs=[(minutes,tier,seed) for minutes in [15,30] for tier in [1,3] for seed in [1,2,3]]
    def run(job):
        minutes,tier,seed=job;prefix = OUT/f'matrix-{source}-{minutes}/t{tier}-s{seed}'
        execute(['node','--import','./tests/net/register.mjs',str(observer),'--minutes',str(minutes),
            '--centers','-5,72;150,-455;260,450','--seed',str(seed),'--instr','--junctions','--out',str(prefix)+'.json'],
            prefix,{'ROOT':str(root),'HP_TIER':str(tier),'CD5_DIAG':str(prefix)+'.diag.json.gz'})
    # Each command reseeds independently and writes a distinct raw cell file.
    # This does not change or parallelize the adjacent timed perf pairs.
    with ThreadPoolExecutor(max_workers=workers) as pool:list(pool.map(run,jobs))

def ablate():
    cd4=snapshot('src-cd4-exact','5017ffc8')
    for label in ['cd5-reference','sinks','routing','admission']:
        source='src-ablation-'+label;dest=OUT/source
        if not (dest/'manifest.json').exists():
            shutil.copytree(OUT/'src-cd5-exact/js',dest/'js')
            path=dest/'js/traffic.js';code=path.read_text(encoding='utf-8')
            if label=='sinks':
                start=code.index('  const terminal=')
                end=code.index('  // Cao độ tác tử',start)
                code=code[:start]+'  const terminal=edges.map(()=>[false,false]);\n'+code[end:]
                path.write_text(code,encoding='utf-8')
            path=dest/'js/traffic_control.js';code=path.read_text(encoding='utf-8')
            if label=='routing':
                original=(cd4/'js/traffic_control.js').read_text(encoding='utf-8')
                start=code.index('  function routeFor(');end=code.index('  function commitRoute(',start)
                old_start=original.index('  function routeFor(');old_end=original.index('  function commitRoute(',old_start)
                code=code[:start]+original[old_start:old_end]+code[end:]
            if label=='admission':
                start=code.index('    if(!blocked&&distance<2&&!s.owners.has(a))for(const b of s.approaching)')
                end=code.index('    if(distance<2 && !blocked',start)
                code=code[:start]+code[end:]
            path.write_text(code,encoding='utf-8')
            (dest/'manifest.json').write_text(json.dumps({'exploratoryAblation':label,'base':'059b1d70','files':{
                str(p.relative_to(dest)).replace('\\','/'):hashlib.sha256(p.read_bytes()).hexdigest() for p in (dest/'js').rglob('*.js')}},indent=1))
        root=instrument(source);prefix=OUT/'d4-ablation'/label
        execute(['node','--import','./tests/net/register.mjs',str(OUT.parent/'cd3/observer/tools/qa/traffic_jam_metrics.mjs'),
            '--minutes','15','--centers','-5,72','--seed','1','--instr','--junctions','--out',str(prefix)+'.json'],
            prefix,{'ROOT':str(root),'HP_TIER':'3','CD5_DIAG':str(prefix)+'.diag.json.gz'})

def pair_values(d):
    return {'heap':d['memoryBuilt']['heapUsed']/1048576,'growth':max(r['heapMB'] for r in d['rows'])-d['heapBuiltMB'],
        'gc':d['majorGcMaxMs'],'build':d['buildMs'],'max':d['maxFrame'],'p99':d['frameP99']}

def pair_pass(a,b):
    a,b = pair_values(a),pair_values(b)
    return {'heap':b['heap']<=a['heap']+15,'growth':b['growth']<=25,'gc':b['gc']<=a['gc']+10,
        'build':b['build']<=a['build']+100,'max':b['max']<=1.5*a['max'],'p99':b['p99']<=a['p99']+.5}

def perf(source):
    dest = OUT/('perf-'+source);dest.mkdir(exist_ok=True)
    tour = OUT.parent/'cd5/perf-final3/tour.json'
    tool = OUT.parent/'cd5/memtour_fixed.mjs'
    def pair(tier,index,attempt):
        versions=[('CD3',OUT/'src-cd3-exact'),('CD6',OUT/source)]
        if (index+attempt)%2: versions.reverse()
        data={}
        for label,root in versions:
            prefix=dest/f'tour-t{tier}-p{index}-r{attempt}-{label}'
            execute(['node','--expose-gc','--trace-gc','--import','./tests/net/register.mjs',str(tool),str(root/'js'),'60','12',str(prefix)+'.json'],
                prefix,{'HP_TIER':str(tier),'TRAFFIC_FIXED_TOUR':str(tour)})
            data[label]=read(str(prefix)+'.json')
        assert data['CD3']['tourHash']==data['CD6']['tourHash']
        assert [r['player'] for r in data['CD3']['rows']]==[r['player'] for r in data['CD6']['rows']]
        return pair_pass(data['CD3'],data['CD6'])
    failures=[]
    for tier in [1,3]:
        for index in range(4):
            if not all(pair(tier,index,0).values()): failures.append((tier,index))
    for tier,index in failures:
        for attempt in [1,2]: pair(tier,index,attempt)
    for index in range(3):
        versions=[('live',OUT/'src-live-exact'),('CD6',OUT/source)]
        if index%2: versions.reverse()
        for label,root in versions:
            prefix=dest/f'cpu-t3-p{index}-{label}'
            execute(['node','--import','./tests/net/register.mjs','tools/qa/traffic_cpu_ab.mjs','--minutes','4','--out',str(prefix)+'.json'],
                prefix,{'ROOT':str(root),'HP_TIER':'3'})

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode',choices=['matrix','perf','ablate']);parser.add_argument('source',nargs='?')
    parser.add_argument('--workers',type=int,default=1)
    args=parser.parse_args()
    if args.mode=='ablate':ablate()
    elif args.mode=='matrix':matrix(args.source,args.workers)
    else:perf(args.source)
