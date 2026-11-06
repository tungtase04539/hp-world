"""Run the frozen probe jobs with an observation-only, sealed symptom sidecar."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import shutil
import subprocess
from common import *


def instrument(code,sidecar):
    replacements = [
        ('let _seed = 0x5eed1234;', 'let _cd12rbCount=0;\nlet _seed = 0x5eed1234;'),
        ('const rnd = () => { _seed =', 'const rnd = () => { _cd12rbCount++; _seed ='),
        ('export function createTraffic(', 'function cd12rbCreateTraffic('),
        ('a.capacityReplan=true;const next=chooseNext(a,false,a.next.e*2+a.next.dir);a.capacityReplan=false;',
         'a.capacityReplan=true;const next=chooseNext(a,false,a.next.e*2+a.next.dir);a.capacityReplan=false;noteChoice(a,next,{count:_cd12rbCount,seed:_seed});'),
        ('junctionControl.release(a);a.next=next;a.rb=newRb;',
         'junctionControl.release(a);noteRelease(a,next,{count:_cd12rbCount,seed:_seed});a.next=next;a.rb=newRb;'),
    ]
    for old, new in replacements:
        assert code.count(old) == 1, old
        code = code.replace(old, new)
    return code + '\nimport {observeSymptom,noteChoice,noteRelease} from ' + json.dumps(sidecar.as_uri()) + ';\nexport function createTraffic(...args){return observeSymptom(cd12rbCreateTraffic(...args),()=>({count:_cd12rbCount,seed:_seed}));}\n'


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--source',required=True);p.add_argument('--harness',required=True);p.add_argument('--headline',required=True)
    p.add_argument('--sites',required=True);p.add_argument('--workers',type=int,default=1);p.add_argument('--out',required=True)
    p.add_argument('--label',default='cd12rb-symptom-01')
    a=p.parse_args();assert a.workers==1
    out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
    source=SOURCES/a.label;assert not source.exists(),'Immutable label already attempted'
    shutil.copytree(Path(a.source)/'js',source/'js')
    sidecar=source/'symptom-sidecar.mjs'
    sidecar.write_text((Path(__file__).parent/'symptom.mjs').read_text().replace("'../../traffic_cd8_stream.mjs'",json.dumps((ROOT/'tools/qa/traffic_cd8_stream.mjs').as_uri())))
    original=hashes(source);path=source/'js/traffic.js';path.write_text(instrument(path.read_text(),sidecar))
    sidecars={str(p):digest(p) for p in Path(__file__).parent.glob('symptom.*')}
    sidecars[str(sidecar)]=digest(sidecar)
    manifest={'label':source.name,'source':a.source,'originalFiles':original,'files':hashes(source),'sidecars':sidecars}
    save(source/'manifest.json',manifest);save(out/'source-manifest.json',manifest)
    label=str((out/'raw').relative_to(OUT));queue=[]
    for kind,cells in [('headline',a.headline),('harness',a.harness)]:queue+=jobs(label,source,kind,cells.split(';'))
    for j in queue:
        prefix=Path(j['prefix']);j['env']['CD12RB_SYMPTOM']=str(out/(prefix.parent.name+'-'+prefix.name+'.json.gz'))
        j['env']['CD12RB_SITES']=a.sites
    save(out/'queue.json',queue)
    with ThreadPoolExecutor(max_workers=1) as pool:results=list(pool.map(launch,queue))
    save(out/'complete.json',{'jobs':len(queue),'failures':[r for r in results if r and r['exit']!=0],'sidecars':sidecars})
    rows=[]
    for j in queue:
        path=Path(j['env']['CD12RB_SYMPTOM'])
        if path.exists():
            for row in read(path)['rows']:rows.append({'file':str(path),'center':row['center'],'frames':row['frames'],'seconds':row['seconds'],**row['summary']})
    save(out/'summary.json',rows)
    raise SystemExit(bool([r for r in results if r and r['exit']!=0]))


if __name__=='__main__':main()
