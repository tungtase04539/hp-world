// NQCOLLIDE1: repeatable movement/reachability audit, without constructing the city.
// node tools/qa/nqcampus/collision_audit.mjs --base-root <pinned checkout> --out <report.json> --frames [--require-safe]
// The graph is static: moving NPCs/traffic and seasonal props are not obstructions.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {setup, buildNav, zoneOf, pointIn} from './cam_audit.mjs';
import {removalWitness,standableCensus} from './collision_certificate.mjs';
import {zeroMarginStairSweep,stairSurfaces,stairGroupId,underStairGroundProof,stairShellBands} from './collision_stairs.mjs';
export {zeroMarginStairSweep};
export {removalWitness,standableCensus};
import {drumPose} from '../../../js/lm/thptnq_r1_pose.js';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const url = (root, name) => pathToFileURL(path.join(root, name)).href;
const sha = data => createHash('sha256').update(data).digest('hex');
const pos = p => ({x:p.x, y:p.y, z:p.z});

// NQCOLLIDE2: A/B capture must replace the movement and exit hooks as well as
// the collision data. Serving only campus/footprints would measure a hybrid.
import {COLLISION_RUNTIME_FILES,MERGE_RUNTIME_FILES,COLLISION_SCHEMA,packagedReceiptMatches} from './collision_manifest.mjs';
export {COLLISION_RUNTIME_FILES};

// Execute the unchanged production functions, including substeps, slide, idle
// collision, the post-collision speed cap and vertical grounding. Only external
// actors/audio/animation are stubbed. This catches a recovery that looks safe
// when pushOutBelow alone is called but gets cancelled by the actual frame loop.
export function movementHost(ctx) {
  const source = fs.readFileSync(path.join(ctx.root,'js/main.js'),'utf8');
  const worldSource = fs.readFileSync(path.join(ctx.root,'js/world.js'),'utf8');
  const cut = (s,a,b) => {const i=s.indexOf(a),j=s.indexOf(b,i);if(i<0||j<=i)throw Error('movement source seam changed: '+a);return s.slice(i,j);};
  const solidCode = cut(worldSource,'  const _lmSolids = [];','  { const _rc = world.resolveCollisions;');
  const solid = new Function(solidCode+'\nreturn {lmSolid,lmPush};')();
  for(const s of ctx.b.pend.solids)solid.lmSolid(s.ring,'thptnq');
  const circles = ctx.b.pend.colliders.map(([x,z,r])=>({x,z,r}));
  for(const [,x,z] of ctx.b.pend.plants)circles.push({x,z,r:.55});
  const circleCode = cut(worldSource,'  world.resolveCollisions = (p, pr = 0.45) => {','  // Ô trống cho vật bán kính r?');
  const w = {};
  new Function('world','colliders','let colIdx=null;const _fabCollide=null,colKey=(x,z)=>`${Math.floor(x/48)},${Math.floor(z/48)}`;\n'+circleCode)(w,circles);
  ctx.world.resolveCollisions = (p,r=.45) => {w.resolveCollisions(p,r);solid.lmPush(p,r);};
  const resolver = cut(source,'const onHighDeck =','let _vehRefY =');
  const player = cut(source,'const WALK = 3.0','// ============ Lên / xuống phương tiện');
  const make = new Function('world','surfaceY','groundHeight','THREE',`
    const _trafficRef=null,pushOutNPCs=()=>{},consumeJump=()=>false,audio={event(){}},
      WORLD_BOUNDS={minX:-10000,maxX:10000,minZ:-10000,maxZ:10000},
      wrapPI=a=>Math.atan2(Math.sin(a),Math.cos(a)),
      input={forward:0,right:0,run:false},cam={yaw:0},
      _fwd=new THREE.Vector3(),_rgt=new THREE.Vector3(),
      pState={pos:new THREE.Vector3(),yaw:0,vy:0,onGround:true},
      player={group:{position:new THREE.Vector3(),rotation:{x:0,y:0,z:0}},animate(){}};
    ${resolver}\n${player}
    return {pState,input,cam,update:updatePlayerOnFoot,resolveAll,tryMove};
  `);
  const host = make(ctx.world,ctx.surfaceY,()=>2,ctx.THREE);
  return {
    ...host,
    place(p){host.pState.pos.set(p.x,p.y,p.z);host.pState.vy=0;host.pState.onGround=true;},
    walk(dx,dz,seconds=1,run=false){host.input.forward=Math.hypot(dx,dz)>0?1:0;host.input.run=run;host.cam.yaw=Math.atan2(-dx,-dz);for(let i=0;i<Math.round(seconds*60);i++)host.update(1/60,i/60);return pos(host.pState.pos);},
    sourceSha:{resolver:sha(resolver),player:sha(player),solids:sha(solidCode),circles:sha(circleCode)},
  };
}

export function floorTwoSamples(ctx) {
  const rows=[];
  for(const id of ['D7','D8']){
    const f=ctx.b.info.campus.features.find(f=>f.id===id+'_arcade'),q=ctx.E[id];
    const [a,b]=f.face,dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),u=[dx/L,dz/L],n=[-u[1],u[0]];
    // Six different ordinary wall/door bays, omitting actual stair entrances.
    const bays=id==='D7'?[0,1,3,4,7,10]:[1,2,4,7,9,11];
    for(const bay of bays){const t=(bay+.5)*L/q.bays,x=a[0]+u[0]*t-n[0]*(q.verandaDepth-.75),z=a[1]+u[1]*t-n[1]*(q.verandaDepth-.75);
      rows.push({id:id+'_'+bay,block:id,bay,start:{x,z,y:2+q.upperFloor+.08},direction:{x:-n[0],z:-n[1]},wall:{a:a.map((v,i)=>v-n[i]*q.verandaDepth),n}});
    }
  }
  return rows;
}

export async function prepare(root=ROOT) {
  const ctx=await setup(root),fp=await import(url(root,'js/footprints.js'));
  const volume=fp.playerVolumeIndex?.(ctx.world),host=movementHost(ctx);
  const playerBlocked=(x,z,y,r)=>!!volume?.hits({x,z,y},r).length;
  return {ctx,host,volume,playerBlocked};
}

export async function anchorRows(ctx) {
  const site=ctx.SITE,rows=[];
  const add=(id,p,kind='anchor')=>{if(p&&Number.isFinite(p.x)&&Number.isFinite(p.z))rows.push({id,kind,...p,y:p.y??ctx.surfaceY(p.x,p.z,2.5)});};
  add('gate',site.gate);add('sideGate',site.sideGate);add('yard',site.yard.centre);
  // SITE.stage.y is height above grade, unlike the absolute L2 anchor height.
  add('stage',{...site.stage,y:ctx.surfaceY(site.stage.x,site.stage.z,site.groundY+1.2)});
  for(const p of site.gateWalkways){add(p.id,p);add(p.id+'_inner',p.inner);}
  add('d1',site.d1,'door');for(const [id,p]of Object.entries(site.doors))add(id,p,'door');
  for(const id of ['flagpole','photo','board','plant'])add(id,site[id],'interaction');
  for(const p of site.stalls)add(p.id,p,'interaction');
  const {drumPose}=await import(url(ctx.root,'js/lm/thptnq_r1_pose.js'));
  const {NQ_PLAN}=await import(url(ctx.root,'js/lm/thptnq_plan.js'));
  const {yardTeacherSpot}=await import(url(ctx.root,'js/nq/yard/acts.js'));
  add('drum',drumPose(NQ_PLAN).standPoint,'interaction');
  const teacher=yardTeacherSpot(site,(x,z)=>ctx.surfaceY(x,z,2.5));
  add('teacher',{...teacher,yaw:teacher.yaw*180/Math.PI},'interaction');
  return rows;
}

export function pointStatus(ctx,nav,p,playerBlocked=()=>false) {
  const y=p.y??ctx.surfaceY(p.x,p.z,2.5),blocked=(!nav.highDeck(p.x,p.z,y)&&ctx.block(p.x,p.z,.44))||playerBlocked(p.x,p.z,y,.44);
  const i=Math.round((p.x-nav.x0)/nav.step),j=Math.round((p.z-nav.z0)/nav.step);
  let distance=Infinity,node=null;
  for(let di=-2;di<=2;di++)for(let dj=-2;dj<=2;dj++){
    const [x,z]=nav.at(i+di,j+dj),s=ctx.surfaceY(x,z,y),n=nav.nodes.get(nav.key(i+di,j+dj,s));
    if(!n||Math.abs(s-y)>.3)continue;
    const d=Math.hypot(x-p.x,z-p.z);if(d<distance){distance=d;node=n.k;}
  }
  return {y,blocked,reachable:!blocked&&distance<=nav.step*Math.SQRT2,nearestDistance:Number.isFinite(distance)?distance:null,node};
}

export function returnableKeys(nav) {
  const incoming=new Map(nav.list.map(n=>[n.k,[]]));
  for(const n of nav.list)for(const k of n.nb)incoming.get(k)?.push(n.k);
  const queue=nav.list.filter(n=>n.from===null).map(n=>n.k),seen=new Set(queue);
  for(let i=0;i<queue.length;i++)for(const k of incoming.get(queue[i])||[])if(!seen.has(k)){seen.add(k);queue.push(k);}
  return seen;
}

export function movementChecks(prepared,nav) {
  const {ctx,host,volume}=prepared,floorTwo=[],saved=[],underStairs=[];
  for(const q of floorTwoSamples(ctx)){
    host.place(q.start);const end=host.walk(q.direction.x,q.direction.z,3);
    const signed=(end.x-q.wall.a[0])*q.wall.n[0]+(end.z-q.wall.a[1])*q.wall.n[1];
    floorTwo.push({...q,end,seconds:3,frames:180,entered:signed<-.2});
    const inside={x:q.start.x+q.direction.x*3,y:q.start.y,z:q.start.z+q.direction.z*3};
    host.place(inside);const idle=host.walk(0,0,6);
    saved.push({id:q.id,start:inside,end:idle,moved:Math.hypot(idle.x-inside.x,idle.z-inside.z),stillBlocked:volume?volume.hits(idle).length>0:null,
      endZone:zoneOf(ctx,idle.x,idle.z,idle.y),mainComponent:nav?pointStatus(ctx,nav,idle,prepared.playerBlocked).reachable:null});
  }
  for(const id of ['S2_lower','S2_upper','S8_lower','S8_upper','S9_lower','S9_upper','D9']){
    const t=ctx.b.pend.terraces.find(t=>t.id===id);if(!t)continue;
    const f=t.frame,c=Math.cos(f.th),sn=Math.sin(f.th),u=(t.u0+t.u1)/2;
    const r=t.rows.find(r=>r.y>2.5&&r.y<3.2)??t.rows[0];
    const d=(r.d0+r.d1)/2,p={x:f.ox+u*c+d*sn,z:f.oz-u*sn+d*c,y:2.08};
    host.place(p);const end=host.walk(0,0,.25);
    underStairs.push({id,start:p,slabY:r.y,clearance:r.y-.16-p.y,requiresGuard:r.y-.16-p.y<1.9,end,popped:end.y>p.y+.3,remainingUnder:Math.hypot(end.x-p.x,end.z-p.z)<.05});
  }
  return {floorTwo,saved,underStairs,sourceSha:host.sourceSha};
}

// NQCOLLIDE2: a recovery certificate must inspect the FIRST production frame.
// Six seconds of idle updates can conceal both a capped push-out and a pop-up.
// Callback checks are deliberately independent of the runtime rescue algorithm.
export function atomicRecovery(host,start,{blocked=()=>false,reachable=()=>false,returnable=()=>false}={}) {
  const startBlocked=!!blocked(start);host.place(start);const end=host.walk(0,0,1/60);
  const sameFloor=Math.abs(end.y-start.y)<=.1+1e-7,stillBlocked=!!blocked(end),mainComponent=!!reachable(end),canReturn=!!returnable(end);
  return {start:pos(start),end,moved:Math.hypot(end.x-start.x,end.z-start.z),frames:1,startBlocked,sameFloor,stillBlocked,mainComponent,canReturn,
    pass:sameFloor&&!stillBlocked&&mainComponent&&canReturn};
}

// Real-frame steering: only the initial pose is placed. Every subsequent point
// is reached through updatePlayerOnFoot, including slide, cap and grounding.
export function followMovementRoute(host,points,{secondsPerLeg=15,dt=1/60,tolerance=.08}={}) {
  if(points.length<2)throw Error('route requires at least two poses');
  host.place(points[0]);const trace=[pos(host.pState.pos)],legs=[];let time=0,maxFrameDistance=0;
  for(const target of points.slice(1)){
    let frames=0;
    while(Math.hypot(target.x-host.pState.pos.x,target.z-host.pState.pos.z)>tolerance&&frames<Math.ceil(secondsPerLeg/dt)){
      const before=pos(host.pState.pos),dx=target.x-before.x,dz=target.z-before.z;
      host.cam.yaw=Math.atan2(-dx,-dz);host.input.forward=1;host.input.right=0;host.input.run=false;
      host.update(dt,time);time+=dt;frames++;
      const after=pos(host.pState.pos);maxFrameDistance=Math.max(maxFrameDistance,Math.hypot(after.x-before.x,after.z-before.z));trace.push(after);
    }
    const end=pos(host.pState.pos),reached=Math.hypot(end.x-target.x,end.z-target.z)<=tolerance&&Math.abs(end.y-target.y)<=.25;
    legs.push({target,end,frames,reached});if(!reached)break;
  }
  host.input.forward=0;
  return {start:points[0],end:pos(host.pState.pos),legs,frames:trace.length-1,maxFrameDistance,traceSha:sha(JSON.stringify(trace)),
    pass:legs.length===points.length-1&&legs.every(q=>q.reached)&&maxFrameDistance<=.06};
}

export function stairRoutes(ctx) {
  const rows=[];
  for(const id of ['S2','S8','S9']){
    const a=ctx.b.pend.terraces.find(t=>t.id===id+'_lower'),b=ctx.b.pend.terraces.find(t=>t.id===id+'_upper');
    if(!a||!b)continue;
    const at=(t,d,y)=>{const f=t.frame,u=(t.u0+t.u1)/2,c=Math.cos(f.th),s=Math.sin(f.th);return {x:f.ox+u*c+d*s,z:f.oz-u*s+d*c,y};};
    const lo=a.rows[0].d0,hi=a.rows.at(-1).d1,ul=b.rows[0].d0,uh=b.rows.at(-1).d1,half=a.rows.at(-1).y,top=b.rows.at(-1).y;
    const up=[at(a,lo-.8,2.08),at(a,lo+.15,a.rows[0].y),at(a,hi-.15,half),at(a,hi+.5,half),at(b,ul-.5,half),at(b,ul+.15,b.rows[0].y),at(b,uh-.15,top),at(b,uh+.8,top)];
    rows.push({id:id+'_up',points:up},{id:id+'_down',points:up.slice().reverse()});
  }
  return rows;
}

// No campus-specific callbacks are allowed in these controls. The harness
// executes the same production functions at three non-campus coordinates,
// exercising ordinary street, raised deck and low-slab collision behaviour.
export async function nonCampusTrace(root=ROOT) {
  const {THREE}=await setup(root),fp=await import(url(root,'js/footprints.js'));
  const cases=[{id:'street',x:100,z:100,y:2.08},{id:'raised_deck',x:600,z:-900,y:12},{id:'low_slab',x:-600,z:600,y:2.08}];
  return cases.map(q=>{
    const decks={terraces:[],yAt:(x)=>q.id==='low_slab'&&x>q.x+1?2.6:q.y,crossesParapet:(x,z,nx)=>nx>q.x+3,pushOutBelow(){}};
    const world={decks},ctx={root,THREE,world,surfaceY:(x,z)=>decks.yAt(x,z),b:{pend:{solids:[{ring:[[q.x+2,q.z-1],[q.x+2.2,q.z-1],[q.x+2.2,q.z+1],[q.x+2,q.z+1]]}],colliders:[],plants:[]}}};
    if(fp.playerVolumeIndex)world.landmarkCollision=fp.playerVolumeIndex(world);
    if(fp.campusEdgeSlide)world.campusEdgeSlide=fp.campusEdgeSlide(world); // NQCOLLIDE8: exercise the installed helper outside its scope too.
    const h=movementHost(ctx);h.place(q);const trace=[];
    for(const [dx,dz,frames]of [[1,0,90],[0,1,60],[-1,0,90],[0,-1,60],[0,0,20]]){
      h.cam.yaw=Math.atan2(-dx,-dz);h.input.forward=dx||dz?1:0;
      for(let i=0;i<frames;i++){h.update(1/60,i/60);trace.push({...pos(h.pState.pos),vy:h.pState.vy,onGround:h.pState.onGround,yaw:h.pState.yaw});}
    }
    return {id:q.id,frames:trace.length,sha256:sha(JSON.stringify(trace)),trace};
  });
}

// NQCOLLIDE3: only coordinate-level witnesses from the base geometry can
// discharge an allowed removal (owner decision 18/11). Raw counts stay visible.
export function safetyGate(report) {
  const failures=[];
  const fail=(code,count,details)=>{if(count)failures.push({code,count,...(details?{details}:{})});};
  fail('protected_nodes_removed',report.protectedRemoved,Object.entries(report.zones??{}).filter(([,r])=>r.protected&&r.removed).map(([zone,r])=>({zone,removed:r.removed})));
  fail('disconnected_nodes',report.newlyDisconnectedNodes,report.newlyDisconnectedComponents);
  fail('one_way_traps',(report.returnToGate?.branchCannotReturn??report.returnToGate?.newCannotReturn)?.length);
  fail('interaction_front_nodes_removed',(report.anchors??[]).reduce((n,a)=>n+a.frontRemoved,0));
  fail('upper_walls_crossed',(report.movement?.branch?.floorTwo??[]).filter(q=>q.entered).length);
  const proof=report.frameProof;
  if(!proof)failures.push({code:'missing_frame_proof',count:1});
  else {
    fail('atomic_rescue_failed',proof.branch.recovery.filter(q=>!q.pass).length,proof.branch.recovery.filter(q=>!q.pass).map(q=>({id:q.id,start:q.start,end:q.end,mainComponent:q.mainComponent,sameFloor:q.sameFloor})));
    fail('stair_route_failed',proof.branch.stairs.filter(q=>!q.pass).length,proof.branch.stairs.filter(q=>!q.pass).map(q=>q.id));
    fail('outside_trace_changed',proof.nonCampus.filter(q=>!q.identical).length);
    const tested=new Set(proof.branch.recovery.filter(q=>q.startBlocked&&q.frames===1).map(q=>JSON.stringify(q.start)));
    const needed=report.schema>=3?60:20;
    if(tested.size<needed)failures.push({code:'insufficient_rescue_samples',count:needed-tested.size});
    const stairs=new Set(proof.branch.stairs.map(q=>q.id));
    for(const id of ['S2_up','S2_down','S8_up','S8_down','S9_up','S9_down'])if(!stairs.has(id))failures.push({code:'missing_stair_route',count:1,details:id});
    if(new Set(proof.nonCampus.filter(q=>q.frames>0).map(q=>q.id)).size!==3)failures.push({code:'missing_outside_traces',count:1});
    for(const requirement of proof.notDone??[])failures.push({code:'proof_not_done',count:1,details:requirement});
  }
  if(report.schema>=3){
    if(!report.nativeProof?.pass)fail('native_tour_incomplete',1,report.nativeProof?.failures);
    fail('under_stair_popped',(report.movement?.branch?.underStairs??[]).filter(q=>q.requiresGuard&&(q.popped||q.remainingUnder)).length);
    if(new Set((report.movement?.branch?.floorTwo??[]).map(q=>q.id)).size!==12)fail('upper_wall_samples_incomplete',1);
    fail('standable_islands',report.standable?.disconnected?.length??1);
    fail('unsafe_baked_point',report.safePoints?.failed?.length??1);
    if(!report.safePoints?.count)fail('missing_safe_points',1);
    if(!report.geometryUnchanged)fail('geometry_changed',1);
    fail('unreachable_anchor',(report.anchors??[]).filter(a=>!a.branch.reachable&&!(a.id==='flagpole'&&a.base.blocked&&a.branch.blocked&&a.frontBase>0&&a.frontRemoved===0)).length);
    if(proof){
      for(const group of ['ground','D7_upper','D8_upper'])if(proof.branch.recovery.filter(q=>q.group===group&&q.startBlocked&&q.pass).length<20)fail('rescue_group_incomplete',1,group);
      fail('interior_exit_failed',proof.exits?.failed?.length??1);
      fail('wall_pressure_failed',proof.wallPressure?.failed?.length??1);
      fail('wide_lane_failed',proof.wideLanes?.filter(q=>!q.pass).length??1);
    }
  }
  // NQCOLLIDE4: a merged-tree certificate also needs current sign/camera/act evidence.
  if((report.schema===4||report.mergeRequired)&&!report.mergeProof?.pass)fail('merged_runtime_proof_incomplete',1,report.mergeProof?.failures);
  // NQCOLLIDE6: the old centre-line routes cannot certify the tread edges.
  if(report.schema>=5){
    const sweep=report.stairSweep;
    for(const kind of ['base','branch']){
      const q=sweep?.[kind],surfaces=new Set(q?.surfaces?.filter(s=>s.points>0).map(s=>s.id));
      const groups=new Set(q?.random?.filter(r=>r.walks===20&&r.frames===40000&&r.outsideFrames===0).map(r=>r.id));
      if(!q||q.spacing!==.1||q.radius!==.45||q.directions!==8||q.directionFrames!==30||q.walks!==20||q.walkFrames!==2000||!sweep.expectedSurfaces?.length||sweep.expectedSurfaces.some(id=>!surfaces.has(id))||!sweep.expectedGroups?.length||sweep.expectedGroups.some(id=>!groups.has(id)))fail('stair_sweep_incomplete',1,kind);
      if(q){fail('stair_stuck',q.stuck?.length??1,kind);fail('stair_rescue_only',q.rescueStates?.length??1,kind);fail('stair_unexpected_rescue',q.rescuedMoves?.length??1,kind);}
    }
    if(!report.stairGround?.points||report.stairGround.failed?.length!==0)fail('stair_ground_guard_failed',1,report.stairGround?.failed);
    if(!report.nativeStairProof?.pass)fail('native_stair_tour_incomplete',1,report.nativeStairProof?.failures);
  }
  // NQCOLLIDE7: a sideways escape cannot certify progress between treads.
  if(report.schema>=6){
    fail('stair_tread_locked',report.stairSweep?.branch?.treadLocked?.length??1);
    const bands=report.stairShellBands,ids=new Set(bands?.rows?.filter(r=>r.columns>0).map(r=>r.id));
    if(!report.stairSweep?.expectedSurfaces?.every(id=>ids.has(id)))fail('stair_shell_bands_incomplete',1);
    fail('stair_shell_band_gap',bands?.failed?.length??1);
    if(!report.naturalProof?.pass)fail('natural_controller_regression',1,report.naturalProof?.failures??['missing paired natural-controller proof']);
  }
  return {pass:failures.length===0,failures};
}

export async function frameProof(before,after,bn,an) {
  const br=returnableKeys(bn),ar=returnableKeys(an);
  // Twelve upper shell locations plus eight ground shell locations. Identical
  // authored poses are used on base and branch; none are cherry-picked exits.
  const poses=[];
  for(const block of ['D7','D8']){
    const samples=floorTwoSamples(before.ctx).filter(q=>q.block===block);
    for(let i=0;i<20;i++){const q=samples[i%samples.length],offset=(Math.floor(i/samples.length)-1)*.35;
      poses.push({id:block+'_upper_'+i,group:block+'_upper',x:q.start.x+q.direction.x*3-q.direction.z*offset,z:q.start.z+q.direction.z*3+q.direction.x*offset,y:q.start.y});}
  }
  const shells=['D1','D3','D6','D7','D8','J1','J2'];
  for(let i=0;i<20;i++){
    const id=shells[i%shells.length],P=before.ctx.E[id].poly,p=P.reduce((a,p)=>[a[0]+p[0]/P.length,a[1]+p[1]/P.length],[0,0]);
    poses.push({id:id+'_ground_'+i,group:'ground',x:p[0]+Math.floor(i/shells.length)*.7,z:p[1],y:2.08});
  }
  const check=(p,nav,ret)=>({
    recovery:poses.map(q=>({id:q.id,group:q.group,...atomicRecovery(p.host,q,{blocked:end=>(!nav.highDeck(end.x,end.z,end.y)&&p.ctx.block(end.x,end.z,.44))||p.playerBlocked(end.x,end.z,end.y,.44),reachable:end=>pointStatus(p.ctx,nav,end,p.playerBlocked).reachable,returnable:end=>ret.has(pointStatus(p.ctx,nav,end,p.playerBlocked).node)})})),
    stairs:stairRoutes(p.ctx).map(q=>({id:q.id,...followMovementRoute(p.host,q.points)})),
  });
  const b=check(before,bn,br),a=check(after,an,ar),bt=await nonCampusTrace(before.ctx.root),at=await nonCampusTrace(after.ctx.root);
  return {base:b,branch:a,nonCampus:bt.map((q,i)=>({id:q.id,frames:q.frames,baseSha:q.sha256,branchSha:at[i].sha256,identical:JSON.stringify(q.trace)===JSON.stringify(at[i].trace)})),
    exits:await exitPoseProof(before,after,bn,an),wallPressure:shellPressureProof(after,an),wideLanes:wideLaneProof(after),notDone:[]};
}

// NQCOLLIDE3: finite runtime targets are independently certified, including
// return-to-gate membership and the exact continuous point (not only a key).
export function safePointProof(before,after,bn,an){
  const br=returnableKeys(bn),ar=returnableKeys(an),rows=[];
  for(const t of after.ctx.b.pend.terraces)for(const p of t.playerSafePoints??[]){
    const b=pointStatus(before.ctx,bn,p,before.playerBlocked),a=pointStatus(after.ctx,an,p,after.playerBlocked);
    const floor=Math.abs(after.ctx.surfaceY(p.x,p.z,p.y)-p.y)<1e-6;
    rows.push({...p,base:b,branch:a,pass:floor&&b.reachable&&a.reachable&&br.has(b.node)&&ar.has(a.node)&&!after.playerBlocked(p.x,p.z,p.y,.45)});
  }
  return {count:rows.length,rows,failed:rows.filter(q=>!q.pass)};
}

export async function exitPoseProof(before,after,bn,an){
  const {roomDoors,onDoorFloor}=await import(url(after.ctx.root,'js/nq/world/interactions.js'));
  const {anchorsFrom}=await import(url(after.ctx.root,'js/nq/world/entrances.js'));
  const source=fs.readFileSync(path.join(after.ctx.root,'js/nq/interior/controller.js'),'utf8');
  const a=source.indexOf('  const teleportOut = s => {'),b=source.indexOf('  // Another modal dialog',a),teleport=source.slice(a,b);
  const hook=/finally \{ (game\.releaseKeys\?\.\(\); teleportOut\(s\);[^\n]*?) \}/.exec(source)?.[1];
  if(a<0||b<a||!hook)throw Error('controller exit seam changed');
  const game={pState:after.host.pState,world:after.ctx.world,surfaceY:after.ctx.surfaceY,cam:{},releaseKeys(){},place(x,z){Object.assign(this.pState.pos,{x,z,y:2});}};
  const leave=new Function('game','exitTo','DEG',teleport+'\nreturn s=>{'+hook+';};')(game,after.ctx.SITE.d1,Math.PI/180);
  const ret=returnableKeys(an),rows=[],failed=[];
  for(const d of roomDoors(anchorsFrom(after.ctx.SITE))){
    const poses=bn.list.filter(n=>onDoorFloor(d,n)&&Math.hypot(n.x-d.anchor.x,n.z-d.anchor.z)<=d.radius);
    let recovered=0;
    for(const start of poses){
      after.host.place(start);leave({exit:{...pos(start),yaw:d.anchor.yaw??0}});const end=pos(game.pState.pos),q=pointStatus(after.ctx,an,end,after.playerBlocked);
      const pass=q.reachable&&ret.has(q.node)&&Math.abs(end.y-start.y)<.1;
      if(Math.hypot(end.x-start.x,end.z-start.z)>.001)recovered++;
      if(!pass)failed.push({door:d.id,start:pos(start),end,status:q});
    }
    rows.push({door:d.id,tested:poses.length,recovered});
  }
  after.host.place({...after.ctx.SITE.d1,y:2});leave({});const fallbackEnd=after.host.walk(0,0,1/60),fallbackStatus=pointStatus(after.ctx,an,fallbackEnd,after.playerBlocked);
  const fallback={end:fallbackEnd,pass:fallbackStatus.reachable&&ret.has(fallbackStatus.node)};if(!fallback.pass)failed.push({door:'default',...fallback});
  return {controllerSourceSha:sha(teleport+'\n'+hook),rows,tested:rows.reduce((n,r)=>n+r.tested,0),fallback,failed};
}

export function shellPressureProof(p,nav){
  const rows=[],failed=[],walls=p.ctx.b.pend.terraces.flatMap(t=>t.playerSolids??[]).filter(v=>v.id==='wall');
  for(const id of ['D1','D3','D6','D7','D8','J1','J2'])for(const y of [2.08,...(p.ctx.E[id].upperFloor?[2+p.ctx.E[id].upperFloor+.08]:[])]){
    const poly=p.ctx.E[id].poly,samples=[];
    for(const v of walls){
      if(!(y>=v.y0&&y<v.y1)||!v.ring.some(q=>p.ctx.probe.ringDist(q,poly)<.25))continue;
      for(let i=0;i<v.ring.length;i++){
        const a=v.ring[i],b=v.ring[(i+1)%v.ring.length],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<1.3)continue;
        for(const f of [.25,.5,.75])for(const side of [-1,1]){
          const x=a[0]+dx*f,z=a[1]+dz*f,n={x:-dz/L*side,z:dx/L*side},start={x:x+n.x*.9,z:z+n.z*.9,y};
          if(Math.abs(p.ctx.surfaceY(start.x,start.z,y)-y)>.1||!pointStatus(p.ctx,nav,start,p.playerBlocked).reachable)continue;
          if(samples.some(s=>Math.hypot(s.start.x-start.x,s.start.z-start.z)<.8))continue;
          p.host.place(start);const end=p.host.walk(-n.x,-n.z,3),distance=(end.x-x)*n.x+(end.z-z)*n.z;
          samples.push({start,end,seconds:3,frames:180,distance,pass:distance>=-.2});if(samples.length===6)break;
        }
        if(samples.length>=6)break;
      }
      if(samples.length>=6)break;
    }
    const q={id,floor:y,samples,pass:samples.length>=6&&samples.every(q=>q.pass)};rows.push(q);if(!q.pass)failed.push(q);
  }
  return {rows,failed};
}

export function wideLaneProof(p){
  const wide=buildNav(p.ctx,{boundaryApron:1,radius:.6,start:p.ctx.SITE.gate,playerBlocked:p.playerBlocked});
  const paths=[],ret=returnableKeys(wide);
  for(const zone of ['J1_deck','D6_upper_floor']){
    const n=wide.list.find(n=>zoneOf(p.ctx,n.x,n.z,n.y)===zone),route=[];
    for(let q=n;q;q=q.from?wide.nodes.get(q.from):null)route.push(pos(q));
    paths.push({id:zone,width:1.2,pass:!!n&&ret.has(n.k),route:route.reverse()});
  }
  const drum={...drumPose({elements:p.ctx.E}).standPoint,y:2.08},status=pointStatus(p.ctx,wide,drum,p.playerBlocked);
  paths.push({id:'drum_approach',width:1.2,point:drum,pass:status.reachable&&ret.has(status.node)&&!p.ctx.block(drum.x,drum.z,.6)&&!p.playerBlocked(drum.x,drum.z,drum.y,.6)});
  return paths;
}

const isPublic=z=>!/^g_D[13678]$|^g_J[12]$|^D[78]_rooms2$/.test(z);
export async function compare(baseRoot,root=ROOT,{step=.25,frames=false,captureBase,captureBranch,mergeProof,captureStairs,naturalProof}={}) {
  const before=await prepare(baseRoot),after=await prepare(root);
  const bn=buildNav(before.ctx,{step,boundaryApron:1,start:before.ctx.SITE.gate,playerBlocked:before.playerBlocked});
  const an=buildNav(after.ctx,{step,boundaryApron:1,start:after.ctx.SITE.gate,playerBlocked:after.playerBlocked});
  const br=returnableKeys(bn),ar=returnableKeys(an);
  const zones={},lost=[],isolated=[];
  for(const n of bn.list){
    const z=zoneOf(before.ctx,n.x,n.z,n.y),row=zones[z]??={base:0,branch:0,removed:0,blocked:0,disconnected:0,protected:isPublic(z)};row.base++;
    if(!an.nodes.has(n.k)){
      row.removed++;const blocked=!an.standable(n.i,n.j,n.y);row[blocked?'blocked':'disconnected']++;
      const item={...pos(n),k:n.k,zone:z,blocked};lost.push(item);if(!blocked)isolated.push(item);
    }
  }
  for(const n of an.list){const z=zoneOf(after.ctx,n.x,n.z,n.y);(zones[z]??={base:0,branch:0,removed:0,blocked:0,disconnected:0,protected:isPublic(z)}).branch++;}
  // New isolated regions must be subsets of previously reachable surfaces:
  // collision-only changes do not add floors. Count the surviving lost nodes
  // by their actual directed walk edges, never seed them into the gate graph.
  const pending=new Map(isolated.map(n=>[n.k,n])),components=[];
  while(pending.size){
    const seed=pending.values().next().value,queue=[seed],part=[];pending.delete(seed.k);
    for(let h=0;h<queue.length;h++){
      const n=queue[h];part.push(n);const i=Math.round((n.x-an.x0)/step),j=Math.round((n.z-an.z0)/step);
      for(const [di,dj]of [[1,0],[-1,0],[0,1],[0,-1]]){
        const q=an.move({i,j,y:n.y},di,dj);if(!q)continue;const k=an.key(q.i,q.j,q.y),next=pending.get(k);
        if(next){pending.delete(k);queue.push(next);}
      }
    }
    components.push({nodes:part.length,seed:pos(seed),zones:[...new Set(part.map(n=>n.zone))]});
  }
  const anchors=[];
  for(const p of await anchorRows(after.ctx)){
    const b=pointStatus(before.ctx,bn,p,before.playerBlocked),a=pointStatus(after.ctx,an,p,after.playerBlocked);
    const r=(p.yaw??0)*Math.PI/180,out=[Math.sin(r),Math.cos(r)];
    const front=bn.list.filter(n=>Math.abs(n.y-p.y)<.4&&Math.hypot(n.x-p.x,n.z-p.z)<=1.5&&(!Number.isFinite(p.yaw)||(n.x-p.x)*out[0]+(n.z-p.z)*out[1]>=-.01));
    anchors.push({...p,base:b,branch:a,frontBase:front.length,frontRemoved:front.filter(n=>!an.nodes.has(n.k)).length});
  }
  const {roomDoors,onDoorFloor}=await import(url(root,'js/nq/world/interactions.js'));
  const {anchorsFrom}=await import(url(root,'js/nq/world/entrances.js'));
  const exits=roomDoors(anchorsFrom(after.ctx.SITE)).map(d=>{
    const old=bn.list.filter(n=>onDoorFloor(d,n)&&Math.hypot(n.x-d.anchor.x,n.z-d.anchor.z)<=d.radius);
    const current=an.list.filter(n=>onDoorFloor(d,n)&&Math.hypot(n.x-d.anchor.x,n.z-d.anchor.z)<=d.radius);
    return {door:d.id,baseExitNodes:old.length,branchExitNodes:current.length,oldExitNodesRemoved:old.filter(n=>!an.nodes.has(n.k)).length};
  });
  const hashes=ctx=>Object.fromEntries(MERGE_RUNTIME_FILES.map(f=>[f,sha(fs.readFileSync(path.join(ctx.root,f)))])); // NQCOLLIDE7: bind every packaged seam to this tree.
  const geometry=ctx=>sha(JSON.stringify([...ctx.b.buffers].map(([k,b])=>[k,b.p,b.n,b.c,b.u,b.i])));
  const report={schema:COLLISION_SCHEMA,baseRoot,root,step,tier:after.ctx.b.k.tier,boundaryApron:1,radius:.44,mainSeed:after.ctx.SITE.gate,
    assumptions:['Static campus solids, trees and permanent colliders; no moving NPCs/traffic or seasonal props.','Graph uses 8 neighbours without diagonal corner cutting; components of lost nodes use 4 directed neighbours.','Exact anchor collision and a nearby graph node are reported separately; occupied prop centres are not silently moved.','A 1 m boundary apron preserves the authored open west lane (campus builder rear_boundary comment); clipping at the lot edge invents disconnected slivers. All stable surfaces in this domain are separately enumerated.'],
    hashes:{base:hashes(before.ctx),branch:hashes(after.ctx)},geometryUnchanged:geometry(before.ctx)===geometry(after.ctx),
    baseNodes:bn.list.length,branchNodes:an.list.length,returnToGate:{base:br.size,branch:ar.size,baseCannotReturn:bn.list.filter(n=>!br.has(n.k)).map(pos),branchCannotReturn:an.list.filter(n=>!ar.has(n.k)).map(pos),newCannotReturn:an.list.filter(n=>br.has(n.k)&&!ar.has(n.k)).map(pos)},zones,removedNodes:lost.length,rawPublicRemoved:lost.filter(n=>isPublic(n.zone)).length,protectedRemoved:lost.filter(n=>isPublic(n.zone)&&!removalWitness(before.ctx,n)).length,
    newlyDisconnectedNodes:isolated.length,newlyDisconnectedComponents:components,anchors,exits,
    publicRemovals:lost.filter(n=>isPublic(n.zone)).map(n=>({...n,witness:removalWitness(before.ctx,n)})),
    standable:standableCensus(after.ctx,an),safePoints:safePointProof(before,after,bn,an),
    movement:{base:movementChecks(before,bn),branch:movementChecks(after,an)},removedSamples:lost.slice(0,30)};
  if(frames){
    report.frameProof=await frameProof(before,after,bn,an);
    const expectedSurfaces=stairSurfaces(before.ctx).map(t=>t.id),expectedGroups=[...new Set(expectedSurfaces.map(stairGroupId))];
    report.stairSweep={expectedSurfaces,expectedGroups,base:zeroMarginStairSweep(before),branch:zeroMarginStairSweep(after)};
    report.stairGround=underStairGroundProof(after);
    report.stairShellBands=stairShellBands(after);
  }
  if(captureBase&&captureBranch)report.nativeProof=verifyNativeProof(report,captureBase,captureBranch,before,after,bn,an);
  if(captureStairs)report.nativeStairProof=verifyNativeStairs(report,captureStairs);
  if(naturalProof){
    const {naturalProofFailures}=await import('./collision_natural_stairs.mjs');
    const proof=JSON.parse(fs.readFileSync(naturalProof,'utf8')),failures=naturalProofFailures(proof,report.hashes.branch,report.hashes.base); // NQCOLLIDE8: independently bind paired base.
    report.naturalProof={file:path.resolve(naturalProof),sha256:sha(fs.readFileSync(naturalProof)),pass:failures.length===0,failures};
  }
  if(mergeProof){
    const {mergeHashes,mergedProofFailures}=await import('./collision_merge_checks.mjs');
    const proof=JSON.parse(fs.readFileSync(mergeProof,'utf8')),failures=mergedProofFailures(proof,mergeHashes(root));
    report.mergeRequired=true;report.mergeProof={file:path.resolve(mergeProof),sha256:sha(fs.readFileSync(mergeProof)),pass:failures.length===0,failures};
  }
  report.safetyGate=safetyGate(report);return report;
}

export function verifyNativeStairs(report,dir){
  const failures=[];let receipt;
  try{receipt=JSON.parse(fs.readFileSync(path.join(dir,'capture.json'),'utf8'));}catch{return {pass:false,failures:['missing stair receipt']};}
  if(!receipt.complete||receipt.tier!==report.tier||!Array.isArray(receipt.pageErrors)||receipt.pageErrors.length||!Array.isArray(receipt.httpErrors)||receipt.httpErrors.length||!/Metal|Apple/.test(receipt.renderer??'')||/SwiftShader|software|llvmpipe/i.test(receipt.renderer??''))failures.push('native tier/renderer/errors/completion');
  for(const f of COLLISION_RUNTIME_FILES)if(receipt.runtimeSha?.[f]!==report.hashes.branch[f])failures.push('stair source '+f);
  if(report.schema>=6&&!packagedReceiptMatches(receipt,report.hashes.branch))failures.push('packaged stair source');
  for(const stair of ['S8','S9'])for(const line of ['inner','centre','outer'])for(const direction of ['up','down']){
    const id=stair+'_'+line+'_'+direction,rows=receipt.stairs?.routes?.filter(r=>r.id===id)??[],q=rows[0];
    if(rows.length!==1||!q.pass||q.reason!=='complete'||q.rescues!==0||q.reached!==q.waypoints||!q.samples?.some(s=>s.input===1)||!fs.existsSync(path.join(dir,id+'.png')))failures.push('stair route '+id);
  }
  return {file:path.resolve(dir,'capture.json'),sha256:sha(fs.readFileSync(path.join(dir,'capture.json'))),pass:failures.length===0,failures};
}

// NQCOLLIDE3: receipts are evidence only when their eight served source hashes
// match this audit and every required keyboard tour has actually completed.
export function verifyNativeProof(report,baseDir,branchDir,before,after,bn,an){
  const failures=[],receipts={},required=['S2_up','S2_down','S8_up','S8_down','S9_up','S9_down','J1_to_D6','D6_to_J1','bike_shed','drum_approach'];
  for(const [kind,dir,p,nav]of [['base',baseDir,before,bn],['branch',branchDir,after,an]]){
    let receipt;try{receipt=JSON.parse(fs.readFileSync(path.join(dir,'capture.json'),'utf8'));}catch(e){failures.push(kind+': missing receipt');continue;}
    receipts[kind]={directory:path.resolve(dir),tier:receipt.tier,renderer:receipt.renderer,complete:receipt.complete,pageErrors:receipt.pageErrors,httpErrors:receipt.httpErrors};
    if(!receipt.complete||receipt.tier!==report.tier||receipt.pageErrors?.length||receipt.httpErrors?.length||!/Metal|Apple/.test(receipt.renderer??'')||/SwiftShader|software|llvmpipe/i.test(receipt.renderer??''))failures.push(kind+': native tier/renderer/errors/completion');
    for(const f of COLLISION_RUNTIME_FILES)if(receipt.runtimeSha?.[f]!==report.hashes[kind][f])failures.push(kind+': source '+f);
    if(report.schema>=6&&!packagedReceiptMatches(receipt,report.hashes[kind]))failures.push(kind+': packaged source');
    const wallExpected=q=>report.schema>=6?report.movement[kind].floorTwo.find(p=>p.id===q.id)?.entered:kind==='base';
    if(new Set(receipt.probes?.map(q=>q.id)).size!==12||receipt.probes.some(q=>q.entered!==wallExpected(q)))failures.push(kind+': twelve wall probes');
    for(const id of required){const q=receipt.tour?.find(q=>q.id===id);if(!q?.pass||!q.samples?.some(p=>p.input===1)||!q.end||!pointStatus(p.ctx,nav,q.end,p.playerBlocked).reachable)failures.push(kind+': route '+id);}
    for(const id of ['L1','L2']){const q=receipt.interiors?.find(q=>q.id===id);if(!q?.entered||!q.pass||!q.end||!pointStatus(p.ctx,nav,q.end,p.playerBlocked).reachable)failures.push(kind+': interior '+id);}
    // NQCOLLIDE3: the apron models an authored, physically open walking lane.
    // Require an independent gate-to-boundary keyboard receipt on both builds.
    if(report.boundaryApron>0){
      let boundary;try{boundary=JSON.parse(fs.readFileSync(path.join(dir,'boundary','capture.json'),'utf8'));}catch{failures.push(kind+': missing boundary receipt');}
      if(boundary){
        const route=boundary.tour?.find(q=>q.id==='west_boundary_lane');
        if(!boundary.complete||boundary.tier!==report.tier||boundary.pageErrors?.length||boundary.httpErrors?.length||!/Metal|Apple/.test(boundary.renderer??'')||/SwiftShader|software|llvmpipe/i.test(boundary.renderer??'')||!route?.pass||!route.samples?.some(q=>q.input===1)||!route.end||!pointStatus(p.ctx,nav,route.end,p.playerBlocked).reachable)failures.push(kind+': boundary lane');
        for(const f of COLLISION_RUNTIME_FILES)if(boundary.runtimeSha?.[f]!==report.hashes[kind][f])failures.push(kind+': boundary source '+f);
        if(report.schema>=6&&!packagedReceiptMatches(boundary,report.hashes[kind]))failures.push(kind+': packaged boundary source');
        receipts[kind].boundary={file:path.join(dir,'boundary','capture.json'),renderer:boundary.renderer,complete:boundary.complete,pageErrors:boundary.pageErrors,httpErrors:boundary.httpErrors,start:route?.start,end:route?.end,pass:route?.pass};
      }
    }
    receipts[kind].screenshots=[];
    for(const id of ['D7_7','D8_7'])for(const phase of ['before','after']){const name=id+'-'+phase+'.png',file=path.join(dir,name);if(!fs.existsSync(file))failures.push(kind+': screenshot '+name);else receipts[kind].screenshots.push({file,sha256:sha(fs.readFileSync(file))});}
  }
  return {pass:failures.length===0,receipts,failures};
}

export function table(report) {
  return ['| Zone | Base | Branch | Removed | Disconnected |','|---|---:|---:|---:|---:|',...Object.entries(report.zones).sort(([a],[b])=>a.localeCompare(b)).map(([z,r])=>`| ${z} | ${r.base} | ${r.branch} | ${r.removed} | ${r.disconnected} |`)].join('\n');
}
// Diagnostic ablations establish which proposed barriers break a route. They
// are graph inputs only, never installed in the game or used as an acceptance
// substitute for the full collision set.
export async function barrierAblations(root=ROOT,{step=.25}={}) {
  const p=await prepare(root),fp=await import(url(root,'js/footprints.js'));
  if(!fp.playerVolumeIndex||!p.ctx.b.decks.terraces.some(t=>t.playerSolids?.length))return {available:false};
  const result={available:true,cases:[]};
  for(const [name,keep]of [['all',()=>true],['without_walls',v=>v.id!=='wall'],['without_low_roof',v=>v.id!=='J1_low_roof'],['without_under_stairs',v=>!v.id.includes('_under')]]){
    const world={...p.ctx.world,decks:{...p.ctx.b.decks,terraces:p.ctx.b.decks.terraces.map(t=>({...t,playerSolids:t.playerSolids?.filter(keep)}))}};
    const volume=fp.playerVolumeIndex(world),nav=buildNav(p.ctx,{step,start:p.ctx.SITE.gate,playerBlocked:(x,z,y,r)=>volume.hits({x,z,y},r).length>0});
    const zones={};for(const n of nav.list){const z=zoneOf(p.ctx,n.x,n.z,n.y);zones[z]=(zones[z]||0)+1;}
    result.cases.push({name,nodes:nav.list.length,zones});
  }
  return result;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i<0?fallback:process.argv[i+1];};
  const base=arg('--base-root'),out=arg('--out');if(!base||!out)throw Error('--base-root and --out are required');
  const report=await compare(path.resolve(base),path.resolve(arg('--root',ROOT)),{step:Number(arg('--step','.25')),frames:process.argv.includes('--frames'),captureBase:arg('--capture-base'),captureBranch:arg('--capture-branch'),mergeProof:arg('--merge-proof'),captureStairs:arg('--capture-stairs'),naturalProof:arg('--natural-proof')});
  if(process.argv.includes('--ablations'))report.ablations=await barrierAblations(path.resolve(arg('--root',ROOT)),{step:Number(arg('--step','.25'))});
  fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
  fs.writeFileSync(out.replace(/\.json$/,'.md'),table(report)+'\n');
  console.log('NQCOLLIDE3_AUDIT '+JSON.stringify({base:report.baseNodes,branch:report.branchNodes,removed:report.removedNodes,protectedRemoved:report.protectedRemoved,disconnected:report.newlyDisconnectedNodes,geometryUnchanged:report.geometryUnchanged,safe:report.safetyGate.pass,failures:report.safetyGate.failures.map(q=>q.code)}));
  if(process.argv.includes('--require-safe')&&!report.safetyGate.pass)process.exitCode=2;
}
