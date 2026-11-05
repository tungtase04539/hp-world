"""Source-bound RNG diagnostic using the unchanged 66-job CD9 plan/observer."""
from common import *
from traffic_cd9_run import snapshot,jobs,launch
from concurrent.futures import ThreadPoolExecutor
import argparse,re,shutil,gzip,json

# Rejected corner logic is used ONLY as a diagnostic counterfactual here. A
# product repair must also isolate RNG; --corner never edits repository js/.
CORNER='''  function impossibleWalk(a,c,mouth,need,phase) {
    const p=phase.plan,w=p?.walk?.[0],C=p?.C||60;
    if(!c.j.signal||c.j.members?.length!==1||p?.phases?.length!==1||!w)return null;
    const W=((w[1]-w[0])%C+C)%C;
    if(need<=W)return null;
    if(mouth) {
      const e=edges[a.e],n=nodes[a.dir?e.a:e.b];
      if(n.out.length!==3)return null;
      edgePoint(e,a.dir,e.L,_p);
      let corner=null;
      for(const ref of n.out) {
        const en=edges[ref>>1];if(en===e||en.elev)continue;
        edgePoint(en,ref&1,0,_q);
        const turn=_p.tx*_q.tz-_p.tz*_q.tx,cos=_p.tx*_q.tx+_p.tz*_q.tz;
        if(turn*a.side>.5){corner={e:ref>>1,dir:ref&1,cos,turn,side:0};break;}
      }
      if(!corner)return null;
      a.next=corner;
      a.rb=Math.max(1.5,Math.min(Math.max(6,Math.abs(a.latCur)+4,Math.abs(latFor(a,edges[corner.e],0,corner.dir))+4),e.L*.4,edges[corner.e].L*.4));
    }
    rngLog.release(a,c,mouth,need,trafficNow());
    a.crossDone=true;a.roundWaitAt=null;
    return false;
  }
'''

def instrument(source,target,corner=False):
    if target.exists():return
    shutil.copytree(source/'js',target/'js')
    path=target/'js/traffic.js';code=path.read_text();before=digest(path)
    # Tag each lexical call site, with the agent where it is actually in scope.
    starts=[(code.index('const pickW ='),'pickW',False),(code.index('const pick ='),'pick',False),
      (code.index('export function createTraffic(') if 'export function createTraffic(' in code else code.index('function baseCreateTraffic('),'setup',False),
      (code.index('  function chooseNext('),'chooseNext',True),(code.index('  function spawnAgent('),'spawnAgent',True),
      (code.index('  function newAgent('),'newAgent',True),(code.index('  function removeAgent('),'other',False),
      (code.index('  function avoidPlayer('),'avoidPlayer',True),(code.index('  function fill('),'fill',False)]
    starts.sort()
    counts={}
    def replace(m):
        _,name,agent=next(row for row in reversed(starts) if row[0]<=m.start())
        counts[name]=counts.get(name,0)+1
        call=f"rngLog.draw('{name}:{counts[name]}',{'a' if agent else 'null'},trafficNow(),{m.group()})"
        return f'(a.walkSeed==null ? {call} : random())' if m.group()=='random()' else call
    code=re.sub(r'\b(?:rnd|random)\(\)',replace,code)
    if corner:
        code=code.replace('  function courtWait(',CORNER+'  function courtWait(',1)
        for mouth,need in [('true','2*margin/a.walkV+1'),('false','duration+1')]:
            old=f'if(!clear)return courtWait(a,c,{mouth});'
            assert code.count(old)==1
            code=code.replace(old,f'if(!clear){{const released=impossibleWalk(a,c,{mouth},{need},phase);if(released!==null)return released;return courtWait(a,c,{mouth});}}')
    elif 'function impossibleWalk(' in code:
        anchor='a.crossDone=true;a.roundWaitAt=null;'
        assert code.count(anchor)>=1
        code=code.replace(anchor,'rngLog.release(a,c,mouth,need,trafficNow());\n    '+anchor,1)
    sidecar=target/'e1af_rng.mjs';shutil.copyfile(ROOT/'tools/qa/cd10/e1af_rng.mjs',sidecar)
    code+="\nimport {rngTrace} from '"+sidecar.as_uri()+"';\nconst rngLog=rngTrace(import.meta.url);\n"
    path.write_text(code)
    save(target/'diagnostic-manifest.json',{'source':str(source),'beforeTraffic':before,'afterTraffic':digest(path),'sidecar':digest(sidecar),'corner':corner,'callSites':counts})

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('label');p.add_argument('--source',required=True);p.add_argument('--corner',action='store_true');p.add_argument('--kind',choices=['full','headline','harness'],default='full');p.add_argument('--cells');p.add_argument('--workers',type=int,default=4);a=p.parse_args();assert 1<=a.workers<=4
    source=Path(a.source);queue=jobs(a.label,source,a.kind,a.cells.split(';') if a.cells else None)
    for job in queue:
        original=Path(job['env'].get('ROOT',source));target=SOURCES/(a.label+('-observed' if 'ROOT' in job['env'] else '-raw'))
        instrument(original,target,a.corner)
        if 'ROOT' in job['env']:job['env']['ROOT']=str(target)
        else:job['command']=[str(target) if x==str(source) else x for x in job['command']]
        trace=OUT/a.label/'rng'/(Path(job['prefix']).parent.name+'-'+Path(job['prefix']).name+'.jsonl.gz');trace.parent.mkdir(parents=True,exist_ok=True)
        job['env']['E1AF_RNG_TRACE']=str(trace)
    save(OUT/a.label/(a.kind+'-queue.json'),queue)
    with ThreadPoolExecutor(max_workers=a.workers) as pool:results=list(pool.map(launch,queue))
    save(OUT/a.label/(a.kind+'-complete.json'),{'jobs':len(queue),'failures':[r for r in results if r and r['exit']!=0]})
if __name__=='__main__':main()
