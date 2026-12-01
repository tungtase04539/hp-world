// Frozen, read-only observer; identical CD5 plan and each source's production fleet.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {Scene,PerspectiveCamera} from 'three';
const [root,out,planPath]=process.argv.slice(2);
if(!planPath)throw Error('traffic_cd6_observer.mjs <source-root> <out.json.gz> <plan.json.gz>');
const R=pathToFileURL(root.replaceAll('\\','/')+'/js/').href;
let {createTraffic}=await import(R+'traffic.js'),{buildRoadNet}=await import(R+'roadnet.js'),{ROADS_DT}=await import(R+'mapdata.js');
const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(R+'roadmarks.js');
const {setTrafficClock,vehicleOverlap}=await import(R+'traffic_rules.js');
const plan=JSON.parse(zlib.gunzipSync(fs.readFileSync(planPath))).plan;
const frames=Number(process.env.CD6_FRAMES||36000),only=Number(process.env.CD6_ONLY_INDEX??-1);
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
let now=0;setTrafficClock(()=>now*1000);
const world={groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net};
// Preserve the original enumeration construction and RNG consumption.
const initial=createTraffic(new Scene(),world),G=initial.graph;
const result={seedPolicy:'fresh exact-source traffic module per bubble; production fixed initial seed',source:root,tier:Number(process.env.HP_TIER||3),minutes:frames*.05/60,frames,
  samplerHash:createHash('sha256').update(fs.readFileSync(new URL(import.meta.url))).digest('hex'),
  planHash:createHash('sha256').update(JSON.stringify(plan)).digest('hex'),plan,cells:[]};
const save=()=>fs.writeFileSync(out,zlib.gzipSync(JSON.stringify(result)));
const reasons=['leader','kinematicBlocker','slotBlocker','rollbackBlocker','mergeBlocker','pathBlocker','conflictBlocker','yieldBlocker','parkedBlocker','playerBlocker'];
const detail=a=>({id:a.audioId,type:a.type,kind:a.kind,edge:a.e,dir:a.dir,s:a.s,x:a.x,z:a.z,
  hold:a.holdReason,control:!!a.controlPassed,next:a.next&&[a.next.e,a.next.dir,!!a.next.blocked],
  waits:reasons.flatMap(k=>a[k]&&!a[k].kill?[{reason:k,to:a[k].audioId,edge:a[k].e,kind:a[k].kind}]:[])});
function chain(a,jc){
  const seen=new Set(),rows=[],todo=[a];
  while(todo.length){const b=todo.shift();if(!b||seen.has(b))continue;seen.add(b);const d=detail(b);rows.push(d);
    for(const k of reasons)if(b[k]&&!b[k].kill)todo.push(b[k]);
    const c=jc.controls.get(b.e*2+b.dir),state=c&&jc.state.get(c.j),elected=state?.electionBlockers?.get(b);
    if(b.holdReason==='unsigYield'&&elected){d.waits.push({reason:'election',to:elected.audioId,edge:elected.e,kind:elected.kind});todo.push(elected);}
    if(b.next&&(b.holdReason==='exitFull'||b.next.blocked)&&jc.exitRoom){const room=jc.exitRoom(b);if(!room.ok&&room.tail){d.waits.push({reason:'exitStorage',to:room.tail.audioId,edge:room.tail.e,kind:room.tail.kind});todo.push(room.tail);}}
  }return rows;
}
for(const [index,site]of plan.entries()){
  if(only>=0&&only!==index)continue;
  ({createTraffic}=await import(R+'traffic.js?cd6bubble='+index));
  now=0;const t=createTraffic(new Scene(),world),jc=t.junctionControl;
  const [x,z]=site.center,player={x,z,y:100},camera=new PerspectiveCamera(70,16/9,.1,2000);
  camera.position.set(x,170,z+20);camera.lookAt(x,2,z);
  const spurs=new Map(site.nodes.map(n=>{
    const nearest=G.nodes.reduce((a,b)=>Math.hypot(b.x-n.x,b.z-n.z)<Math.hypot(a.x-n.x,a.z-n.z)?b:a,G.nodes[0]);
    const edge=nearest.out[0]>>1;return [edge,{edge,visitors:new Set(),maxStationary:0,over120:new Set()}];}));
  const row={index,center:site.center,frames,maxStationaryAnywhere:0,nativeMaxStationary:0,episodes:[],
    cycleSamples:0,cycleEpisodes:[],maxCycleSeconds:0,overlapSamples:0,recovered:0,spurs:[]};
  const tracking=new Map(),openCycles=new Map();
  const close=(state,ended)=>{if(state.episode){state.episode.end=now;state.episode.ended=ended;row.episodes.push(state.episode);state.episode=null;}};
  for(let f=0;f<frames;f++){
    now=f*.05;t.update(.05,now,player,camera.position,camera);
    const live=new Set(t.agents);
    for(const [a,state]of tracking)if(!live.has(a)){close(state,a.kill?'removed':'left bubble');tracking.delete(a);}
    for(const a of t.agents){if(a.type==='walk')continue;
      let state=tracking.get(a);if(!state){state={edge:a.e,dir:a.dir,s:a.s,at:now,episode:null};tracking.set(a,state);}
      if(a.e!==state.edge||a.dir!==state.dir||Math.abs(a.s-state.s)>=1){close(state,'made >=1 m progress');state.edge=a.e;state.dir=a.dir;state.s=a.s;state.at=now;}
      const st=now-state.at;row.maxStationaryAnywhere=Math.max(row.maxStationaryAnywhere,st);
      row.nativeMaxStationary=Math.max(row.nativeMaxStationary,a.stationary||0);
      const spur=spurs.get(a.e);if(spur){spur.visitors.add(a.audioId);spur.maxStationary=Math.max(spur.maxStationary,st);if(st>120)spur.over120.add(a.audioId);}
      if(st>60&&!state.episode)state.episode={...detail(a),start:state.at,max:st,end:now,ended:'still stopped at end',causes:{},chains:[]};
      const e=state.episode;if(e){e.max=Math.max(e.max,st);e.end=now;const cause=a.holdReason||reasons.find(k=>a[k])||'other';e.causes[cause]=(e.causes[cause]||0)+.05;
        if(st>120&&f%20===0){const trace=chain(a,jc),key=JSON.stringify(trace.map(d=>[d.id,d.edge,d.hold,d.waits]));if(key!==state.traceKey){e.chains.push({time:now,vehicles:trace});state.traceKey=key;}}
      }
      if(f%20===0)for(const b of t.agents)if(b!==a&&b.type!=='walk'&&a.audioId<b.audioId&&vehicleOverlap(a,b))row.overlapSamples++;
    }
    const cycles=jc.findWaitCycles?.(t.agents)||[];row.cycleSamples+=cycles.length;
    const keys=new Set();for(const c of cycles){const key=c.map(a=>a.audioId).sort((a,b)=>a-b).join(',');if(keys.has(key))continue;keys.add(key);
      if(!openCycles.has(key))openCycles.set(key,{key,start:now,end:now,duration:0,vehicles:c.map(detail)});
      const e=openCycles.get(key);e.end=now;e.duration=now-e.start+.05;row.maxCycleSeconds=Math.max(row.maxCycleSeconds,e.duration);
    }
    for(const [key,e]of openCycles)if(!keys.has(key)){row.cycleEpisodes.push(e);openCycles.delete(key);}
  }
  for(const state of tracking.values())close(state,'still stopped at end');
  row.cycleEpisodes.push(...openCycles.values());row.recovered=t.stats().recovered;
  row.spurs=[...spurs.values()].map(s=>({...s,visitors:s.visitors.size,over120:[...s.over120]}));
  result.cells.push(row);save();
  console.log(JSON.stringify({tier:result.tier,index,max:row.maxStationaryAnywhere,nativeMax:row.nativeMaxStationary,
    episodesOver120:row.episodes.filter(e=>e.max>120).length,cycleSamples:row.cycleSamples,maxCycle:row.maxCycleSeconds,recovered:row.recovered}));
}
save();
