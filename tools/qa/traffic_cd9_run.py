"""Linux CD9 runner: immutable sources, original plan, frozen observer, streamed gzip.

At most five 512 MiB simulations. No third-party Python modules. Logs and raw
outputs are durable under /work/evidence. Run a full batch before any ablation.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import argparse, gzip, hashlib, json, os, shutil, subprocess, time, fcntl
from contextlib import contextmanager

ROOT=Path(__file__).resolve().parents[2]
ATTACH=Path(os.environ.get('CD9_ATTACH','/work/attach/CD9'))
OUT=Path(os.environ.get('CD9_EVIDENCE','/work/evidence'))
SOURCES=Path(os.environ.get('CD9_SOURCES','/work/cd9-sources'))
FROZEN=ATTACH/'observer'
MAIN=FROZEN/'tools/qa/traffic_jam_metrics.mjs'

def digest(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()

def save(p,d):
    p=Path(p);p.parent.mkdir(parents=True,exist_ok=True)
    if p.suffix=='.gz':
        with gzip.open(p,'wt',encoding='utf-8') as f:json.dump(d,f,ensure_ascii=False)
    else:p.write_text(json.dumps(d,ensure_ascii=False,indent=1),encoding='utf-8')

def prepare():
    OUT.mkdir(exist_ok=True);SOURCES.mkdir(exist_ok=True)
    hashes={str(p.relative_to(FROZEN)):digest(p) for p in FROZEN.rglob('*') if p.is_file()}
    h=OUT/'observer-hashes.json'
    if h.exists():assert json.loads(h.read_text())==hashes
    else:save(h,hashes)
    with gzip.open(ATTACH/'cd8/src-own/harness/t1-b0.json.gz','rt') as f:raw=json.load(f)
    plan=OUT/'plan.json.gz';save(plan,{'plan':raw['plan'],'sourcePlanHash':raw['planHash']})
    code=(ROOT/'tools/qa/traffic_cd6_seeded_observer.mjs').read_text()
    old='const save=()=>fs.writeFileSync(out,zlib.gzipSync(JSON.stringify(result)));'
    assert code.count(old)==1
    code=code.replace(old,"import {writeGzip} from '"+(ROOT/'tools/qa/traffic_cd8_stream.mjs').as_uri()+"';\nconst save=()=>writeGzip(out,result);")
    code=code.replace('result.cells.push(row);save();','result.cells.push(row);await save();')
    assert code.endswith('save();\n');code=code[:-len('save();\n')]+'await save();\n'
    (SOURCES/'harness.mjs').write_text(code)
    return plan

def snapshot(label,revision=None):
    target=SOURCES/label
    if (target/'manifest.json').exists():return target
    target.mkdir(parents=True,exist_ok=True)
    if revision:
        entries=subprocess.check_output(['git','ls-tree','-rz',revision,'js'],cwd=ROOT)
        for entry in entries.split(b'\0'):
            if not entry:continue
            meta,name=entry.split(b'\t');path=target/name.decode();path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(subprocess.check_output(['git','cat-file','blob',meta.split()[2]],cwd=ROOT))
    else:shutil.copytree(ROOT/'js',target/'js')
    d={'label':label,'revision':revision or subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
       'files':{str(p.relative_to(target)):digest(p) for p in (target/'js').rglob('*.js')}}
    save(target/'manifest.json',d);save(OUT/label/'source-manifest.json',d)
    return target

def observed(source):
    target=SOURCES/(source.name+'-observed')
    if (target/'manifest.json').exists():return target
    shutil.copytree(source/'js',target/'js')
    p=target/'js/traffic.js';s=p.read_text().replace('export function createTraffic(', 'function baseCreateTraffic(')
    s+="\nimport {observe} from '"+(ROOT/'tools/qa/traffic_cd9_diagnostic.mjs').as_uri()+"';\nexport function createTraffic(...args){return observe(baseCreateTraffic(...args));}\n"
    p.write_text(s);save(target/'manifest.json',{'source':str(source),'diagnostic':digest(ROOT/'tools/qa/traffic_cd9_diagnostic.mjs')})
    return target

def verify_snapshot(source):
    if source.parent!=SOURCES:return
    manifest=json.loads((source/'manifest.json').read_text())
    actual={str(p.relative_to(source)):digest(p) for p in (source/'js').rglob('*.js')}
    assert actual==manifest['files'], f'Unsealed or changed runtime source: {source}'

def jobs(label,source,kind='full',cells=None,seed=None):
    verify_snapshot(source)
    plan=prepare();out=OUT/label;result=[]
    if kind in ['full','headline']:
        obs=observed(source)
        for minutes in [15,30]:
            for tier in [1,3]:
                for s in [1,2,3]:
                    key=f'{minutes},{tier},{s}'
                    if cells and key not in cells:continue
                    prefix=out/f'matrix-{minutes}/t{tier}-s{s}'
                    result.append(dict(prefix=str(prefix),command=['node','--max-old-space-size=512','--import','./tests/net/register.mjs','--import','./tools/qa/traffic_cd8_register.mjs',str(MAIN),'--minutes',str(minutes),'--centers','-5,72;150,-455;260,450','--seed',str(s),'--instr','--junctions','--out',str(prefix)+'.json'],env={'ROOT':str(obs),'HP_TIER':str(tier),'CD8_FROZEN_MAIN':str(MAIN),'CD9_DIAG':str(prefix)+'.diag.json.gz','GIT_DIR':str(ROOT/'.git')}))
    if kind in ['full','harness']:
        for tier in [1,3]:
            for index in range(27):
                key=f'{tier},{index}'
                if cells and key not in cells:continue
                prefix=out/f'harness/t{tier}-b{index}'
                cmd=['node','--max-old-space-size=512','--import','./tests/net/register.mjs']
                env={'HP_TIER':str(tier),'CD6_FRAMES':'36000','CD6_ONLY_INDEX':str(index)}
                if seed is not None:cmd+=['--import','./tools/qa/traffic_cd8_seed_register.mjs'];env['CD8_HARNESS_SEED']=str(seed)
                cmd+=[str(SOURCES/'harness.mjs'),str(source),str(prefix)+'.json.gz',str(plan)]
                result.append(dict(prefix=str(prefix),command=cmd,env=env))
    return result

@contextmanager
def simulation_slot():
    directory=Path('/work/cd9-sim-slots');directory.mkdir(exist_ok=True)
    while True:
        for slot in range(5):
            f=(directory/str(slot)).open('a+')
            try:fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB)
            except BlockingIOError:f.close();continue
            try:yield slot
            finally:fcntl.flock(f,fcntl.LOCK_UN);f.close()
            return
        time.sleep(2)

def launch(job):
    with simulation_slot() as slot:return _launch(dict(job,slot=slot))

def _launch(job):
    prefix=Path(job['prefix']);meta=Path(str(prefix)+'.run.json')
    if meta.exists() and json.loads(meta.read_text()).get('exit')==0:return
    prefix.parent.mkdir(parents=True,exist_ok=True)
    started=time.time();save(meta,dict(job,started=started,exit=None))
    with open(str(prefix)+'.log','w') as log:
        p=subprocess.run(job['command'],cwd=ROOT,env={**os.environ,'NODE_OPTIONS':'--max-old-space-size=512',**job['env']},stdout=log,stderr=subprocess.STDOUT)
    d=dict(job,started=started,ended=time.time(),seconds=time.time()-started,exit=p.returncode)
    save(meta,d);print(prefix.relative_to(OUT),p.returncode,round(d['seconds'],1),flush=True)
    return d

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('label');p.add_argument('--source');p.add_argument('--revision');p.add_argument('--kind',default='full',choices=['full','headline','harness']);p.add_argument('--cells');p.add_argument('--seed',type=int);p.add_argument('--workers',type=int,default=5)
    a=p.parse_args();assert 1<=a.workers<=5
    source=Path(a.source) if a.source else snapshot(a.label,a.revision)
    queue=jobs(a.label,source,a.kind,a.cells.split(';') if a.cells else None,a.seed);save(OUT/a.label/f'{a.kind}-queue.json',queue)
    with ThreadPoolExecutor(max_workers=a.workers) as pool:r=list(pool.map(launch,queue))
    save(OUT/a.label/f'{a.kind}-complete.json',{'jobs':len(queue),'failures':[x for x in r if x and x['exit']!=0]})
