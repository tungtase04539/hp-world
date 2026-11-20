// ROADCLEAR2: production movement, with observational callbacks at actual hits.
await import('../../../tests/net/register.mjs');
const fs=await import('node:fs'),path=await import('node:path');
const {registerHooks}=await import('node:module');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const {gzipSync}=await import('node:zlib');
const {ROOT,production}=await import('../centralstrip/fixture.mjs');
const {fullWorld}=await import('../centralstrip/world_fixture.mjs');
const arg=(k,d)=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:d;
const out=arg('--out','E/ROADCLEAR2-movement');fs.mkdirSync(out,{recursive:true});
const allLanes=process.argv.includes('--all-lanes'); // ROADCLEAR3: a misclassified sidewalk must not hide a lane sample.
const ids=new WeakMap(),origins=[],objects=new Map();let active=false,hits=[];
globalThis.__roadclear2Trace={
 register(c,stack){if(ids.has(c))return;ids.set(c,origins.length);origins.push({source:stack.split('\n').slice(2,7).map(s=>s.replaceAll(ROOT+'/','')).join('\n'),original:{...c}});},
 hit(type,object,p){
  if(!active)return;
  const id=type==='circle'?'circle:'+ids.get(object):type==='building-footprint'?type+':'+object.building:type==='parcel-edge'?type+':'+object.segment:type+':'+object.key+':'+JSON.stringify(object.ring);
  if(!objects.has(id))objects.set(id,{type,...(type==='circle'?{...object,...origins[ids.get(object)]}:object)});
  hits.push({id,x:p.x,z:p.z,edgePoint:object.edgePoint});
 }
};
const modifications={
 'js/world.js':[
  ['  const colliders = [];','  const colliders = []; colliders.push = function(...cs) { const stack=new Error().stack; for(const c of cs)globalThis.__roadclear2Trace.register(c,stack); return Array.prototype.push.apply(this,cs); };'],
  ['          if (d < min && d > 0.001) {','          if (d < min && d > 0.001) { globalThis.__roadclear2Trace.hit("circle",c,p);'],
  ['      if (ins) { if (d > 1e-4) {','      if (ins) { if (d > 1e-4) { globalThis.__roadclear2Trace.hit("landmark-ring",{key:s.key,ring:s.ring,edgePoint:[qx,qz]},p);'],
  ['      else if (d < pr && d > 1e-4) {','      else if (d < pr && d > 1e-4) { globalThis.__roadclear2Trace.hit("landmark-ring",{key:s.key,ring:s.ring,edgePoint:[qx,qz]},p);'],
 ],
 'js/citygen.js':[
  ['        p.x = ox; p.z = oz; moved = any = true;','        globalThis.__roadclear2Trace.hit("building-footprint",{building:b,edgePoint:[qx,qz]},p); p.x = ox; p.z = oz; moved = any = true;'],
  ['        p.x = qx + ((p.x - qx) / d) * r;','        globalThis.__roadclear2Trace.hit("building-footprint",{building:b,edgePoint:[qx,qz]},p); p.x = qx + ((p.x - qx) / d) * r;'],
 ],
 'js/parcels.js':[
  ['      if (d < min) {','      if (d < min) { globalThis.__roadclear2Trace.hit("parcel-edge",{segment:k,edge:Array.from(s)},p);'],
 ],
};
registerHooks({load(url,ctx,next){
 const result=next(url,ctx);if(!url.startsWith('file:'))return result;
 const name=path.relative(ROOT,fileURLToPath(new URL(url))),changes=modifications[name];if(!changes)return result;
 let source=typeof result.source==='string'?result.source:new TextDecoder().decode(result.source);if(!source.includes(changes[0][0]))return result; // world test stub is deliberately separate
 for(const [before,after]of changes){if(source.split(before).length!==2)throw Error('ambiguous observational hook '+name+': '+before);source=source.replace(before,after);}
 return {...result,source};
}});
const log=console.log;console.log=()=>{};console.warn=()=>{};
const f=await fullWorld(),{world,T,scene}=f;
const wm=await import(pathToFileURL(ROOT+'/js/world.js').href+'?centralstrip-world');
const {footprintIndex}=await production('js/footprints.js');footprintIndex(world);
const source=fs.readFileSync(ROOT+'/js/main.js','utf8');
const resolve=Function('world','groundHeight','pushOutNPCs','_trafficRef',source.slice(source.indexOf('const onHighDeck ='),source.indexOf('let _vehRefY ='))+';return resolveAll;')(world,wm.groundHeight,()=>{},null);
const state={pos:{x:0,z:0,y:2}};
const can=Function('world','surfaceY','pState','WORLD_BOUNDS',source.slice(source.indexOf('function tryMove('),source.indexOf('function updatePlayerOnFoot('))+';return tryMove;')(world,wm.surfaceY,state,wm.WORLD_BOUNDS);
const {buildRoadGraph,edgePoint,edgeY}=await production('js/roadgraph.js');
const {separateCarriageways,vehicleLeft,vehicleWidth}=await production('js/traffic_lanes.js');
const graph=buildRoadGraph(world.trafficRoads(),{radius:1750,margin:60,groundLevel:2.11,junctions:world.roadNet.junctions});separateCarriageways(graph);
const counters={},blocked=[],p={},prev={};let samples=0,untraced=0;
const guarded=(x,z,y)=>{
 const s=wm.surfaceY(x,z,y);
 if(s<=.32)return {type:'water',height:s};
 if(!world.landmarkCollision.canStep(state.pos,x,z,s))return {type:'landmark-step',volumes:world.landmarkCollision.hits({x,z,y},.45),height:s};
 if(s<wm.surfaceY(state.pos.x,state.pos.z,y)-1.2)return {type:'drop',height:s,previousHeight:wm.surfaceY(state.pos.x,state.pos.z,y)};
 if(world.decks?.crossesParapet(state.pos.x,state.pos.z,x,z,y))return {type:'parapet',from:{...state.pos},to:{x,z,y}};
 return {type:'bounds-or-unresolved'};
};
log('ROADCLEAR2 movement world ready');
for(let ei=0;ei<graph.edges.length;ei++){
 const e=graph.edges[ei];if(e.kind&&e.kind!=='street')continue;
 for(const dir of [0,1]){
  const t=e.traffic,n=Math.max(1,Math.min(6,dir?(t?.backward||(e.oneway?t?.lanes:Math.floor((t?.lanes||2)/2))):(t?.forward||(e.oneway?t?.lanes:Math.ceil((t?.lanes||2)/2))))||1);
  const width=vehicleWidth(e)/n,left=vehicleLeft(e),tracks=[];
  for(let lane=0;lane<n;lane++)for(const shift of [-.5,0,.5])tracks.push({mode:'bike',r:.8,lane,shift,offset:left+(lane+.5+shift)*width},{mode:'car',r:1.25,lane,shift,offset:left+(lane+.5+shift)*width});
  for(const side of [-1,1])tracks.push({mode:'walk',r:.45,lane:side,shift:0,offset:side*(e.hw+(e.sw||1.2)/2)});
  for(const track of tracks){
   const count=Math.ceil(e.L/2);
   for(let i=1;i<count;i++){
    const s=e.L*i/count;edgePoint(e,dir,s,p);edgePoint(e,dir,Math.max(0,s-.4),prev);
    const x=p.x-p.tz*track.offset,z=p.z+p.tx*track.offset;if(Math.hypot(x,z)>1750)continue;
    // No clipping to a vehicle inset: the requested half-lane offsets include kerb-edge tracks.
    const surface=world.roadNet.surfaceAt(x,z);if(track.mode==='walk'?surface<.2:!allLanes&&!(surface>.05&&surface<.2))continue;
    const px=prev.x-prev.tz*track.offset,pz=prev.z+prev.tx*track.offset,y=wm.surfaceY(px,pz);
    state.pos={x:px,z:pz,y};const allowed=can(x,z),actual={x,z,y:wm.surfaceY(x,z,y)};
    resolve(actual,track.r);const drift=Math.hypot(actual.x-x,actual.z-z);
    const stats=counters[track.mode]||=( {samples:0,blocked:0,byCause:{},centre:0,offset:0} );samples++;stats.samples++;
    if(allowed&&drift<=.04)continue;
    stats.blocked++;stats[track.shift===0?'centre':'offset']++;
    active=true;hits=[];const replay={x,z,y:wm.surfaceY(x,z,y)};resolve(replay,track.r);active=false;
    if(Math.hypot(replay.x-actual.x,replay.z-actual.z)>1e-8)throw Error('observational replay differs');
    const guard=allowed?null:guarded(x,z,y),causes=[...new Set(hits.map(h=>objects.get(h.id).type))];
    if(guard)causes.push(guard.type);if(!causes.length){causes.push('untraced-deck-or-volume');untraced++;}
    for(const cause of causes)stats.byCause[cause]=(stats.byCause[cause]||0)+1;
    blocked.push({edge:ei,ri:e.ri,direction:dir,legalDirection:!e.oneway||(e.oneway===1)===(dir===0),...track,x,z,y,allowed,drift,guard,hits});
   }
  }
 }
}
// Exact parked-body association uses the producer's published instance matrices.
// Unmatched objects remain explicitly unresolved; absence of a match is never
// interpreted as an invisible collider.
scene.updateMatrixWorld(true);const vehicles=[],matrix=new T.Matrix4(),v=new T.Vector3();
scene.traverse(m=>{if(!m.isInstancedMesh||!/^props_(car_|cars_covered|coach)/.test(m.name)||/far|mid/.test(m.name))return;for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);matrix.premultiply(m.matrixWorld);v.set(0,0,0).applyMatrix4(matrix);vehicles.push({mesh:m.name,instance:i,x:v.x,z:v.z,heading:Math.atan2(matrix.elements[8],matrix.elements[10])});}});
for(const [id,r]of objects){
 if(r.type==='circle'){
  const tree=world.trees.recs.findIndex(t=>Math.hypot(t.x-r.x,t.z-r.z)<.03);
  if(tree>=0){r.visible={kind:'tree',record:tree,kit:world.trees.recs[tree].kit};continue;}
  const matches=vehicles.filter(v=>{const dx=r.x-v.x,dz=r.z-v.z;return Math.abs(dx*Math.cos(v.heading)-dz*Math.sin(v.heading))<.08&&Math.hypot(dx,dz)<5;});
  if(matches.length===1){r.visible=matches[0];continue;}
  r.visible={status:'unresolved',candidates:matches};
 }else if(r.type==='landmark-ring'){
  const names=[];scene.traverse(m=>{if(m.isMesh&&(m.name.startsWith('lmp_'+r.key+'_')||m.name.startsWith(r.key+'_')))names.push(m.name);});
  r.visible={status:'owner-meshes; ring-edge coincidence not yet certified',meshes:names};
 }else r.visible={status:'unresolved'};
}
const result={tier:+(process.env.HP_TIER||3),scope:'production traffic graph, ground streets inside 1750 m, both directions (including separately labelled illegal directions), every lane centre and +/- half lane width, 2 m stations / 0.4 m steps; NQ/v2 OFF; static obstacles only; '+(allLanes?'no surface filter on vehicle tracks':'vehicle tracks restricted to surfaceAt carriageways'),samples,counters,untraced,blocked,objects:[...objects].map(([id,o])=>({id,...o}))};
fs.writeFileSync(out+'/movement.json.gz',gzipSync(JSON.stringify(result)));
fs.writeFileSync(out+'/summary.json',JSON.stringify({tier:result.tier,scope:result.scope,samples,counters,untraced,objects:result.objects.length,unresolvedObjects:result.objects.filter(o=>o.visible?.status).length},null,2));
log('ROADCLEAR2_MOVEMENT '+JSON.stringify({tier:result.tier,samples,counters,untraced,objects:result.objects.length}));
process.exit(0);
