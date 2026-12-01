// D5 metres / fractional centimetres; all thermal coefficients come from G3a.
import { freezeData } from '../../econ.js';
import { fixedStep, gradeBeat } from './common.js';
import { PORT_DESIGN } from './design.js';
const F=freezeData, EPS=1e-9, TAU=2*Math.PI;
const w=PORT_DESIGN.tuning.weld, h=PORT_DESIGN.tuning.simulation.stepSeconds;
const maxLinkMs=PORT_DESIGN.tuning.recorder.throttledMinMs;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function union(ranges,a,b){
 if(b-a<EPS)return ranges;
 const out=[];let lo=a,hi=b;
 for(const [x,y] of ranges){if(y<lo-EPS)out.push([x,y]);else if(x>hi+EPS){out.push([lo,hi]);lo=x;hi=y;}else{lo=Math.min(x,lo);hi=Math.max(y,hi);}}
 out.push([lo,hi]);return out;
}
const length=r=>r.reduce((n,[a,b])=>n+b-a,0);
export const weldPoint=Object.freeze((task,index,cm,offsetCm=0,rotationRad=0)=>{
 const s=task.seams[index];
 if(s.kind==='pipe'){const a=cm/s.radiusCm+rotationRad;return F({x:.1+offsetCm/100,y:1.05+s.radiusCm/100*Math.cos(a),z:.9+s.radiusCm/100*Math.sin(a)});}
 return F({x:(cm-s.lengthCm/2)/100,y:s.kind==='overhead'?1.9:.85+.012,z:(s.kind==='overhead'?-1:1)*offsetCm/100});
});
export const initialWeldState=Object.freeze(task=>F({
 atMs:0,phase:task.role==='tho_phu'?'helper':'grind',seamIndex:0,arc:false,keys:{},heat:0,hotTicks:0,burned:false,
 rotationRad:0,torch:{x:0,y:0},speedMs:0,steady:true,plateOffsetMm:0,flags:[],beats:[],helperHits:[],
 seams:task.seams.map(s=>({grind:[],brush:[],grindClean:[],brushClean:[],struck:false,strikeOffsetMm:null,slag:0,coolAtMs:null,
 segments:Array.from({length:Math.ceil(s.lengthCm/(w.design.resultSegmentM*100))},()=>({ranges:[],offsetMm:0,speedErrorFraction:0,heatEnough:true,burned:false}))}))
}));
const flag=(s,c)=>s.flags.includes(c)?s:{...s,flags:[...s.flags,c]};
function seamComplete(s,task){
 const seam=task.seams[s.seamIndex], r=s.seams[s.seamIndex];
 return r.segments.every((v,i)=>length(v.ranges)>=Math.min(w.design.resultSegmentM*100,seam.lengthCm-i*w.design.resultSegmentM*100)-EPS);
}
function finishSeam(s,task){
 const index=s.seamIndex, seam=task.seams[index], r=s.seams[index], beats=[...s.beats];
 if(task.rank!=='hoc_viec'){
  const b=gradeBeat('tho_han','strike',{offsetMm:r.strikeOffsetMm});beats.push({id:`strike_${index}`,beat:'strike',grade:b.grade,complete:r.struck});
  r.segments.forEach((p,i)=>{
   const b=gradeBeat('tho_han','travel',p);beats.push({id:`travel_${index}_${i}`,beat:'travel',grade:p.burned?'miss':b.grade,complete:length(p.ranges)>=Math.min(10,seam.lengthCm-i*10)-EPS});
  });
  beats.push({id:`slag_${index}`,beat:'slag',grade:'good',complete:r.slag>=seam.slagTaps});
 }
 beats.push({id:`inspect_${index}`,beat:'inspect',grade:'good',complete:true});
 return {...s,beats,seamIndex:index+1,phase:index+1===task.seams.length?'done':'grind'};
}
export const applyWeldInput=Object.freeze((state,e,task)=>{
 let s={...state,keys:{...state.keys}};const p=e.payload;
 if(task.role==='tho_phu'){
  if(e.kind==='tap'&&p.c==='steady'){
   if(s.helperHits.some(b=>b.id===p.id))return F(flag(s,'duplicate_operation'));
   const cue=task.rhythm.find(b=>b.id===p.id);if(!cue)return F(flag(s,'invalid_id'));
   s.helperHits=[...s.helperHits,{id:p.id,atMs:e.atMs,perfect:Math.abs(e.atMs-cue.targetMs)<=task.rhythmWindowMs}];
  }else if(e.kind==='tap'&&p.c==='finish'){if(s.phase!=='helper')s=flag(s,'duplicate_operation');s.phase='done';}
  return F(s);
 }
 if(e.kind==='pt')return F({...s,torch:{...p}});
 const seam=task.seams[s.seamIndex],r=s.seams[s.seamIndex];
 if(!seam)return F(flag(s,'after_finish'));
 if(e.kind==='kd'||e.kind==='ku'){
  const down=e.kind==='kd';s.keys[p.c]=down;
  if(p.c==='arc'){
   if(down&&!['ready','travel'].includes(s.phase))return F(flag(s,'operation_order'));
   s.arc=down;
   if(down&&!r.struck){const offset=Math.hypot(s.torch.x,s.torch.y)*10;
    if(offset>6+EPS)return F(flag({...s,arc:false},'strike_missed'));
    s.seams=[...s.seams];s.seams[s.seamIndex]={...r,struck:true,strikeOffsetMm:offset};s.phase='travel';}
  }else if(down&&['grind','brush'].includes(p.c)&&s.phase!==p.c)return F(flag(s,'operation_order'));
  return F(s);
 }
 if(e.kind!=='tap'||p.c!=='action')return F(s);
 // Cooling is measured from recorded real milliseconds, including a deadline
 // inside a tick; the response cue/reaction gate remains G0's separate check.
 if(s.phase==='cool'&&e.atMs-r.coolAtMs>=6000-EPS)s.phase='slag';
 if(p.id==='grind_done'||p.id==='brush_done'){
  const part=p.id.split('_')[0];
  if(s.phase!==part||s.keys[part])return F(flag(s,'operation_order'));
  if(length(r[part])<seam.lengthCm-EPS)return F(flag(s,'incomplete'));
  const b=gradeBeat('tho_han','clean',{coverage:length(r[part+'Clean'])/seam.lengthCm});
  s.beats=[...s.beats,{id:`${part}_${s.seamIndex}`,beat:'clean',grade:b.grade,complete:true}];
  s.phase=part==='grind'?'brush':task.rank==='hoc_viec'?'inspect':'ready';
 }else if(p.id==='cool'){
  if(s.phase!=='travel'||s.arc||!seamComplete(s,task))return F(flag(s,'operation_order'));
  s.phase='cool';s.seams=[...s.seams];s.seams[s.seamIndex]={...r,coolAtMs:e.atMs};
 }else if(p.id==='slag'){
  if(s.phase!=='slag')return F(flag(s,'operation_order'));
  s.seams=[...s.seams];s.seams[s.seamIndex]={...r,slag:r.slag+1};if(r.slag+1===seam.slagTaps)s.phase='inspect';
 }else if(p.id==='inspect'){
  if(s.phase!=='inspect')return F(flag(s,'operation_order'));
  if(s.seamIndex===task.seams.length-1&&e.atMs<task.minimumMs)return F(flag(s,'too_short'));
  s=finishSeam(s,task);
 }
 return F(s);
});
function deposit(state,task,a,b,offset,speed){
 const seam=task.seams[state.seamIndex],old=state.seams[state.seamIndex];if(!seam||Math.abs(a-b)<EPS)return state;
 let s={...state,seams:[...state.seams]},r={...old};s.seams[s.seamIndex]=r;
 const ranges=[];
 if(seam.kind==='pipe'){
  const L=seam.lengthCm;let lo=Math.min(a,b),hi=Math.max(a,b);
  while(lo<hi-EPS){const base=Math.floor(lo/L)*L,end=Math.min(hi,base+L);ranges.push([lo-base,end-base]);lo=end;}
 }else ranges.push([clamp(Math.min(a,b),0,seam.lengthCm),clamp(Math.max(a,b),0,seam.lengthCm)]);
 const part=state.phase;
 if(['grind','brush'].includes(part)&&state.keys[part]){
  for(const [lo,hi]of ranges){r[part]=union(r[part],lo,hi);if(offset<=w.design.apprenticeBandMm+EPS)r[part+'Clean']=union(r[part+'Clean'],lo,hi);}
 }else if(part==='travel'&&state.arc){
  r.segments=[...r.segments];
  for(const [lo,hi]of ranges)for(let i=Math.floor(lo/10);i<Math.ceil((hi-EPS)/10);i++){
   if(!r.segments[i])continue;const old=r.segments[i];
   r.segments[i]={ranges:union(old.ranges,Math.max(lo,i*10),Math.min(hi,(i+1)*10)),offsetMm:Math.max(old.offsetMm,offset),
    speedErrorFraction:Math.max(old.speedErrorFraction,Math.abs(speed-w.targetSpeedMs)/w.targetSpeedMs),
    lastWeldAtMs:state.atMs,heatEnough:old.heatEnough&&state.heat>=w.heatEnough[0]-EPS&&state.heat<=w.heatEnough[1]+EPS,burned:old.burned||state.hotTicks>w.design.burnThroughS/h+EPS};
  }
 }
 return s;
}
// One reducer substep. Production drivers below exclusively use G3a fixedStep.
export const stepWeld=Object.freeze((state,motion={},dt,task)=>{
 if(!Number.isFinite(dt)||dt<=0)return state;dt=Math.min(dt,PORT_DESIGN.tuning.simulation.maxBacklogSeconds);
 let s={...state,atMs:state.atMs+dt*1000};
 if(task.role==='tho_phu'||s.phase==='done')return F(s);
 const seam=task.seams[s.seamIndex];if(!seam)return F(s);
 const rate=seam.kind==='pipe'?(s.keys.rotate_r?1:0)-(s.keys.rotate_l?1:0):0;
 const rotation=rate*w.targetSpeedMs/(seam.radiusCm/100||1)*dt;
 s.rotationRad+=rotation;
 s.steady=!(task.steadyWindows?.length)||task.steadyWindows.some(([a,b])=>s.atMs>=a&&s.atMs<=b);
 s.plateOffsetMm=s.steady?0:w.design.bandMm*Math.sin(s.atMs/1000*w.targetSpeedMs/w.design.resultSegmentM*TAU);
 const from=motion.from??state.torch,to=motion.to??state.torch;
 s.torch={...to};
 const dx=motion.valid?to.x-from.x:0,dy=motion.valid?to.y-from.y:0;
 const speed=Math.hypot(dx/100+rotation*(seam.radiusCm??0)/100,dy/100)/dt;
 s.speedMs=speed;
 s.heat=clamp(state.heat+dt*(w.heatArcPerS*(s.arc?1:0)-w.heatCoolingPerS*state.heat-w.heatTravelPerM*speed),0,w.heatMax);
 s.hotTicks=s.heat>w.overheatAbove?state.hotTicks+dt/h:0;
 s.burned=state.burned||s.hotTicks>w.design.burnThroughS/h+EPS;
 if(s.arc&&s.hotTicks>w.design.burnThroughS/h+EPS){
  const cm=s.torch.x+s.rotationRad*(seam.radiusCm??0),local=seam.kind==='pipe'?((cm%seam.lengthCm)+seam.lengthCm)%seam.lengthCm:clamp(cm,0,seam.lengthCm-EPS);
  const index=Math.floor(local/(w.design.resultSegmentM*100)),r=s.seams[s.seamIndex];
  s.seams=[...s.seams];s.seams[s.seamIndex]={...r,segments:r.segments.map((p,i)=>i===index?{...p,burned:true,heatEnough:false,lastWeldAtMs:s.atMs}:p)};
 }
 if(motion.problem&&(s.arc||s.keys.grind||s.keys.brush))s=flag(s,motion.problem);
 if(motion.valid||rate){
  const a=from.x+state.rotationRad*(seam.radiusCm??0),b=(motion.valid?to.x:from.x)+s.rotationRad*(seam.radiusCm??0);
  s=deposit(s,task,a,b,Math.max(Math.abs(from.y),Math.abs(to.y))*10+Math.abs(s.plateOffsetMm),speed);
 }
 const r=s.seams[s.seamIndex];
 if(s.phase==='cool'&&s.atMs-r.coolAtMs>=6*1000-EPS)s.phase='slag';
 return F(s);
});
function motionAt(points,atMs,cuts=[]){
 let lo=0,hi=points.length;
 while(lo<hi){const m=(lo+hi)>>1;if(points[m].atMs<=atMs+EPS)lo=m+1;else hi=m;}
 const a=points[lo-1],b=points[lo];
 if(!a)return {point:points[0]?.payload??{x:0,y:0},valid:false};
 if(!b)return {point:a.payload,valid:false};
 const gap=b.atMs-a.atMs,rawGap=(b.rawAtMs??b.atMs)-(a.rawAtMs??a.atMs),dist=Math.hypot(b.payload.x-a.payload.x,b.payload.y-a.payload.y);
 const cut=cuts.some(t=>t>a.atMs&&t<b.atMs);
 const valid=!cut&&rawGap<=maxLinkMs+EPS&&dist<=w.design.resultSegmentM*100+EPS;
 const t=valid?clamp((atMs-a.atMs)/gap,0,1):0;
 return {point:{x:a.payload.x+(b.payload.x-a.payload.x)*t,y:a.payload.y+(b.payload.y-a.payload.y)*t},valid,
 problem:valid||cut||dist<EPS?null:dist>w.design.resultSegmentM*100+EPS?'teleported_path':'path_gap'};
}
export const createWeldReplay=Object.freeze(task=>{
 const points=[],cuts=[];let lastPoint=null;
 const driver=fixedStep({initialState:initialWeldState(task),applyInput:(s,e)=>applyWeldInput(s,e,task),
  step:(s,dt,tick)=>{
   const a=motionAt(points,tick*h*1000,cuts),b=motionAt(points,(tick+1)*h*1000,cuts);
   return stepWeld(s,{from:a.point,to:b.point,valid:a.valid,problem:a.problem},dt,task);
  }});
 const enqueue=events=>{driver.enqueue(events);for(const e of events){
  // Inputs act at their containing tick, exactly as published by G3a. Keep raw
  // times separately so quantization never widens the 400ms evidence limit.
  const atMs=Math.floor(e.atMs/(h*1000)+EPS)*h*1000;
  if(e.kind==='pt'){points.push({atMs,rawAtMs:e.atMs,payload:e.payload});lastPoint=e.payload;}
  // A recorded press resumes at the last recorded torch position. The common
  // recorder deliberately suppresses unchanged pt samples; this stationary knot
  // makes pause/resume independent of off-arc pointer jitter. It adds no distance
  // and retains both the time/length link limits and release cuts.
  if((e.kind==='kd'||e.kind==='ku')&&lastPoint&&['arc','grind','brush'].includes(e.payload.c))points.push({atMs,rawAtMs:e.atMs,payload:lastPoint});
  if(e.kind==='ku'&&['arc','grind','brush'].includes(e.payload.c))cuts.push(atMs);
 }};
 return Object.freeze({enqueue:Object.freeze(enqueue),advanceTo:Object.freeze(atMs=>driver.drainTo(atMs)),snapshot:driver.snapshot});
});
export const replayWeld=Object.freeze((events,task,{fps=60,endMs}={})=>{
 const driver=createWeldReplay(task);driver.enqueue(events);
 const stop=Math.ceil((endMs??((events.at(-1)?.atMs??0)+h*1000))/(h*1000))*h*1000;
 if(!Number.isFinite(stop)||stop<0||stop>task.durationMs+maxLinkMs)throw RangeError('invalid_timeline');
 const frame=1000/(Number.isFinite(fps)&&fps>0?fps:60);
 let t=0,snap=driver.snapshot();
 while(t<stop-EPS){t=Math.min(stop,t+frame);snap=driver.advanceTo(t);while(!snap.caughtUp)snap=driver.advanceTo(t);}
 return F({...snap.state,tick:snap.tick,pending:snap.queued});
});
