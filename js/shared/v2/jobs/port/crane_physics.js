// Metres, radians, seconds. No browser, clock, random source or client error metrics.
import { freezeData } from '../../econ.js';
import { scoreLog } from '../../jobs_api.js';
import { PORT_DESIGN } from './design.js';
import { fixedStep, gradeBeat, qualityFromBeats, validatePortEvents } from './common.js';

const freeze = freezeData, finite = Number.isFinite;
// Numerical contact epsilon (0.01 mm), deliberately far below D5's 5 cm band.
const EPS = 1e-5, DEG = 180 / Math.PI;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const approach = (v, target, amount) => v + clamp(target - v, -amount, amount);
const unique = a => [...new Set(a)];
const zeroInput = () => ({ trolley: 0, gantry: 0, hoist: 0, fine: false });
const dims = (task, size) => task.rules.iso[size];
const orderOf = (s, task) => task.orders[s.orderIndex];
const angleError = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * DEG;
const footprint = (d, yaw = 0) => [Math.abs(Math.cos(yaw))*d.W/2 + Math.abs(Math.sin(yaw))*d.L/2,
  Math.abs(Math.sin(yaw))*d.W/2 + Math.abs(Math.cos(yaw))*d.L/2];
const overlaps = (a, b) => Math.abs(a.x-b.x) < a.hx+b.hx-EPS && Math.abs(a.z-b.z) < a.hz+b.hz-EPS;
const solid = (b, task) => {
  const d = b.size ? dims(task,b.size) : { W:b.bounds[0], H:b.bounds[1], L:b.bounds[2] }, [hx,hz] = footprint(d,b.yaw ?? 0);
  return { id:b.id,x:b.position[0],y:b.position[1],z:b.position[2],top:b.position[1]+d.H,hx,hz };
};
const corners = (task, size, position, yaw) => {
  const [l,w] = dims(task,size).castings, out = [], co=Math.cos(yaw), si=Math.sin(yaw);
  for(const z of [-l/2,l/2]) for(const x of [-w/2,w/2]) out.push([position[0]+x*co+z*si,position[1],position[2]-x*si+z*co]);
  return out;
};
export const craneCastingOffsets = Object.freeze((state, task, landing = false) => {
  const o=orderOf(state,task); if(!o) return freeze({offsetCm:0,yawDeg:0,corners:[]});
  const y=landing ? state.y-dims(task,o.size).H : state.y;
  const target=landing ? o.to : [o.from[0],o.from[1]+dims(task,o.size).H,o.from[2]];
  const actual=corners(task,o.size,[state.x,y,state.z],state.yaw), expected=corners(task,o.size,target,landing?o.targetYaw:o.yaw);
  const errors=actual.map((p,i)=>Math.hypot(...p.map((v,j)=>v-expected[i][j])));
  return freeze({offsetCm:Math.max(...errors)*100,yawDeg:angleError(state.yaw,landing?o.targetYaw:o.yaw),corners:errors.map(v=>v*100)});
});
const pose = s => ({atMs:s.atMs,x:s.x,y:s.y,z:s.z,vx:s.vx,vy:s.vy,vz:s.vz,thetaX:s.thetaX,thetaZ:s.thetaZ,
  omegaX:s.omegaX,omegaZ:s.omegaZ,ropeM:s.ropeM,yaw:s.yaw,trolleyX:s.trolleyX,gantryZ:s.gantryZ,
  vTrolley:s.vTrolley,vGantry:s.vGantry,vHoist:s.vHoist,locked:s.locked,landed:s.landed,phase:s.phase,
  orderIndex:s.orderIndex,containerId:s.containerId,paused:s.paused,containers:s.boxes});
const milestone = (s, kind, containerId, atMs=s.atMs, extra={}) => ({ kind,containerId,atMs,
  position:[s.x,s.y,s.z],velocity:[s.vx,s.vy,s.vz],locked:s.locked,landed:s.landed,phase:s.phase,orderIndex:s.orderIndex,containers:s.boxes,cranePose:{x:s.x,y:s.y,z:s.z,trolleyX:s.trolleyX,gantryZ:s.gantryZ,ropeM:s.ropeM,thetaX:s.thetaX,thetaZ:s.thetaZ,yaw:s.yaw,atMs},...extra });
const reject = (s, code, event, penalize=false, task) => {
  const rejection={code,atMs:event.atMs,containerId:orderOf(s,task)?.id ?? ''};
  let beats=s.beats;
  if(penalize) beats=[...beats,{id:`attempt_${event.atMs}`,beat:'lock',grade:'miss',complete:true}];
  return freeze({...s,beats,rejections:[...s.rejections,rejection]});
};
const beat = (id, type, metrics, task) => {
  const d={...PORT_DESIGN,tuning:{...PORT_DESIGN.tuning,beats:{lai_cau:task.rules.beats},scoring:{...PORT_DESIGN.tuning.scoring,grades:task.rules.grades}}};
  const result=gradeBeat('lai_cau',type,metrics,{design:d});
  return freeze({id,beat:type,grade:result.grade,complete:true,metrics});
};
function buried(s, task, order) {
  const b=solid({id:order.id,size:order.size,position:order.from,yaw:order.yaw},task);
  return [...s.boxes.filter(x=>x.id!==order.id).map(x=>solid(x,task)),...task.obstacles.map(x=>solid(x,task))]
    .some(x=>overlaps(b,x) && x.y >= b.top-EPS && x.top>b.top+EPS);
}
function occupied(s, task, order) {
  if(task.occupiedTargets.includes(order.id)) return true;
  const b=solid({id:order.id,size:order.size,position:order.to,yaw:order.targetYaw},task);
  return [...s.boxes.filter(x=>x.id!==order.id).map(x=>solid(x,task)),...task.obstacles.map(x=>solid(x,task))]
    .some(x=>overlaps(b,x) && x.y < b.top-EPS && x.top > b.y+EPS);
}
export const createCraneState = Object.freeze(task => {
  if(!task?.orders?.length || !task?.rules?.crane || !finite(task.crane?.ropeM)) throw TypeError('invalid_crane_task');
  const start=task.crane.start, L=clamp(task.crane.ropeM,task.rules.crane.ropeMinM,task.rules.crane.ropeMaxM);
  let s={atMs:0,tick:0,trolleyX:start.x,gantryZ:start.z,vTrolley:0,vGantry:0,vHoist:0,ropeM:L,
    thetaX:0,thetaZ:0,omegaX:0,omegaZ:0,yaw:start.yaw,x:start.x,y:task.crane.pivotY-L,z:start.z,vx:0,vy:0,vz:0,
    input:zeroInput(),orderIndex:0,phase:'command',locked:false,landed:false,containerId:null,lifted:false,contact:null,
    boxes:task.orders.map(o=>({id:o.id,size:o.size,position:[...o.from],yaw:o.yaw,status:'source'})),
    milestones:[],beats:[],rejections:[],flags:[],cues:[...task.cues],lockReady:false,swayChallenge:null,peakSway:0,
    paused:task.weather?.kind==='thunderstorm',cancelled:false,clearBaseY:null};
  for(const o of task.orders) { if(buried(s,task,o)) s.flags.push('source_buried'); if(occupied(s,task,o)) s.flags.push('target_occupied'); }
  return freeze(s);
});

// A tap is intent only. Geometry and interlocks below decide whether anything happens.
export const applyCraneEvent = Object.freeze((state, event, task) => {
  const p=event.payload, s=state, o=orderOf(s,task);
  if(event.kind==='ax') return freeze({...s,input:{...s.input,[p.c]:p.v}});
  if(event.kind==='kd'||event.kind==='ku') return freeze({...s,input:{...s.input,fine:event.kind==='kd'}});
  if(event.kind!=='tap'||p.c==='camera'||p.c==='finish') return s;
  if(s.paused||s.cancelled) return reject(s,'weather_pause',event,false,task);
  if(!o||p.id!==o.id) return reject({...s,flags:unique([...s.flags,'duplicate_operation'])},'wrong_order',event,false,task);
  if(p.c==='command') {
    if(s.phase!=='command') return reject({...s,flags:unique([...s.flags,'duplicate_operation'])},'duplicate_command',event,false,task);
    return freeze({...s,phase:'lower',milestones:[...s.milestones,milestone(s,'crane_command',o.id,event.atMs)]});
  }
  if(p.c!=='lock') return s;
  if(!s.locked) {
    if(s.phase!=='lower') return reject(s,'lock_sequence',event,false,task);
    if(buried(s,task,o)) return reject({...s,flags:unique([...s.flags,'source_buried'])},'source_buried',event,false,task);
    if(occupied(s,task,o)) return reject({...s,flags:unique([...s.flags,'target_occupied'])},'target_occupied',event,false,task);
    const m=craneCastingOffsets(s,task);
    if(m.offsetCm>task.rules.beats.lock.bands.good.max.offsetCm+EPS) return reject(s,'lock_misaligned',event,true,task);
    const locked={...s,locked:true,containerId:o.id,phase:'locked',lockReady:false,
      boxes:s.boxes.map(b=>b.id===o.id?{...b,status:'locked'}:b),
      beats:[...s.beats,beat(o.id+'_lock','lock',m,task)]};
    return freeze({...locked,milestones:[...s.milestones,milestone(locked,'crane_locked',o.id,event.atMs)]});
  }
  if(!s.landed||s.phase!=='landed') return reject(s,'release_midair',event,false,task);
  if(occupied(s,task,o)) return reject({...s,flags:unique([...s.flags,'target_occupied'])},'target_occupied',event,false,task);
  const c=s.contact, m={...c.metrics,speedMs:c.speedMs};
  let beats=[...s.beats,beat(o.id+'_place','place',m,task)];
  if(s.swayChallenge) beats.push(beat(o.id+'_sway','sway',{startedAbove4:true,endDeg:Math.hypot(s.thetaX,s.thetaZ)*DEG,elapsedMs:s.atMs-s.swayChallenge.atMs},task));
  const released={...s,locked:false,containerId:null,landed:false,phase:'clear',clearBaseY:s.y,input:zeroInput(),
    beats,boxes:s.boxes.map(b=>b.id===o.id?{...b,position:[s.x,s.y-dims(task,o.size).H,s.z],yaw:s.yaw,status:'placed'}:b)};
  return freeze({...released,milestones:[...s.milestones,milestone(released,'crane_unlocked',o.id,event.atMs)]});
});

// Segment against a Minkowski-expanded solid: catches thin side walls between ticks.
function sweep(a,b,body,box) {
  const lo=[box.x-box.hx-body.hx,box.y-body.height,box.z-box.hz-body.hz], hi=[box.x+box.hx+body.hx,box.top,box.z+box.hz+body.hz];
  let enter=0,exit=1;
  for(let i=0;i<3;i++) {
    const v=b[i]-a[i];
    if(Math.abs(v)<EPS) {if(a[i]<=lo[i]+EPS||a[i]>=hi[i]-EPS) return false;}
    else {let p=(lo[i]-a[i])/v,q=(hi[i]-a[i])/v;if(p>q)[p,q]=[q,p];enter=Math.max(enter,p);exit=Math.min(exit,q);if(enter>exit)return false;}
  }
  return exit>EPS&&enter<1-EPS;
}
function windAt(task,atMs) {
  if(task.rank==='hoc_viec') return [0,0];
  // WindTrack is task-seeded; smooth pulse within each D5 1–3 second gust.
  const w=task.windTrack.find(w=>atMs>=w.atMs&&atMs<w.atMs+w.durationMs);
  if(!w)return [0,0]; const f=Math.sin(Math.PI*(atMs-w.atMs)/w.durationMs);
  return [w.x*f,w.z*f];
}
const stopped = s => ({...s,input:zeroInput(),vTrolley:0,vGantry:0,vHoist:0,vx:0,vy:0,vz:0});
export const pauseCrane = Object.freeze((state,reason='thunderstorm') => freeze({...stopped(state),paused:true,
  flags:unique([...state.flags,reason==='thunderstorm'?'weather_pause':reason])}));

export const stepCrane = Object.freeze((state,input={},dtS,task) => {
  if(!finite(dtS)||dtS<=0)return state;
  const h=Math.min(dtS,task.rules.simulation.stepSeconds), t=task.rules.crane;
  if(!['x','y','z','ropeM','vTrolley','vGantry','vHoist','thetaX','thetaZ','omegaX','omegaZ','trolleyX','gantryZ','yaw'].every(k=>finite(state[k])))
    return freeze({...stopped(createCraneState(task)),paused:true,flags:unique([...state.flags,'numerical_guard'])});
  let s={...state,atMs:(state.tick+1)*task.rules.simulation.stepSeconds*1000,tick:state.tick+1};
  if(s.paused||s.cancelled||s.flags.includes('collision')||s.phase==='complete') return freeze(stopped(s));
  const axes=['gantry','trolley','hoist'], command={...zeroInput(),...input};
  if(axes.some(k=>!finite(command[k])||Math.abs(command[k])>1)) { s.flags=unique([...s.flags,'invalid_input']);for(const k of axes)command[k]=finite(command[k])?clamp(command[k],-1,1):0; }
  // D5 Shift fine mode is ×0.35. Needs only affects host animation, never physics/grade.
  const fine=command.fine?.35:1, o=orderOf(s,task), loaded=s.locked&&o?.loaded, factor=loaded?t.loadedAccelerationFactor:1;
  const grounded=s.locked&&(s.landed||!s.lifted);
  let vx=approach(s.vTrolley,grounded?0:command.trolley*t.design.trolleySpeedMs*fine,t.accelerationMs2.trolley*factor*h),
    vz=approach(s.vGantry,grounded?0:command.gantry*t.design.gantrySpeedMs*fine,t.accelerationMs2.gantry*factor*h),
    vh=approach(s.vHoist,command.hoist*(s.locked?t.design.hoistLoadedMs:t.design.hoistEmptyMs)*fine,t.accelerationMs2.hoist*factor*h);
  const x=clamp(s.trolleyX+vx*h,...task.crane.limits.x),z=clamp(s.gantryZ+vz*h,...task.crane.limits.z);
  if(x!==s.trolleyX+vx*h)vx=0;if(z!==s.gantryZ+vz*h)vz=0;
  const L=clamp(s.ropeM+vh*h,t.ropeMinM,t.ropeMaxM);if(L!==s.ropeM+vh*h)vh=0;
  const ax=(vx-s.vTrolley)/h,az=(vz-s.vGantry)/h,[wx,wz]=windAt(task,s.atMs);
  let tx=s.thetaX,tz=s.thetaZ,ox=s.omegaX,oz=s.omegaZ;
  // Binding G3_RULES equation, variable L, omega first (semi-implicit Euler).
  ox+=(-t.gravityMs2/L*Math.sin(tx)-ax/L*Math.cos(tx)-t.design.dampingPerS*ox+clamp(wx,-t.maxWindAccelerationMs2,t.maxWindAccelerationMs2)/L)*h;
  oz+=(-t.gravityMs2/L*Math.sin(tz)-az/L*Math.cos(tz)-t.design.dampingPerS*oz+clamp(wz,-t.maxWindAccelerationMs2,t.maxWindAccelerationMs2)/L)*h;
  tx+=ox*h;tz+=oz*h;
  if(Math.abs(tx)>t.maxSwayRad){tx=clamp(tx,-t.maxSwayRad,t.maxSwayRad);ox=0;s.flags=unique([...s.flags,'sway_guard']);}
  if(Math.abs(tz)>t.maxSwayRad){tz=clamp(tz,-t.maxSwayRad,t.maxSwayRad);oz=0;s.flags=unique([...s.flags,'sway_guard']);}
  const px=x+L*Math.sin(tx),pz=z+L*Math.sin(tz),py=task.crane.pivotY-L*Math.cos(tx)*Math.cos(tz);
  s={...s,trolleyX:x,gantryZ:z,vTrolley:vx,vGantry:vz,vHoist:vh,ropeM:L,thetaX:tx,thetaZ:tz,omegaX:ox,omegaZ:oz,
    x:px,y:py,z:pz,vx:(px-state.x)/h,vy:(py-state.y)/h,vz:(pz-state.z)/h};
  const d=dims(task,o.size), height=s.locked?d.H:task.spreaderDepthM, [hx,hz]=footprint(d,s.yaw), body={hx,hz,height};
  const oldFloor=state.y-(s.locked?d.H:0), floor=s.y-(s.locked?d.H:0);
  const a=[state.x,oldFloor,state.z],b=[s.x,floor,s.z];
  let support=null;
  const solids=[...s.boxes.filter(box=>box.id!==s.containerId).map(box=>solid(box,task)),...task.obstacles.map(box=>solid(box,task))];
  for(const box of solids) {
    const horizontal=overlaps({x:s.x,z:s.z,hx,hz},box);
    if(horizontal&&oldFloor>=box.top-EPS&&floor<=box.top+EPS&&s.vy<=EPS) {
      if(s.locked) return freeze({...stopped({...state,atMs:s.atMs,tick:s.tick}),flags:unique([...s.flags,'collision'])});
      if(!support||box.top>support.y)support={y:box.top,kind:'source'};
    } else if(sweep(a,b,body,box)) return freeze({...stopped({...state,atMs:s.atMs,tick:s.tick}),flags:unique([...s.flags,'collision'])});
  }
  // Before the first lift the box is still supported by its source stack. Its
  // support plane can be higher than the destination; do not lower through it.
  if(s.locked&&!s.lifted&&floor<=o.from[1]+EPS&&oldFloor>=o.from[1]-EPS&&s.vy<=EPS)
    support={y:o.from[1]+d.H,kind:'pickup'};
  const target=o.to[1];
  if(s.locked&&floor<=target+EPS&&oldFloor>=target-EPS&&s.vy<=EPS) {
    const [thx,thz]=footprint(d,o.targetYaw);
    const onTarget=overlaps({x:s.x,z:s.z,hx,hz},{x:o.to[0],z:o.to[2],hx:thx,hz:thz});
    if(onTarget&&s.lifted&&!occupied(s,task,o)) support={y:target+d.H,kind:'target'};
    else if(!s.lifted&&Math.hypot(s.x-o.from[0],s.z-o.from[2])<EPS) support={y:o.from[1]+d.H,kind:'pickup'};
    else if(floor<target-EPS) return freeze({...stopped({...state,atMs:s.atMs,tick:s.tick}),flags:unique([...s.flags,'collision'])});
  }
  if(!s.locked&&s.y<=task.groundY){support={y:task.groundY,kind:'ground'};}
  if(s.locked&&s.landed&&command.hoist>=0) support={y:state.contact.y,kind:'target'};
  if(support) {
    const speed=Math.hypot(s.vx,s.vy,s.vz);
    // Contact is solved at a solid surface, never by teleporting to target X/Z/yaw.
    s={...s,y:support.y,ropeM:clamp((task.crane.pivotY-support.y)/(Math.cos(tx)*Math.cos(tz)),t.ropeMinM,t.ropeMaxM),vHoist:0,vy:0};
    if(support.kind==='target'&&!s.landed) {
      const contact={y:support.y,speedMs:speed,metrics:craneCastingOffsets(s,task,true),atMs:s.atMs};
      s={...s,contact,landed:true,phase:'landed',input:zeroInput(),lockReady:false,
        milestones:[...s.milestones,milestone(s,'crane_placed',o.id,s.atMs,{floor:[s.x,s.y-d.H,s.z],contactSpeedMs:speed})],
        cues:[...s.cues,{atMs:s.atMs,c:'lock',id:o.id}]};
    }
  } else if(s.landed) { s.landed=false;s.phase='travel'; }
  if(s.locked) {
    s.boxes=s.boxes.map(box=>box.id===s.containerId?{...box,position:[s.x,s.y-d.H,s.z],yaw:s.yaw,status:s.landed?'landed':'locked'}:box);
    if(!s.lifted&&s.y-d.H>=o.clearanceY-EPS) {
      s.lifted=true;s.phase='travel';s.milestones=[...s.milestones,milestone(s,'crane_lifted',o.id)];
    }
  }
  const sway=Math.hypot(tx,tz)*DEG;s.peakSway=Math.max(s.peakSway,sway);
  if(s.locked&&sway>4&&!s.swayChallenge)s.swayChallenge={atMs:s.atMs};
  if(s.locked&&s.swayChallenge&&sway<=1.5&&s.atMs-s.swayChallenge.atMs<=3000) {
    s.beats=[...s.beats,beat(o.id+'_sway_'+s.swayChallenge.atMs,'sway',{startedAbove4:true,endDeg:sway,elapsedMs:s.atMs-s.swayChallenge.atMs},task)];s.swayChallenge=null;
  }
  const ready=s.phase==='lower'&&craneCastingOffsets(s,task).offsetCm<=task.rules.beats.lock.bands.good.max.offsetCm;
  if(ready&&!s.lockReady)s.cues=[...s.cues,{atMs:s.atMs,c:'lock',id:o.id}];s.lockReady=ready;
  if(s.phase==='clear'&&s.y>=s.clearBaseY+1-EPS) {
    const index=s.orderIndex+1;
    s={...s,orderIndex:index,phase:index===task.orders.length?'complete':'command',lifted:false,contact:null,swayChallenge:null,lockReady:false,input:zeroInput()};
    s.milestones=[...s.milestones,milestone(s,'crane_clear',o.id)];
  }
  return freeze(s);
});

export const createCraneReplay = Object.freeze((task,{onStep,initialState}={}) => {
  const driver=fixedStep({initialState:initialState??createCraneState(task),design:{...PORT_DESIGN,tuning:{...PORT_DESIGN.tuning,simulation:task.rules.simulation}},
    applyInput:(s,e)=>applyCraneEvent(s,e,task),step:(s,h)=>{const n=stepCrane(s,s.input,h,task);onStep?.(n);return n;}});
  return driver;
});
// Stateful *derived cache*, local to a recorder/validator; no hidden authority or clock.
export const createCraneCueProvider = Object.freeze(task => {
  let driver=createCraneReplay(task),count=0,last=-1;
  return Object.freeze(({events,atMs,segmentStartMs=atMs,control})=>{
    if(control!=='lock') return task.cues;
    const stop=segmentStartMs;
    if(events.length<count||stop<driver.snapshot().targetMs||(count&&events[count-1]?.atMs!==last)||(events[count]&&events[count].atMs<driver.snapshot().atMs)){driver=createCraneReplay(task);count=0;last=-1;}
    const added=events.slice(count);driver.enqueue(added);count=events.length;last=events.at(-1)?.atMs??-1;
    let snap=driver.drainTo(stop);while(!snap.caughtUp)snap=driver.advance(0);
    return snap.state.cues;
  });
});

export const replayCraneTrack = Object.freeze((events,task,options={}) => {
  const failure=flags=>freeze({state:null,track:[],milestones:[],beats:[],valid:false,quality:.8,flags});
  if((options.fps!==undefined&&(!finite(options.fps)||options.fps<=0))||(options.untilMs!==undefined&&(!finite(options.untilMs)||options.untilMs<0||options.untilMs>task?.durationMs))||(options.stallMs!==undefined&&(!finite(options.stallMs)||options.stallMs<0)))return failure(['invalid_replay_options']);
  if(!task?.rules||!task.orders?.length||!finite(task.durationMs)||task.durationMs>PORT_DESIGN.tuning.recorder.maxAtMs)return failure(['invalid_task']);
  const checked=validatePortEvents(events,task,{cueProvider:createCraneCueProvider(task),submit:options.submit??{}});
  if(!checked.valid)return failure(checked.flags);
  if(events.some(e=>e.atMs>task.durationMs))return failure(['event_after_end']);
  const track=[],driver=createCraneReplay(task,{onStep:s=>{if(options.track!==false)track.push(pose(s));}});
  if(options.track!==false)track.push(pose(driver.snapshot().state));driver.enqueue(events);
  const h=task.rules.simulation.stepSeconds*1000,last=events.at(-1)?.atMs??0;
  // Include the containing tick when an event falls exactly on the stop boundary.
  const end=Math.max(options.untilMs??task.durationMs,(Math.floor(last/h+1e-9)+1)*h);
  let target=0,stalled=false,snap=driver.snapshot();
  const frame=1000/(options.fps??60);
  while(target<end) {
    let span=frame;
    if(!stalled&&finite(options.stallAtMs)&&target>=options.stallAtMs){span=options.stallMs;stalled=true;}
    target=Math.min(end,target+span);snap=driver.drainTo(target);
    while(!snap.caughtUp)snap=driver.advance(0);
  }
  const state=snap.state, required=task.orders.flatMap(o=>[o.id+'_lock',o.id+'_place']);
  const graded=qualityFromBeats(state.beats,{jobId:'lai_cau',required,design:PORT_DESIGN});
  const flags=unique([...state.flags,...graded.flags,...(state.phase!=='complete'?['incomplete']:[])]);
  const raw={quality:graded.quality,valid:flags.length===0,flags};
  const scored=scoreLog({validation:task.validation},{id:'lai_cau',group:'port',roles:['lai_cau'],makeTask:()=>task,
    minDurationS:t=>t.minimumDurationS,score:()=>raw},events,task);
  return freeze({state,track,milestones:state.milestones,beats:state.beats,valid:scored.valid??false,quality:scored.quality??.8,
    flags:unique(scored.flags??['invalid_log']),tick:snap.tick,caughtUp:snap.caughtUp&&snap.queued===0});
});

// Linear interpolation of continuous fields; discrete interlocks change at milestones,
// never halfway between ticks. G3f signal lookback and follow windows use this helper.
export const sampleCraneTrack = Object.freeze((replay,atMs) => {
  if(!finite(atMs)||!replay?.track?.length)throw TypeError('invalid_track_sample');
  const a=replay.track;let lo=0,hi=a.length-1;
  while(lo<hi){const m=Math.ceil((lo+hi)/2);if(a[m].atMs<=atMs)lo=m;else hi=m-1;}
  const p=a[lo],q=a[Math.min(lo+1,a.length-1)],f=q.atMs===p.atMs?0:clamp((atMs-p.atMs)/(q.atMs-p.atMs),0,1),out={...p,atMs};
  for(const k of ['x','y','z','vx','vy','vz','thetaX','thetaZ','omegaX','omegaZ','ropeM','yaw','trolleyX','gantryZ','vTrolley','vGantry','vHoist'])out[k]=p[k]+(q[k]-p[k])*f;
  for(const m of replay.milestones)if(m.atMs<=atMs){out.locked=m.locked;out.landed=m.landed;out.phase=m.phase;out.orderIndex=m.orderIndex;out.containerId=m.locked?m.containerId:null;out.containers=m.containers;}
  if(out.locked)out.containers=out.containers.map(b=>b.id===out.containerId?{...b,status:out.landed?'landed':'locked',position:[out.x,out.y-PORT_DESIGN.props.iso[b.size].H,out.z]}:b);
  return freeze(out);
});
