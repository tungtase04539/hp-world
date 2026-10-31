"""Portable CD7 replay driver. Frozen headline logic, exact CD6 seeded harness.

Each source is immutable and hashed. No browser, installation or network.
Parallel workers are bounded; frame/GC acceptance must run serially.
"""
from pathlib import Path
import argparse, gzip, hashlib, json, os, shutil, subprocess, time
from concurrent.futures import ThreadPoolExecutor
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(os.environ.get('CD7_OUT','/work/cd7-out'))
ATTACH=Path(os.environ.get('CD7_ATTACH','/work/attach/CD7'))
os.environ['TRAFFIC_EVIDENCE']=str(OUT)
from traffic_cd6_accept import execute, read

def write(path,data):
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    payload=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()
    temporary=path.with_name(path.name+'.tmp-'+str(os.getpid()))
    temporary.write_bytes(gzip.compress(payload) if path.suffix=='.gz' else payload)
    os.replace(temporary,path)

def manifest(root):
    return {str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((root/'js').rglob('*.js'))}

def snapshot(label,source=None):
    dest=OUT/label
    if (dest/'manifest.json').exists():return dest
    shutil.copytree((Path(source) if source else ROOT)/'js',dest/'js')
    write(dest/'manifest.json',{'source':str(source or ROOT),'files':manifest(dest),'created':time.time()})
    return dest

def instrument(label):
    source=OUT/label;dest=OUT/(label+'-observed')
    if (dest/'manifest.json').exists():return dest
    shutil.copytree(source/'js',dest/'js')
    p=dest/'js/traffic.js';s=p.read_text();assert s.count('export function createTraffic(')==1
    s=s.replace('export function createTraffic(','function baseCreateTraffic(')
    s+='\nimport {observe} from '+json.dumps((ROOT/'tools/qa/traffic_cd7_diagnostic.mjs').as_uri())+';\n'
    s+='import * as cd7Rules from '+json.dumps((dest/'js/traffic_rules.js').as_uri())+';\n'
    s+='export function createTraffic(...args){return observe(baseCreateTraffic(...args),cd7Rules);}\n';p.write_text(s)
    p=dest/'js/traffic_control.js';s=p.read_text()
    old="blocked=true;a.holdReason='conflict';a.conflictBlocker=owner;break;"
    if old in s:s=s.replace(old,"blocked=true;a.holdReason='conflict';a.__heldBranch=hit.reason||'conflict';a.conflictBlocker=owner;break;")
    else:
        # Existing live read-only labels, with the CD6 same-trajectory subtype.
        subprocess.run(['python3',str(ATTACH/'verify-tools/patch_live.py'),str(dest)],check=True)
        s=p.read_text();old="for(const owner of s.owners)if(!compatible(owner)){blocked=true;__r.push('conflict');break;}"
        assert s.count(old)==1
        s=s.replace(old,"a.__heldBranch=null;for(const owner of s.owners)if(!compatible(owner)){blocked=true;__r.push('conflict');const m=s.movements.get(owner);if(m?.e===a.e&&m.dir===a.dir&&m.next===a.next?.e&&m.nextDir===a.next?.dir)a.__heldBranch='collides';break;}")
    p.write_text(s);write(dest/'manifest.json',{'product':label,'files':manifest(dest),'diagnosticHash':hashlib.sha256((ROOT/'tools/qa/traffic_cd7_diagnostic.mjs').read_bytes()).hexdigest()})
    return dest

def matrix_jobs(label,plain=False):
    source=OUT/label if plain else instrument(label)
    jobs=[]
    for minutes in [15,30]:
        for tier in [1,3]:
            for seed in [1,2,3]:
                prefix=OUT/f'matrix-{label}{"-plain" if plain else ""}-{minutes}/t{tier}-s{seed}'
                jobs.append((['node','--max-old-space-size=512','--import','./tests/net/register.mjs',str(ATTACH/'observer/tools/qa/traffic_jam_metrics.mjs'),
                    '--minutes',str(minutes),'--centers','-5,72;150,-455;260,450','--seed',str(seed),'--instr','--junctions','--out',str(prefix)+'.json'],prefix,
                    {'ROOT':str(source),'HP_TIER':str(tier),'GIT_DIR':str(ROOT/'.git'),'CD7_DIAG':str(prefix)+'.diag.json.gz'}))
    return jobs

def harness_jobs(label,indices=None):
    plan=OUT/'plan.json.gz'
    if not plan.exists():write(plan,{'plan':read(OUT/'reference/cd5-t1/header.json')['plan']})
    count=len(read(plan)['plan']);jobs=[]
    for tier in [1,3]:
        for index in range(count) if indices is None else indices:
            prefix=OUT/f'harness-{label}/t{tier}-b{index}'
            jobs.append((['node','--import','./tools/qa/traffic_cd7_stream_register.mjs','--import','./tests/net/register.mjs',
                'tools/qa/traffic_cd6_seeded_observer.mjs',str(OUT/label),str(prefix)+'.json.gz',str(plan)],prefix,
                {'HP_TIER':str(tier),'CD6_FRAMES':'36000','CD6_ONLY_INDEX':str(index),
                 'CD7_SERIALIZER_META':str(prefix)+'.serialization.json'}))
    return jobs

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('mode',choices=['snapshot','matrix','harness','all']);p.add_argument('label');p.add_argument('--source');p.add_argument('--workers',type=int,default=8);p.add_argument('--indices');p.add_argument('--plain',action='store_true');a=p.parse_args()
    assert 1<=a.workers<=8
    OUT.mkdir(parents=True,exist_ok=True)
    if a.mode=='snapshot':print(snapshot(a.label,a.source));return
    jobs=[]
    if a.mode in ['matrix','all']:jobs+=matrix_jobs(a.label,a.plain)
    if a.mode in ['harness','all']:jobs+=harness_jobs(a.label,list(map(int,a.indices.split(','))) if a.indices else None)
    with ThreadPoolExecutor(max_workers=a.workers) as pool:list(pool.map(lambda j:execute(*j),jobs))

if __name__=='__main__':main()
