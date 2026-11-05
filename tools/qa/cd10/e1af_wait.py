"""Run E1a's wait observer against either BASE or the isolated RNG repair."""
from common import *
from traffic_cd9_run import jobs,launch
from concurrent.futures import ThreadPoolExecutor
import argparse,shutil

def inject(source,target):
    if target.exists():return
    shutil.copytree(source/'js',target/'js')
    p=target/'js/traffic.js';s=p.read_text();before=digest(p)
    if 'return observe(baseCreateTraffic(...args));' in s:
        s=s.replace('return observe(baseCreateTraffic(...args));','return observeWait(observe(baseCreateTraffic(...args)));')
    else:
        s=s.replace('export function createTraffic(','function waitCreateTraffic(')
        s+='\nexport function createTraffic(...args){return observeWait(waitCreateTraffic(...args));}\n'
    for mouth,need,arm in [('true','2*margin/a.walkV+1','arm'),('false','duration+1','c.a')]:
        anchor=f'if(!clear)return courtWait(a,c,{mouth});'
        if anchor not in s:
            anchor=f'if(!clear){{const released=impossibleWalk(a,c,{mouth},'
        assert s.count(anchor)==1
        s=s.replace(anchor,f'recordWaitDecision(a,c,{mouth},{need},phase,{arm},clear,trafficNow(),c.j.signal && junctionControl.ownersTowards(c,{arm}));\n        '+anchor)
    sidecar=target/'cd12a_walk_wait.mjs'
    sidecar.write_text((ROOT/'tools/qa/cd10/cd12a_walk_wait.mjs').read_text().replace("'../traffic_cd8_stream.mjs'",repr((ROOT/'tools/qa/traffic_cd8_stream.mjs').as_uri())))
    s+="\nimport {observeWait,recordWaitDecision} from '"+sidecar.as_uri()+"';\n";p.write_text(s)
    save(target/'diagnostic-manifest.json',{'source':str(source),'before':before,'after':digest(p),'sidecar':digest(sidecar)})

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('label');p.add_argument('--source',required=True);p.add_argument('--kind',choices=['headline','harness'],required=True);p.add_argument('--cells',required=True);p.add_argument('--center');p.add_argument('--workers',type=int,default=1);a=p.parse_args();assert 1<=a.workers<=4
    source=Path(a.source);queue=jobs(a.label,source,a.kind,a.cells.split(';'))
    for job in queue:
        original=Path(job['env'].get('ROOT',source));target=SOURCES/(a.label+'-'+a.kind+'-wait');inject(original,target)
        if 'ROOT' in job['env']:job['env']['ROOT']=str(target)
        else:job['command']=[str(target) if x==str(source) else x for x in job['command']]
        if a.center:
            assert a.kind=='headline'
            job['command'][job['command'].index('--centers')+1]=a.center
        job['env']['CD12A_WALK_DIAG']=str(OUT/a.label/'walk-waits'/(Path(job['prefix']).parent.name+'-'+Path(job['prefix']).name+'.json.gz'))
    save(OUT/a.label/(a.kind+'-queue.json'),queue)
    with ThreadPoolExecutor(max_workers=a.workers) as pool:results=list(pool.map(launch,queue))
    save(OUT/a.label/(a.kind+'-complete.json'),{'jobs':len(queue),'failures':[r for r in results if r and r['exit']!=0]})
