"""Run the unchanged CD9 observers with an independent walker-wait sidecar."""
from common import *
from traffic_cd9_run import jobs,launch
from concurrent.futures import ThreadPoolExecutor
import argparse,shutil,json

def inject(source,target):
    if target.exists():return
    shutil.copytree(source/'js',target/'js')
    path=target/'js/traffic.js';code=path.read_text();before=digest(path)
    if 'return observe(baseCreateTraffic(...args));' in code:
        code=code.replace('return observe(baseCreateTraffic(...args));','return observeWait(observe(baseCreateTraffic(...args)));')
    else:
        assert code.count('export function createTraffic(')==1
        code=code.replace('export function createTraffic(','function waitCreateTraffic(')
        code+='\nexport function createTraffic(...args){return observeWait(waitCreateTraffic(...args));}\n'
    for mouth,need,arm in [('true','2*margin/a.walkV+1','arm'),('false','duration+1','c.a')]:
        anchor=f'if(!clear)return courtWait(a,c,{mouth});'
        if anchor not in code:
            anchor=f'if(!clear){{const corner=walkCorner(a,c,{need},phase,{mouth});'
        assert code.count(anchor)==1
        code=code.replace(anchor,f'recordWaitDecision(a,c,{mouth},{need},phase,{arm},clear,trafficNow(),c.j.signal && junctionControl.ownersTowards(c,{arm}));\n        '+anchor)
    anchor='if(replanDue&&a.s<e.L-(a.rb||6)-1) {';assert code.count(anchor)==1
    code=code.replace(anchor,anchor+'\n      recordWalkReplan(a,trafficNow());')
    sidecar=target/'cd12a_walk_wait.mjs'
    sidecar.write_text((ROOT/'tools/qa/cd10/cd12a_walk_wait.mjs').read_text().replace("'../traffic_cd8_stream.mjs'",repr((ROOT/'tools/qa/traffic_cd8_stream.mjs').as_uri())))
    code+="\nimport {observeWait,recordWaitDecision,recordWalkReplan} from '"+sidecar.as_uri()+"';\n"
    path.write_text(code)
    save(target/'diagnostic-manifest.json',{'source':str(source),'beforeTraffic':before,'afterTraffic':digest(path),'sidecar':digest(sidecar)})

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('label');p.add_argument('--source',required=True);p.add_argument('--kind',choices=['headline','harness'],required=True);p.add_argument('--cells',required=True);p.add_argument('--center');p.add_argument('--workers',type=int,default=3);a=p.parse_args();assert 1<=a.workers<=4
    source=Path(a.source);queue=jobs(a.label,source,a.kind,a.cells.split(';'))
    for job in queue:
        original=Path(job['env'].get('ROOT',source));target=SOURCES/(a.label+'-'+a.kind+'-sidecar');inject(original,target)
        if 'ROOT' in job['env']:job['env']['ROOT']=str(target)
        else:job['command']=[str(target) if x==str(source) else x for x in job['command']]
        if a.center:
            assert a.kind=='headline';job['command'][job['command'].index('--centers')+1]=a.center
        job['env']['CD12A_WALK_DIAG']=str(OUT/a.label/'walk-waits'/(Path(job['prefix']).parent.name+'-'+Path(job['prefix']).name+'.json.gz'))
    save(OUT/a.label/(a.kind+'-queue.json'),queue)
    with ThreadPoolExecutor(max_workers=a.workers) as pool:r=list(pool.map(launch,queue))
    save(OUT/a.label/(a.kind+'-complete.json'),{'jobs':len(queue),'failures':[x for x in r if x and x['exit']!=0]})
if __name__=='__main__':main()
