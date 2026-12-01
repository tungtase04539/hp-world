"""CD8 immutable sources and resumable RAM/QUIET-aware process queue.

No CD7 relay code. Harness sampling comes only from restored CD6. Headline
sampling comes from the immutable CD3 closure; its output-only loader is hashed.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
import argparse, ctypes, gzip, hashlib, json, os, shutil, subprocess, threading, time

ROOT = Path(__file__).resolve().parents[2]
OUT = Path('C:/Users/Admin/hp-world-work/traffic-cd-out/cd8')
EVIDENCE = OUT.parent
QUIET = EVIDENCE.parent/'QUIET'
FROZEN = EVIDENCE/'cd3/observer'
MAIN = FROZEN/'tools/qa/traffic_jam_metrics.mjs'
PLAN = EVIDENCE/'cd5/deadend-plan.json.gz'
LAUNCH_LOCK = threading.Lock()

def digest(path):
    h = hashlib.sha256()
    with Path(path).open('rb') as f:
        for b in iter(lambda:f.read(1048576),b''): h.update(b)
    return h.hexdigest()

def dump(path, data):
    path=Path(path); path.parent.mkdir(parents=True,exist_ok=True)
    temp=Path(str(path)+'.part'); temp.write_text(json.dumps(data,ensure_ascii=False,indent=1),encoding='utf-8'); temp.replace(path)

def manifest(target, **extra):
    dump(target/'manifest.json',dict(extra,files={p.relative_to(target).as_posix():digest(p) for p in sorted((target/'js').rglob('*.js'))}))

def snapshot(label, revision=None):
    target=OUT/label
    if (target/'manifest.json').exists(): return target
    if revision:
        listing=subprocess.check_output(['git','ls-tree','-rz',revision,'js'],cwd=ROOT)
        entries=[(r.split(b'\t',1)[1].decode(),r.split(b'\t',1)[0].split()[2].decode()) for r in listing.split(b'\0') if r]
        proc=subprocess.Popen(['git','cat-file','--batch'],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
        for name,oid in entries:
            proc.stdin.write((oid+'\n').encode());proc.stdin.flush()
            actual,kind,size=proc.stdout.readline().split(); data=proc.stdout.read(int(size)); assert proc.stdout.read(1)==b'\n'
            assert actual.decode()==oid and kind==b'blob'
            path=target/name; path.parent.mkdir(parents=True,exist_ok=True); path.write_bytes(data)
        proc.stdin.close(); assert proc.wait()==0
    else: shutil.copytree(ROOT/'js',target/'js')
    manifest(target,revision=revision or subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip())
    return target

def instrument(source):
    target=OUT/(source+'-observed')
    if (target/'manifest.json').exists(): return target
    shutil.copytree(OUT/source/'js',target/'js')
    diag=(EVIDENCE/'cd5/diagnostic.mjs').read_text(encoding='utf-8')
    begin=diag.index('  if(frame%600===0');end=diag.index('  const present=',begin);diag=diag[:begin]+diag[end:]
    old="process.on('exit',()=>{if(process.env.CD5_DIAG)fs.writeFileSync(process.env.CD5_DIAG,zlib.gzipSync(JSON.stringify(all)));});"
    assert diag.count(old)==1
    diag=diag.replace(old,"import {writeGzip} from '"+(ROOT/'tools/qa/traffic_cd8_stream.mjs').as_uri()+"';\nprocess.once('beforeExit',async()=>{if(process.env.CD5_DIAG)await writeGzip(process.env.CD5_DIAG,all);});")
    (target/'diagnostic.mjs').write_text(diag,encoding='utf-8')
    path=target/'js/traffic.js';code=path.read_text(encoding='utf-8')
    code=code.replace('export function createTraffic(', 'function baseCreateTraffic(')
    code=code.replace('if(!wasKilled && a.kill)recovered++;','if(!wasKilled && a.kill){a.__cd5Recovered=true;recovered++;}')
    code+="\nimport {observe} from '"+(target/'diagnostic.mjs').as_uri()+"';\nexport function createTraffic(...args){return observe(baseCreateTraffic(...args));}\n"
    path.write_text(code,encoding='utf-8')
    path=target/'js/traffic_control.js';code=path.read_text(encoding='utf-8')
    old="blocked=true;a.holdReason='conflict';a.conflictBlocker=owner;break;"
    code=code.replace(old,"blocked=true;a.holdReason='conflict';a.__heldBranch=hit.reason||'conflict';a.conflictBlocker=owner;break;")
    path.write_text(code,encoding='utf-8');manifest(target,product=source,diagnostic=digest(target/'diagnostic.mjs'))
    subprocess.run(['git','init','-q',str(target)],check=True)
    subprocess.run(['git','-C',str(target),'add','manifest.json'],check=True)
    subprocess.run(['git','-C',str(target),'-c','user.name=Traffic evidence','-c','user.email=traffic-evidence@localhost','commit','-q','-m','Record immutable CD8 source manifest'],check=True)
    return target

def prepare():
    OUT.mkdir(parents=True,exist_ok=True)
    if not (OUT/'START.json').exists():
        dump(OUT/'START.json',{'utc':'2026-10-31T01:09:35+00:00','epoch':1793408975,'budgetMinutes':300,'checkpointMinutes':150,'candidateMinutes':210})
    hashes={p.relative_to(FROZEN).as_posix():digest(p) for p in sorted(FROZEN.rglob('*')) if p.is_file()}
    path=OUT/'frozen-observer.json'
    if path.exists(): assert json.loads(path.read_text(encoding='utf-8'))==hashes
    else:dump(path,hashes)
    code=(ROOT/'tools/qa/traffic_cd6_seeded_observer.mjs').read_text(encoding='utf-8')
    old='const save=()=>fs.writeFileSync(out,zlib.gzipSync(JSON.stringify(result)));'
    assert code.count(old)==1
    code=code.replace(old,"import {writeGzip} from '"+(ROOT/'tools/qa/traffic_cd8_stream.mjs').as_uri()+"';\nconst save=()=>writeGzip(out,result);")
    code=code.replace('result.cells.push(row);save();','result.cells.push(row);await save();')
    assert code.endswith('save();\n');code=code[:-len('save();\n')]+'await save();\n'
    (OUT/'harness.mjs').write_text(code,encoding='utf-8')
    for label,revision in [('src-base','0af73d66'),('src-cd5','059b1d70'),('src-live','17b43484'),('src-cd3','b8ba9f3d')]:snapshot(label,revision)
    instrument('src-base')

class MemoryStatus(ctypes.Structure):
    _fields_=[('length',ctypes.c_ulong),('load',ctypes.c_ulong)]+[(name,ctypes.c_ulonglong) for name in ['total','available','totalPage','availablePage','totalVirtual','availableVirtual','extended']]
def free_ram():
    status=MemoryStatus();status.length=ctypes.sizeof(status)
    if not ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status)):raise OSError('GlobalMemoryStatusEx')
    return status.available

def cpu_ticks():
    idle,kernel,user=ctypes.c_ulonglong(),ctypes.c_ulonglong(),ctypes.c_ulonglong()
    if not ctypes.windll.kernel32.GetSystemTimes(ctypes.byref(idle),ctypes.byref(kernel),ctypes.byref(user)):raise OSError('GetSystemTimes')
    return idle.value,kernel.value+user.value

def jobs_for(source, kind='full'):
    jobs=[];observed=instrument(source)
    if kind in ['full','matrix']:
        for minutes in [15,30]:
            for tier in [1,3]:
                for seed in [1,2,3]:
                    prefix=OUT/source/f'matrix-{minutes}/t{tier}-s{seed}'
                    jobs.append({'id':prefix.relative_to(OUT).as_posix(),'prefix':str(prefix),'kind':'headline','command':[
                        'node','--max-old-space-size=512','--import','./tests/net/register.mjs','--import','./tools/qa/traffic_cd8_register.mjs',str(MAIN),
                        '--minutes',str(minutes),'--centers','-5,72;150,-455;260,450','--seed',str(seed),'--instr','--junctions','--out',str(prefix)+'.json'],
                        'env':{'ROOT':str(observed),'HP_TIER':str(tier),'CD8_FROZEN_MAIN':str(MAIN),'CD5_DIAG':str(prefix)+'.diag.json.gz'}})
    if kind in ['full','harness']:
        for tier in [1,3]:
            for index in range(27):
                prefix=OUT/source/f'harness/t{tier}-b{index}'
                jobs.append({'id':prefix.relative_to(OUT).as_posix(),'prefix':str(prefix),'kind':'harness','command':[
                    'node','--max-old-space-size=512','--import','./tests/net/register.mjs',str(OUT/'harness.mjs'),str(OUT/source),str(prefix)+'.json.gz',str(PLAN)],
                    'env':{'HP_TIER':str(tier),'CD6_FRAMES':'36000','CD6_ONLY_INDEX':str(index)}})
    return jobs

def launch(job):
    prefix=Path(job['prefix']);meta=Path(str(prefix)+'.run.json')
    if meta.exists() and json.loads(meta.read_text(encoding='utf-8')).get('exit')==0:return {'id':job['id'],'cached':True}
    prefix.parent.mkdir(parents=True,exist_ok=True)
    waited=0
    while True:
        with LAUNCH_LOCK:
            if job.get('notAfter') and time.time()>=job['notAfter']:
                return {'id':job['id'],'notStarted':True,'exit':None,'cancelledAt':time.time(),'reason':'Explicit CD8 checkpoint start deadline'}
            free=free_ram();quiet=QUIET.exists()
            if not quiet and free>=3*1024**3:
                log=Path(str(prefix)+'.log').open('wb');start=time.time()
                proc=subprocess.Popen(job['command'],cwd=ROOT,env={**os.environ,**job.get('env',{})},stdout=log,stderr=subprocess.STDOUT)
                dump(meta,dict(job,started=start,pid=proc.pid,freeRamBefore=free,quietBefore=False,exit=None))
                break
        if waited%60==0:print('WAIT',job['id'],'QUIET' if quiet else 'RAM',round(free/1024**3,2),flush=True)
        time.sleep(5);waited+=5
    samples=[];stop=threading.Event()
    def monitor():
        previous=cpu_ticks()
        while not stop.wait(.5):
            current=cpu_ticks();delta=current[1]-previous[1]
            samples.append({'elapsed':time.time()-start,'load':1-(current[0]-previous[0])/delta if delta else 0})
            previous=current
    observer=threading.Thread(target=monitor)
    if job.get('timed'):observer.start()
    code=proc.wait();stop.set()
    if job.get('timed'):observer.join()
    log.close()
    record=dict(job,started=start,ended=time.time(),pid=proc.pid,wall=time.time()-start,freeRamBefore=free,quietBefore=False,exit=code)
    if samples:record['hostCpu']=samples
    dump(meta,record);print('DONE',job['id'],code,round(record['wall'],1),flush=True)
    return record

def run_queue(plan,workers=6):
    jobs=json.loads(Path(plan).read_text(encoding='utf-8'));assert 0<workers<=6
    with ThreadPoolExecutor(max_workers=workers) as pool:
        results=[f.result() for f in as_completed([pool.submit(launch,j) for j in jobs])]
    dump(Path(str(plan)+'.complete.json'),{'jobs':len(results),'failed':[r for r in results if not r.get('cached') and r.get('exit')!=0]})

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);s=p.add_subparsers(dest='mode',required=True)
    s.add_parser('prepare')
    j=s.add_parser('plan');j.add_argument('source');j.add_argument('--kind',default='full',choices=['full','harness','matrix'])
    q=s.add_parser('queue');q.add_argument('plan');q.add_argument('--workers',type=int,default=6)
    a=p.parse_args()
    if a.mode=='prepare':prepare()
    elif a.mode=='plan':
        plan=OUT/(a.source+'-'+a.kind+'-queue.json');dump(plan,jobs_for(a.source,a.kind));print(plan)
    else:run_queue(a.plan,a.workers)
