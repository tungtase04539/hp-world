// Pure CPU observer. ROOT selects an untouched checkout; never edits simulation state.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { Scene, PerspectiveCamera } from 'three';

export async function measureTraffic({root=process.cwd(),minutes=15,centers=[[-5,72],[150,-455],[260,450]],trace=false}={}) {
  const load=p=>import(pathToFileURL(path.join(root,p)).href);
  const [{buildRoadNet},{ROADS_DT},marks,rules]=await Promise.all([
    load('js/roadnet.js'),load('js/mapdata.js'),load('js/roadmarks.js'),load('js/traffic_rules.js')]);
  const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,
    OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,MARKS:marks.ROAD_MARK_EVIDENCE});
  const round=n=>Math.round(n*100)/100, quant=(xs,p)=>xs.length?xs.toSorted((a,b)=>a-b)[Math.min(xs.length-1,Math.floor(xs.length*p))]:0;
  const results=[];
  try { for(const [x,z] of centers) {
    // Fresh traffic module = the same initial RNG for every area and revision.
    const url=pathToFileURL(path.join(root,'js/traffic.js'));url.search='metrics-center='+x+','+z;
    const {createTraffic}=await import(url.href);
    let now=0;rules.setTrafficClock(()=>now*1000);
    const previousInfo=console.info;let traffic;
    try{console.info=console.error;traffic=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});}
    finally{console.info=previousInfo;}
    const camera=new PerspectiveCamera(55,16/9,.1,2000);camera.position.set(x,8.5,z+12);camera.lookAt(x,4,z);
    const jc=traffic.junctionControl,edges=traffic.graph.edges,seen=new Map(),waits=[],episodes=[],traces=[],flow=Array(Math.ceil(minutes)).fill(0);
    let crossings=0,redEntries=0,overlap=0,wrongWay=0,offRoad=0,wrongSide=0,population=0,samples=0,boxStops=0,conflictingBoxSeconds=0;
    const fronts=new Map(),greenFronts=new Map();
    const signalApproaches=[...jc.controls].filter(([,c])=>c.j.signal&&Math.hypot(c.jx-x,c.jz-z)<(+process.env.HP_TIER===1?220:+process.env.HP_TIER===2?300:340)+c.j.rad);
    const snapshot=a=>{
      const c=jc.controls.get(a.e*2+a.dir),s=c&&jc.state.get(c.j),exit=a.next&&edges[a.next.e];
      const tail=a.next&&traffic.agents.filter(b=>b!==a&&b.type!=='walk'&&b.e===a.next.e&&b.dir===a.next.dir).sort((a,b)=>a.s-b.s)[0];
      return {id:a.audioId,type:a.type,e:a.e,dir:a.dir,s:round(a.s),L:round(edges[a.e].L),v:round(a.v),lim:round(a.lim),
        stationary:round(a.stationary||0),holdReason:a.holdReason??null,next:a.next?{...a.next}:null,lat:round(a.latCur),h:round(a.h),x:round(a.x),z:round(a.z),
        signal:c?{xy:[c.jx,c.jz],stop:round(c.stop),vehicle:rules.signalPhase(c,now).vehicle,passed:a.controlPassed===c}:null,
        leader:a.leader?.audioId,prev:a.prev?{...a.prev}:null,exit:exit?{L:round(exit.L),tail:tail?{id:tail.audioId,s:round(tail.s),v:round(tail.v)}:null,
          room:jc.exitRoom?((r)=>({ok:r.ok,free:round(r.free),need:round(r.need)}))(jc.exitRoom(a)):null,
          pending:jc.pending?[...jc.pending].filter(([b,m])=>m.next===a.next.e*2+a.next.dir).map(([b,m])=>({id:b.audioId,e:b.e,s:round(b.s),stationary:round(b.stationary||0),lane:m.lane})):null}:null,
        owners:s?[...s.owners].map(b=>({id:b.audioId,e:b.e,s:round(b.s),v:round(b.v)})):[],
        pedestrians:s?[...s.pedestrians].map(entry=>{const [b,arm]=Array.isArray(entry)?entry:[entry,null];return({id:b.audioId,e:b.e,s:round(b.s),x:round(b.x),z:round(b.z),v:round(b.v),crossing:b.crossing?{...b.crossing}:null,mouthCross:b.mouthCross?{e:b.mouthCross.e,margin:b.mouthCross.margin}:null,arm:arm?.ph});}):[],
        walkers:traffic.agents.filter(b=>b.type==='walk'&&Math.hypot(b.x-a.x,b.z-a.z)<8).map(b=>({id:b.audioId,e:b.e,s:round(b.s),x:round(b.x),z:round(b.z),h:round(b.h),v:round(b.v),crossing:b.crossing?{...b.crossing}:null,mouthCross:b.mouthCross?{e:b.mouthCross.e,margin:b.mouthCross.margin}:null})),
        nearby:traffic.agents.filter(b=>b!==a&&b.type!=='walk'&&Math.hypot(b.x-a.x,b.z-a.z)<8).map(b=>({id:b.audioId,e:b.e,dir:b.dir,s:round(b.s),x:round(b.x),z:round(b.z),h:round(b.h),v:round(b.v),next:b.next?{...b.next}:null}))};
    };
    const start=performance.now();
    for(let frame=0;frame<minutes*1200;frame++) {
      now=frame*.05;traffic.update(.05,now,{x,z,y:100},camera.position,camera);
      fronts.clear();
      for(const a of traffic.agents) {
        if(a.type==='walk')continue;
        const ref=a.e*2+a.dir,c=jc.controls.get(ref);
        let st=seen.get(a);
        if(!st){st={ref,passed:false,wait:null,long:false,boxAt:null,boxLong:false};seen.set(a,st);}
        if(st.ref!==ref){st.ref=ref;st.passed=false;st.wait=null;st.amber=false;}
        if(c?.j.signal&&!st.passed&&a.controlPassed===c){
          st.passed=true;st.boxControl=c;crossings++;flow[Math.min(flow.length-1,Math.floor(now/60))]++;
          if(rules.signalPhase(c,now).vehicle===0&&!st.amber)redEntries++;
          if(st.wait!=null){waits.push(now-st.wait);st.wait=null;}
        }
        if(c&&rules.signalPhase(c,now).vehicle===1&&a.amberStop===false)st.amber=true;
        if(c?.j.signal&&!st.passed&&a.v<.5&&c.stop-a.s<120&&st.wait==null)st.wait=now;
        if(c?.j.signal&&!st.passed&&(!fronts.has(ref)||fronts.get(ref).a.s<a.s))fronts.set(ref,{a,c});
        if((a.stationary||0)>60&&!st.long){st.long=true;episodes.push({t:round(now),...snapshot(a)});}
        if((a.stationary||0)<1)st.long=false;
        // Same physical box definition as the original DIAG observer: committed
        // approach or the exit turn curve. Do not count a cleared exit's next red.
        const pc=a.prev&&jc.controls.get(a.prev.e*2+a.prev.dir);
        const bc=c?.j.signal&&a.controlPassed===c?c:pc?.j.signal&&a.s<(a.prevRb||0)?pc:null;
        const inBox=!!bc;
        if(inBox&&a.v<.1){if(st.boxAt==null)st.boxAt=now;if(now-st.boxAt>=10&&!st.boxLong){boxStops++;st.boxLong=true;}}
        else {st.boxAt=null;st.boxLong=false;}
        if(st.boxAt!=null&&now-st.boxAt>2&&(bc.j.plan?.phases||[{},{}]).some((p,i)=>i!==bc.phase&&rules.signalPhase({...bc,phase:i},now).vehicle===2))conflictingBoxSeconds+=.05;
      }
      if(frame%5===0)for(const [ref,c] of signalApproaches)if(rules.signalPhase(c,now).vehicle===2){
        const s=greenFronts.get(ref)||{samples:0,held:0};s.samples++;
        const a=fronts.get(ref)?.a;
        if(a&&c.stop-rules.vehicleHalfLength(a)-.7-a.s<3&&a.v<.5&&a.signalWaiting)s.held++;
        greenFronts.set(ref,s);
      }
      if(frame%20===0){
        const check=traffic.check();overlap+=check.overlap;wrongWay+=check.wrongWay;offRoad+=check.offRoad;wrongSide+=check.wrongSide;population+=check.vehicles;samples++;
        if(trace&&frame%100===0)for(const a of traffic.agents)if(a.type!=='walk'&&(a.stationary||0)>20)traces.push({t:round(now),...snapshot(a)});
      }
    }
    const redMax=Math.max(...net.junctions.filter(j=>j.signal).flatMap(j=>j.plan?j.plan.phases.map(p=>j.plan.C-p.g-3):[64]));
    const frontSamples=[...greenFronts.values()].reduce((s,v)=>s+v.samples,0),heldSamples=[...greenFronts.values()].reduce((s,v)=>s+v.held,0);
    const openWaits=traffic.agents.flatMap(a=>{const st=seen.get(a);return st?.wait!=null?[now-st.wait]:[];});
    results.push({center:[x,z],minutes,tier:+(process.env.HP_TIER||3),wallMs:round(performance.now()-start),meanVehicles:round(population/samples),
      crossings,flow,stationaryOver60:episodes.length,stillOver60:traffic.agents.filter(a=>a.type!=='walk'&&a.stationary>60).length,
      recovered:traffic.stats().recovered,boxStops10:boxStops,conflictingBoxSeconds:round(conflictingBoxSeconds),redMax,redEntries,overlap,wrongWay,offRoad,wrongSide,
      greenHold:round(heldSamples/Math.max(1,frontSamples)),greenHoldMax:round(Math.max(0,...[...greenFronts.values()].filter(s=>s.samples>=100).map(s=>s.held/s.samples))),
      uncontrolled:jc.uncontrolledApproaches?.().length??null,deadlocks:[...jc.state.values()].reduce((s,j)=>s+(j.deadlocks||0),0),
      openWaits:{n:openWaits.length,max:round(Math.max(0,...openWaits))},
      wait:{n:waits.length,mean:round(waits.reduce((a,b)=>a+b,0)/Math.max(1,waits.length)),p90:round(quant(waits,.9)),max:round(Math.max(0,...waits))},
      episodes,traces,stats:traffic.stats()});
    console.error(JSON.stringify({...results.at(-1),episodes:undefined,traces:undefined}));
  }} finally {rules.setTrafficClock(()=>Date.now());}
  return {root,minutes,results};
}

export function trafficAcceptance(report,baseline=null) {
  return report.results.flatMap(r=>[
    ['D1 red max',r.redMax<=55],['D2 stationary >60s',r.stationaryOver60===0],['D3 box stops',r.boxStops10===0&&r.conflictingBoxSeconds===0],
    ['D4 green holds',r.greenHold<=.15&&r.greenHoldMax<=.4],['D5 wait',r.wait.mean<=35&&r.wait.p90<=70&&r.wait.max<=120&&r.openWaits.max<=120],
    ['D6 central throughput',r.center[0]!==-5||r.center[1]!==72||r.crossings>=(r.tier===1?150:460)*r.minutes/10],
    ['D6 paired throughput',!baseline||baseline.results.some(b=>b.center.join(',')===r.center.join(',')&&b.minutes===r.minutes&&b.tier===r.tier&&r.crossings>=b.crossings)],
    ['density retained',!baseline||baseline.results.some(b=>b.center.join(',')===r.center.join(',')&&r.meanVehicles>=b.meanVehicles-1)],
    ['D7 sustained flow',r.minutes<30||r.flow.slice(24,30).reduce((a,b)=>a+b,0)>=.8*r.flow.slice(2,8).reduce((a,b)=>a+b,0)],
    ['D8 recovery',r.recovered<=r.minutes/10],['D9 safety',r.overlap===0&&r.wrongWay===0&&r.offRoad===0&&r.wrongSide===0&&r.redEntries===0],['S2 controls',r.uncontrolled===0],
  ].filter(([,pass])=>!pass).map(([metric])=>({center:r.center,metric})));
}

if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(fileURLToPath(import.meta.url))) {
  const opt=(key,fallback)=>{const i=process.argv.indexOf('--'+key);return i<0?fallback:process.argv[i+1];};
  const report=await measureTraffic({root:process.env.ROOT||process.cwd(),minutes:+opt('minutes',15),
    centers:opt('centers','-5,72;150,-455;260,450').split(';').map(c=>c.split(',').map(Number)),trace:process.argv.includes('--trace')});
  const out=opt('out',null);if(out)fs.writeFileSync(out,JSON.stringify(report,null,2));
  // Keep stdout machine-readable and bounded; detailed vehicle evidence lives
  // in --out, including traces when requested.
  console.log(JSON.stringify({...report,results:report.results.map(({episodes,traces,...metrics})=>metrics)}));
  if(process.argv.includes('--assert')){const failures=trafficAcceptance(report);if(failures.length){console.error(JSON.stringify({failures}));process.exitCode=1;}}
}
