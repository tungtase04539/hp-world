// Dormant, pure harbour pilot job. G0/G2 retain all authority over money and ranks.
import { definePlugin, scoreLog } from '../../jobs_api.js';
import { freezeData } from '../../econ.js';
import { PORT_DESIGN } from './design.js';
import { portRandom, fixedStep, gradeBeat, qualityFromBeats, validatePortEvents } from './common.js';
import { initialPilotState, stepPilot, hullCorners, sweptHullClearance, pilotAngle } from './pilot_physics.js';

const fail = code => freezeData({ok:false,code});
const badScore = flag => freezeData({quality:.8,valid:false,flags:[flag]});
const finite = Number.isFinite;
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const canonical = v => v && typeof v==='object' ? Array.isArray(v) ? v.map(canonical)
  : Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])) : v;
const same = (a,b) => JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const thaw = v => structuredClone(v);
const roles = PORT_DESIGN.tuning.tasks.roles.hoa_tieu;
const telegraphs = ['astern','stop','slow','half','full'];
const rankNames = ['hoc_viec','tho','tho_ca','chu'];
const activeRank = rank => rank==='chu' ? 'tho_ca' : rank;
// Numeric conversions of D5's retained prose, not additional physics coefficients.
const swellSeconds = d => Number(d.props.props.pilot_boat.animate.bob.match(/,\s*([\d.]+)\s*s/)[1]);
const pushRadius = d => Number(d.jobs.hoa_tieu.groupPlay.roles.tau_keo.match(/([\d,]+)\s*m/)[1].replace(',','.'));
function vector(v, max) {
  if(v===undefined) return {x:0,z:0};
  if(!v||!finite(v.x)||!finite(v.z)) throw TypeError('invalid_weather');
  const m=Math.hypot(v.x,v.z), scale=m>max ? max/m : 1;
  return {x:v.x*scale,z:v.z*scale};
}
function context(ctx, design) {
  const row=ctx.jobsTable?.find?.(r=>r.id==='hoa_tieu');
  if(!row||!Array.isArray(row.shiftMinutes)||row.shiftMinutes.length!==2||row.shiftMinutes.some(v=>!finite(v)||v<=0)||row.shiftMinutes[1]<row.shiftMinutes[0]) throw TypeError('jobs_table_required');
  const gameHour=ctx.gameHour ?? 12;
  if(!finite(gameHour)||gameHour<0||gameHour>=24) throw TypeError('invalid_hour');
  const w=ctx.weather ?? {}, p=design.tuning.pilot;
  if(w.fog!==undefined&&typeof w.fog!=='boolean'&&(!finite(w.fog)||w.fog<0)) throw TypeError('invalid_weather');
  const fog=w.kind==='fog'||w.fog===true||(finite(w.fog)&&w.fog>0);
  const weather={kind:fog?'fog':w.kind ?? 'clear',current:vector(w.current,p.maxCurrentMs),wind:vector(w.wind,p.maxCurrentMs)};
  if(typeof weather.kind!=='string') throw TypeError('invalid_weather');
  const scenario=ctx.scenario ?? {};
  if(Object.keys(scenario).some(k=>!['vesselKind'].includes(k))) throw TypeError('invalid_scenario');
  const roleContext=thaw(ctx.roleContext ?? {kind:'npc'});
  if(!['npc','real'].includes(roleContext.kind)) throw TypeError('invalid_role_context');
  if(roleContext.kind==='real') {
    if(!Array.isArray(roleContext.shipTrack)||!roleContext.shipTrack.length||roleContext.shipTrack.length>design.tuning.recorder.maxEvents||
      roleContext.shipTrack.some((s,i)=>!s||!['atMs','x','z','yawRad'].every(k=>finite(s[k]))||s.atMs<0||(i&&s.atMs<=roleContext.shipTrack[i-1].atMs))) throw TypeError('invalid_ship_track');
  }
  const tugContext=thaw(ctx.tugContext ?? {kind:'npc'});
  if(!['npc','real'].includes(tugContext.kind)) throw TypeError('invalid_tug_context');
  if(tugContext.kind==='real'&&(!Array.isArray(tugContext.track)||!tugContext.track.length||tugContext.track.length>design.tuning.recorder.maxEvents||
    tugContext.track.some((s,i)=>!s||!finite(s.atMs)||s.atMs<0||!finite(s.force)||Math.abs(s.force)>1||(i&&s.atMs<=tugContext.track[i-1].atMs)))) throw TypeError('invalid_tug_track');
  // Anchor is descriptive injected data only. No local course is a surveyed route.
  return freezeData({gameHour,weather,scenario:thaw(scenario),shiftMinutes:[...row.shiftMinutes],roleContext,tugContext,anchor:thaw(ctx.anchor ?? null)});
}

function build(seed,rank,role,g,design) {
  if(!rankNames.includes(rank)||!roles.includes(role)) throw TypeError('invalid_rank_role');
  const rng=portRandom(seed), p=design.tuning.pilot, effectiveRank=activeRank(rank);
  if(effectiveRank!=='tho_ca'&&(g.weather.kind==='fog'||g.gameHour<6||g.gameHour>=18)) throw TypeError('pilot_weather_rank');
  const allowed=effectiveRank==='tho_ca' ? ['cargo_ship_98','feeder_120'] : ['cargo_ship_60'];
  const kind=g.scenario.vesselKind ?? allowed[Math.floor(rng()*allowed.length)];
  if(!allowed.includes(kind)) throw TypeError('vessel_rank');
  const dims=design.props.props[kind].dims, radius=pushRadius(design);
  const count=p.design.buoyCounts[0]+Math.floor(rng()*(p.design.buoyCounts[1]-p.design.buoyCounts[0]+1));
  const centreX=(rng()-.5)*design.tuning.tasks.approachDistanceM[0];
  const width=p.channelWidthM, endZ=(count+1)*p.buoySpacingM;
  const startNumber=2*(1+Math.floor(rng()*p.design.buoyCounts[1]));
  const vessel={kind,lengthM:dims.LOA,beamM:dims.beam,draftM:dims.draft,
    freeboardM:dims.freeboard,start:{x:centreX,z:0,yawRad:0}};
  const buoyRadius=design.props.props.buoy_port.dims.bodyDia/2;
  const buoys=Array.from({length:count},(_,i)=>{
    const side=i%2 ? 'stbd' : 'port', number=startNumber+i;
    return {id:'buoy_'+number,number,side,shape:side==='port'?'can':'cone',colour:side==='port'?'port.buoy_red':'port.buoy_green',radiusM:buoyRadius,
      position:{x:centreX+(side==='port'?-width/2:width/2),z:(i+1)*p.buoySpacingM},
      cueOffsetMs:((i+1)*p.buoySpacingM/p.telegraphTargetsMs[3]+p.speedResponseS)*1000,
      call:`Phao số ${number}, ${side==='port'?'đỏ, bên trái':'xanh, bên phải'}.`};
  });
  const channel={widthM:width,leftX:centreX-width/2,rightX:centreX+width/2,
    depthM:dims.draft+design.props.props.pilot_boat.dims.draft,
    route:[{x:centreX,z:0},...buoys.map(b=>({x:centreX,z:b.position.z})),{x:centreX,z:endZ}],
    polygon:[{x:centreX-width/2,z:-dims.LOA/2-p.buoySpacingM},{x:centreX+width/2,z:-dims.LOA/2-p.buoySpacingM},
      {x:centreX+width/2,z:endZ+dims.LOA/2+p.buoySpacingM},{x:centreX-width/2,z:endZ+dims.LOA/2+p.buoySpacingM}]};
  const quayLengthM=dims.LOA+2*dims.beam;
  const berth={position:{x:centreX+radius,z:endZ},yawRad:0,planeX:centreX+radius+dims.beam/2,
    minZ:endZ-quayLengthM/2,maxZ:endZ+quayLengthM/2,quayLengthM,
    radiusM:radius,approachM:dims.LOA};
  const standardDurationMs=(g.shiftMinutes[0]+Math.floor(rng()*(g.shiftMinutes[1]-g.shiftMinutes[0]+1)))*60000;
  const rideMs=p.speedResponseS*1000*(2+rng()); // D5 20–40s ride; derived from supplied response time.
  const periodMs=swellSeconds(design)*1000, leadMs=design.tuning.beats.hoa_tieu.board.bands.good.max.errorMs+design.tuning.recorder.sampleMinMs;
  const ladder={rideMs,periodMs,leadMs,firstPeakAtMs:rideMs+periodMs};
  // Keep every seeded course achievable within its real G0 shift. Reserve the
  // first-order acceleration/settling and lateral tug approach as well as travel;
  // a 9-buoy apprentice ride cannot be squeezed into a 4-minute deadline.
  const cruise=p.telegraphTargetsMs[effectiveRank==='hoc_viec'?3:4];
  const gentleSpeed=design.tuning.beats.hoa_tieu.berth.bands.perfect.max.speedMs/2;
  const traversalS=ladder.firstPeakAtMs/1000+endZ/cruise+
    p.speedResponseS*(1+Math.log(cruise/gentleSpeed))+radius/gentleSpeed+p.speedResponseS;
  const durationMs=role==='tau_keo'?standardDurationMs:Math.max(standardDurationMs,Math.ceil(traversalS/60)*60000);
  if(durationMs>g.shiftMinutes[1]*60000)throw TypeError('pilot_route_duration');
  const cues=[];
  for(let peak=ladder.firstPeakAtMs;peak<=durationMs;peak+=periodMs) cues.push({atMs:peak-leadMs,c:'board',id:'ladder'});
  const phrases=[
    ['Đã nhận lệnh, giữ luồng phao.','Đã nhận, cho tàu rời luồng.','Chưa quan sát, tăng hết máy.'],
    ['Đã thấy phao gọi, giữ đúng phía.','Bỏ qua phao gọi phía trước.','Đổi phía luồng ngay lập tức.'],
    ['Tàu kéo chờ lệnh, chuẩn bị cập cầu.','Tàu kéo rời vị trí, tăng tốc.','Chưa nhận lệnh, cập cầu ngay.']
  ];
  const radio=phrases.map((texts,i)=>{
    const shift=Math.floor(rng()*texts.length);
    const choices=texts.map((_,j)=>({id:`r${i}_${j}`,text:texts[(j+shift)%texts.length]}));
    return {id:'radio_'+i,prompt:['Báo nhận luồng.','Xác nhận phao gọi.','Báo chuẩn bị tàu kéo.'][i],choices,
      correct:choices.find((_,j)=>(j+shift)%texts.length===0).id};
  });
  // Work on the free side, opposite the starboard quay. The tug must not spawn
  // inside the concrete slab between the hull and the fenders.
  const orderCount=p.design.buoyCounts[1], side='port', normal=-1;
  const pushOrders=Array.from({length:orderCount},(_,i)=>({id:'push_'+i,side,
    cueAtMs:(i+1)*p.speedResponseS*1000,force:-normal*design.tuning.recorder.axisQuantum*(1+Math.floor(rng()/design.tuning.recorder.axisQuantum)),
    holdS:p.rudderFullTravelSeconds,radiusM:radius}));
  const controls=role==='tau_keo'
    ? {keys:[],axes:['tug_x','tug_z','force'],taps:{order:pushOrders.map(o=>o.id),finish:['shift']}}
    : {keys:effectiveRank==='hoc_viec'?[]:['helm_port','helm_stbd','tug_port','tug_stbd'],axes:effectiveRank==='hoc_viec'?[]:['rudder'],
      taps:{board:['ladder'],bridge:['handover'],radio:radio.flatMap(r=>r.choices.map(c=>c.id)),
        ...(effectiveRank==='hoc_viec'?{buoy:buoys.map(b=>b.id)}:{centre:['midships'],telegraph:telegraphs}),finish:['shift']}};
  if(role==='tau_keo') for(const o of pushOrders) cues.push({atMs:o.cueAtMs,c:'order',id:o.id},{atMs:o.cueAtMs,c:'force'});
  const minimumDurationS=Math.max(durationMs/1000*design.tuning.scoring.minimumStandardTimeFraction,
    role==='tau_keo' ? (orderCount+1)*p.speedResponseS : rideMs/1000+periodMs/1000+endZ/p.telegraphTargetsMs.at(-1)+p.speedResponseS);
  const requiredOperations=role==='tau_keo'?pushOrders.map(o=>o.id):['board',...radio.map(r=>r.id),
    ...buoys.map(b=>effectiveRank==='hoc_viec'?'call_'+b.id:b.id),'berth'];
  return freezeData({version:1,kind:'port_task',jobId:'hoa_tieu',role,seed,rank,effectiveRank,durationMs,minimumDurationS,
    generation:g,designVersion:design.version,controls,cues,requiredOperations,
    requiredMilestones:role==='tau_keo'?['contact','pushes','finish']:['pilot_boat','ladder','bridge','channel','tug_call','berth','finish'],
    vessel,channel,buoys,berth,ladder,radio,pushOrders,
    weather:g.weather,gameHour:g.gameHour,anchor:g.anchor,roleContext:g.roleContext,tugContext:g.tugContext,
    prediction:effectiveRank!=='tho_ca',radar:g.weather.kind==='fog'&&effectiveRank==='tho_ca',
    physics:thaw(p),simulation:thaw(design.tuning.simulation),tug:thaw(design.props.props.tug_24.dims),
    provenance:{route:'seeded task-local training course; NOT a surveyed world route',physics:'PORT_DESIGN.tuning.pilot',
      swell:'D5 pilot_boat.animate.bob',pushRadius:'D5 hoa_tieu.groupPlay.roles.tau_keo',standardTime:'G0 jobsTable rows'}});
}

export const makePilotRoleTask = Object.freeze((seed,role,ctx={}) => {
  try { const d=ctx.design ?? PORT_DESIGN; return build(seed,ctx.rank ?? 'hoc_viec',role,context(ctx,d),d); }
  catch(e) {return fail(e.message);}
});
function taskValid(task) {
  try {return task?.jobId==='hoa_tieu'&&same(task,build(task.seed,task.rank,task.role,task.generation,PORT_DESIGN));}
  catch {return false;}
}

// These cues are rebuilt from prior accepted actions. A radio response opens the
// following prompt; no submitted timestamp or quality is accepted as a cue.
export const pilotCueProvider = Object.freeze(task => Object.freeze(({events=[],control}) => {
  const result=task.cues.filter(c=>c.c===control);
  if(control==='bridge') {
    const board=events.find(e=>e.kind==='tap'&&e.payload.c==='board'&&
      Math.abs(e.atMs-(task.ladder.firstPeakAtMs+Math.round((e.atMs-task.ladder.firstPeakAtMs)/task.ladder.periodMs)*task.ladder.periodMs))<=PORT_DESIGN.tuning.beats.hoa_tieu.board.bands.good.max.errorMs);
    if(board) result.push({atMs:board.atMs,c:'bridge',id:'handover'});
  }
  const bridge=events.find(e=>e.kind==='tap'&&e.payload.c==='bridge');
  if(bridge&&control==='radio') {
    let atMs=bridge.atMs;
    for(const radio of task.radio) {
      for(const choice of radio.choices) result.push({atMs,c:'radio',id:choice.id});
      const response=events.find(e=>e.kind==='tap'&&e.payload.c==='radio'&&radio.choices.some(c=>c.id===e.payload.id));
      if(!response) break; atMs=response.atMs;
    }
  }
  if(bridge&&control==='buoy') for(const b of task.buoys) result.push({atMs:bridge.atMs+b.cueOffsetMs,c:'buoy',id:b.id});
  return freezeData(result);
}));

const withFlag=(s,flag)=>s.flags.includes(flag)?s:{...s,flags:[...s.flags,flag]};
const beat=(s,task,id,type,metrics,jobId='hoa_tieu')=>({...s,beats:[...s.beats,{id,...gradeBeat(jobId,type,metrics)}]});
function shipAt(task,atMs) {
  const track=task.roleContext.shipTrack;
  if(task.roleContext.kind!=='real') return {x:task.berth.position.x,z:task.berth.position.z,yawRad:0};
  const a=track.findLast(p=>p.atMs<=atMs) ?? track[0], b=track.find(p=>p.atMs>atMs) ?? a;
  const q=b.atMs===a.atMs?0:clamp((atMs-a.atMs)/(b.atMs-a.atMs),0,1);
  return {x:a.x+(b.x-a.x)*q,z:a.z+(b.z-a.z)*q,yawRad:pilotAngle(a.yawRad+pilotAngle(b.yawRad-a.yawRad)*q)};
}
export const pilotPushPoint = Object.freeze((task,state,order=task.pushOrders[state.orderIndex]) => {
  const ship=shipAt(task,state.atMs), normal=order?.side==='port'?-1:1;
  return freezeData({x:ship.x+normal*task.vessel.beamM/2*Math.cos(ship.yawRad),z:ship.z-normal*task.vessel.beamM/2*Math.sin(ship.yawRad),normal});
});
function initialRuntime(task) {
  const ship=initialPilotState(task), normal=task.pushOrders[0].side==='port'?-1:1;
  const roleShip=shipAt(task,0);
  return freezeData({atMs:0,phase:task.role==='tau_keo'?'tug':'pilot_boat',ship:task.role==='tau_keo'?{...ship,...roleShip}:ship,
    input:{rudder:0,helm:0,telegraph:1,tug:0,tug_x:0,tug_z:0,force:0},
    helmKeys:[],tugKeys:[],ladderIndex:0,boardFailures:0,bridgeAtMs:null,radioIndex:0,buoyAnswers:0,crossed:0,passed:0,
    clearances:task.buoys.map(()=>Infinity),beats:[],flags:[],finished:false,orderIndex:0,tugCalled:false,tugRequestedAtMs:null,
    tug:{x:roleShip.x+normal*(task.vessel.beamM/2+task.tug.LOA/2+2*task.berth.radiusM),z:roleShip.z,
      vx:0,vz:0,yawRad:normal<0?Math.PI/2:-Math.PI/2},
    forceSeconds:0,correctSeconds:0,appliedImpulse:0,totalImpulse:0,appliedForce:0});
}
function apply(s,e,task) {
  const {c,id,v}=e.payload, at=e.atMs;
  if(s.finished) return withFlag(s,'after_finish');
  if(e.kind==='ax') {
    if(task.role==='tau_keo') return {...s,input:{...s.input,[c]:v}};
    if(!['channel','tug','berth'].includes(s.phase)) return withFlag(s,'illegal_state');
    return {...s,input:{...s.input,rudder:v===0?s.input.rudder:v}}; // releasing the wheel holds its ordered angle
  }
  if(e.kind==='kd'||e.kind==='ku') {
    const down=e.kind==='kd', tug=c.startsWith('tug_');
    if(down&&(!['channel','tug','berth'].includes(s.phase)||(tug&&s.phase==='channel'))) return withFlag(s,'illegal_state');
    const key=tug?'tugKeys':'helmKeys', keys=down?[...s[key],c]:s[key].filter(k=>k!==c);
    const direction=(keys.some(k=>k.endsWith('stbd'))?1:0)-(keys.some(k=>k.endsWith('port'))?1:0);
    return {...s,[key]:keys,input:{...s.input,[tug?'tug':'helm']:direction},
      ...(tug&&down?{tugCalled:true,tugRequestedAtMs:s.tugRequestedAtMs??at}: {})};
  }
  if(e.kind!=='tap') return withFlag(s,'invalid_kind');
  if(c==='finish') {
    if(s.phase!=='complete'||at<task.minimumDurationS*1000) return withFlag(s,'early_finish');
    return {...s,finished:true};
  }
  if(task.role==='tau_keo') {
    const order=task.pushOrders[s.orderIndex];
    if(c!=='order'||!order||id!==order.id||at<order.cueAtMs) return withFlag(s,'cue_order');
    if(s.forceSeconds<order.holdS) return withFlag(s,'incomplete');
    s=beat(s,task,order.id,'push',{correct:s.correctSeconds>=order.holdS,followed:s.correctSeconds>=order.holdS},'tau_keo');
    const next=s.orderIndex+1;
    return {...s,orderIndex:next,phase:next===task.pushOrders.length?'complete':'tug',forceSeconds:0,correctSeconds:0,appliedImpulse:0};
  }
  if(c==='board') {
    if(s.phase!=='ladder') return withFlag(s,'cue_order');
    const target=task.ladder.firstPeakAtMs+s.ladderIndex*task.ladder.periodMs, errorMs=at-target;
    const b=gradeBeat('hoa_tieu','board',{errorMs});
    if(b.grade==='miss') return {...beat(s,task,'board_attempt_'+s.boardFailures,'board',{errorMs}),boardFailures:s.boardFailures+1,ladderIndex:s.ladderIndex+1};
    return {...beat(s,task,'board','board',{errorMs}),phase:'bridge'};
  }
  if(c==='bridge') {
    if(s.phase!=='bridge') return withFlag(s,'cue_order');
    return {...s,phase:'channel',bridgeAtMs:at};
  }
  if(c==='radio') {
    const radio=task.radio[s.radioIndex];
    if(s.bridgeAtMs===null||!radio||!radio.choices.some(choice=>choice.id===id)) return withFlag(s,'cue_order');
    return {...beat(s,task,radio.id,'radio',{correct:id===radio.correct,firstTry:true}),radioIndex:s.radioIndex+1};
  }
  if(c==='buoy') {
    const buoy=task.buoys[s.buoyAnswers];
    if(s.bridgeAtMs===null||!buoy||at<s.bridgeAtMs+buoy.cueOffsetMs) return withFlag(s,'cue_order');
    return {...beat(s,task,'call_'+buoy.id,'apprentice_buoy',{correct:id===buoy.id,elapsedMs:at-s.bridgeAtMs-buoy.cueOffsetMs}),buoyAnswers:s.buoyAnswers+1};
  }
  if(!['channel','tug','berth'].includes(s.phase)) return withFlag(s,'illegal_state');
  if(c==='centre') return {...s,input:{...s.input,rudder:0,helm:0}};
  if(c==='telegraph') return {...s,input:{...s.input,telegraph:telegraphs.indexOf(id)}};
  return withFlag(s,'invalid_control');
}

function npcInput(s,task) {
  const p=task.physics, distance=task.berth.position.z-s.ship.z, slow=p.telegraphTargetsMs[3];
  const stop=distance<=Math.max(0,s.ship.speedMs)*p.speedResponseS;
  const wantedYaw=Math.atan2(-(task.weather.current.x+task.weather.wind.x+(s.ship.x-task.vessel.start.x)/p.speedResponseS),slow);
  const rudder=clamp(pilotAngle(wantedYaw-s.ship.yawRad)/(p.nomotoTS*p.nomotoKPerS)/(p.design.rudderLimitDeg*Math.PI/180),-1,1);
  const ready=s.passed===task.buoys.length&&Math.abs(distance)<=task.vessel.beamM&&Math.abs(s.ship.speedMs)<=PORT_DESIGN.tuning.beats.hoa_tieu.berth.bands.perfect.max.speedMs;
  const gentle=PORT_DESIGN.tuning.beats.hoa_tieu.berth.bands.perfect.max.speedMs/2/(p.tugPushAccelerationMs2*p.speedResponseS);
  return {rudder,telegraph:stop?1:3,tug:ready?gentle:0};
}
function stepRole(s,dt,task) {
  const order=task.pushOrders[s.orderIndex], input=s.input, response=1-Math.exp(-dt/task.physics.speedResponseS);
  const speed=task.physics.telegraphTargetsMs[2];
  const vx=s.tug.vx+(input.tug_x*speed-s.tug.vx)*response, vz=s.tug.vz+(input.tug_z*speed-s.tug.vz)*response;
  const ship=shipAt(task,s.atMs), point=pilotPushPoint(task,s,order), normal=point.normal;
  const desiredYaw=pilotAngle(ship.yawRad-normal*Math.PI/2),maxTurn=task.physics.nomotoKPerS*task.physics.design.rudderLimitDeg*Math.PI/180*dt;
  const yawRad=pilotAngle(s.tug.yawRad+clamp(pilotAngle(desiredYaw-s.tug.yawRad),-maxTurn,maxTurn));
  const tug={...s.tug,x:s.tug.x+vx*dt,z:s.tug.z+vz*dt,vx,vz,yawRad};
  const bow={x:tug.x+Math.sin(tug.yawRad)*task.tug.LOA/2,z:tug.z+Math.cos(tug.yawRad)*task.tug.LOA/2};
  const distance=Math.hypot(bow.x-point.x,bow.z-point.z);
  const touching=order&&distance<=order.radiusM;
  const tugTask={...task,vessel:{lengthM:task.tug.LOA,beamM:task.tug.beam,draftM:task.tug.draft}};
  const clearance=sweptHullClearance({...s.tug},{...tug},tugTask);
  if(clearance.channelM<0||clearance.depthM<0) s=withFlag(s,'tug_grounding');
  if(normal*(bow.x-point.x)<-task.berth.radiusM&&Math.abs(bow.z-point.z)<task.vessel.lengthM/2+task.tug.beam/2) s=withFlag(s,'tug_hull_collision');
  const active=order&&s.atMs>=order.cueAtMs&&input.force!==0;
  const correct=active&&touching&&input.force===order.force;
  const appliedForce=touching?input.force:0,impulse=appliedForce*task.physics.tugPushAccelerationMs2*dt;
  return {...s,ship:{...s.ship,...ship},tug,forceSeconds:s.forceSeconds+(active&&touching?dt:0),correctSeconds:s.correctSeconds+(correct?dt:0),
    appliedForce,appliedImpulse:s.appliedImpulse+impulse,totalImpulse:s.totalImpulse+impulse};
}
function step(s,dt,task) {
  const atMs=s.atMs+dt*1000;
  s={...s,atMs};
  if(task.role==='tau_keo') return s.phase==='complete'?s:stepRole(s,dt,task);
  if(s.phase==='pilot_boat'&&atMs>=task.ladder.rideMs) s={...s,phase:'ladder'};
  if(s.phase==='ladder') {
    const peak=task.ladder.firstPeakAtMs+s.ladderIndex*task.ladder.periodMs;
    if(atMs>peak+PORT_DESIGN.tuning.beats.hoa_tieu.board.bands.good.max.errorMs) s={...s,ladderIndex:s.ladderIndex+1};
  }
  if(!['channel','tug','berth'].includes(s.phase)) return s;
  let input;
  let wheelCommand=null;
  if(task.effectiveRank==='hoc_viec') input=npcInput(s,task);
  else {
    const previousRudder=s.input.rudder;
    // Keyboard turns the whole [-1,+1] wheel strip in the supplied travel time;
    // the actual actuator still moves only 35 degrees in that same 3 seconds.
    const rudder=clamp(s.input.rudder+s.input.helm*(1-(-1))*dt/task.physics.rudderFullTravelSeconds,-1,1);
    s={...s,input:{...s.input,rudder}};
    wheelCommand=rudder*task.physics.design.rudderLimitDeg;
    const gentle=PORT_DESIGN.tuning.beats.hoa_tieu.berth.bands.perfect.max.speedMs/2/(task.physics.tugPushAccelerationMs2*task.physics.speedResponseS);
    const force=task.tugContext.kind==='real' ? (task.tugContext.track.findLast(v=>v.atMs<=atMs)?.force ?? 0)
      : s.input.tug*gentle;
    // Explicit controller/actuator ordering: the wheel reaches its new command
    // at the end of this tick; the actuator integrates the command held during
    // the tick. Recorded absolute wheel positions already apply before step().
    input={rudder:previousRudder,telegraph:s.input.telegraph,tug:['tug','berth'].includes(s.phase)?force:0};
  }
  if(input.tug!==0&&!s.tugCalled&&(task.effectiveRank==='hoc_viec'||task.tugContext.kind==='real'))s={...s,tugCalled:true,tugRequestedAtMs:atMs};
  const before=s.ship, physical=stepPilot(before,input,dt,task),ship=wheelCommand===null?physical:{...physical,commandRudderDeg:wheelCommand}, clear=sweptHullClearance(before,ship,task);
  s={...s,ship,clearances:s.clearances.map((v,i)=>Math.min(v,clear.buoys[i].clearanceM))};
  if(ship.grounded) s=withFlag(s,'grounding'); if(ship.collision) s=withFlag(s,'hull_collision'); if(ship.fault) s=withFlag(s,ship.fault);
  for(let i=0;i<task.buoys.length;i++) {
    const gate=task.buoys[i].position.z;
    if(before.z<gate&&ship.z>=gate) {
      if(i!==s.crossed) s=withFlag(s,'route_order');
      else s={...s,crossed:s.crossed+1};
      if(!clear.buoys[i].sideOkay) s=withFlag(s,'buoy_side');
    }
    if(i<s.crossed&&before.z>=gate&&ship.z<gate) s=withFlag(s,'reversed_route');
  }
  const corners=hullCorners(ship,task.vessel), stern=Math.min(...corners.map(v=>v.z));
  while(s.passed<task.buoys.length&&stern>task.buoys[s.passed].position.z) {
    const i=s.passed, b=task.buoys[i];
    if(i>=s.crossed) s=withFlag(s,'route_order');
    if(task.effectiveRank!=='hoc_viec') s=beat(s,task,b.id,'buoy',{inside:!ship.grounded,clearanceM:s.clearances[i]});
    s={...s,passed:i+1};
  }
  if(s.phase==='channel'&&task.berth.position.z-ship.z<=task.berth.approachM) s={...s,phase:'tug'};
  if(s.phase==='tug'&&s.tugCalled&&s.passed===task.buoys.length)s={...s,phase:'berth'};
  const maxX=Math.max(...corners.map(v=>v.x)), minZ=Math.min(...corners.map(v=>v.z)), maxZ=Math.max(...corners.map(v=>v.z));
  const alongQuay=maxZ>=task.berth.minZ&&minZ<=task.berth.maxZ;
  if(alongQuay&&maxX>=task.berth.planeX) {
    if(s.passed!==task.buoys.length||minZ<task.berth.minZ||maxZ>task.berth.maxZ) s=withFlag(s,'unsafe_berth');
    else {
      s=beat(s,task,'berth','berth',{speedMs:Math.hypot(ship.vx,ship.vz),yawDeg:pilotAngle(ship.yawRad-task.berth.yawRad)*180/Math.PI});
      s={...s,phase:'complete'};
    }
  }
  return s;
}

export const createPilotRuntime = Object.freeze(task => {
  if(!taskValid(task)) throw TypeError('task_substitution');
  return fixedStep({initialState:initialRuntime(task),applyInput:(s,e)=>apply(s,e,task),step:(s,dt)=>step(s,dt,task)});
});

function replayRaw(events,task,{fps=30,untilMs}={}) {
  if(task?.kind==='ca_tau_round') return badScore('group_round_task');
  if(!taskValid(task)) return badScore('task_substitution');
  const evidence=validatePortEvents(events,task,{cueProvider:pilotCueProvider(task)});
  if(!evidence.ok) return freezeData({quality:.8,valid:false,flags:evidence.flags});
  if(events.some(e=>e.atMs>task.durationMs)) return badScore('task_deadline');
  if(![20,30,60].includes(fps)) return badScore('invalid_fps');
  const sim=createPilotRuntime(task);
  sim.enqueue(events);
  const end=Math.max(untilMs ?? 0,(events.at(-1)?.atMs ?? 0)+task.simulation.stepSeconds*1000);
  // Every timed event remains outside the bounded accumulator until its own tick.
  for(let t=1000/fps;t<end;t+=1000/fps) sim.drainTo(t);
  sim.drainTo(end); while(!sim.snapshot().caughtUp) sim.advance(0);
  const {state:s,tick}=sim.snapshot(), jobId=task.role==='tau_keo'?'tau_keo':'hoa_tieu';
  const q=qualityFromBeats(s.beats,{jobId,required:task.requiredOperations});
  const flags=new Set([...q.flags,...s.flags]);
  if(!s.finished||s.phase!=='complete'||(task.role==='hoa_tieu'&&(!s.tugCalled||s.passed!==task.buoys.length||s.radioIndex!==task.radio.length))) flags.add('incomplete');
  return freezeData({...q,valid:q.valid&&flags.size===0,flags:[...flags],state:s,tick,beats:s.beats});
}
export const replayPilot = Object.freeze((events,task,opts={}) => {
  const result=replayRaw(events,task,opts);
  if(!opts.jobsTable) return result;
  const adjudicated=scoreLog(opts.jobsTable,{id:'hoa_tieu',group:'port',roles,
    makeTask:()=>task,score:()=>result,minDurationS:()=>task.minimumDurationS},events,task);
  return freezeData({...result,...adjudicated});
});

export const pilotPlugin = definePlugin({id:'hoa_tieu',group:'port',roles,
  makeRoleTask:makePilotRoleTask,
  makeTask:(seed,rank,ctx={})=>makePilotRoleTask(seed,ctx.role ?? 'hoa_tieu',{...ctx,rank}),
  minDurationS:task=>task?.minimumDurationS ?? 0,
  score:(events,task)=>{
    const r=replayRaw(events,task);
    return freezeData({quality:r.quality,valid:r.valid,flags:r.flags});
  }
});
