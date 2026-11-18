// NQCOLLIDE1: repeatable movement/reachability audit, without constructing the city.
// node tools/qa/nqcampus/collision_audit.mjs --base-root <pinned checkout> --out <report.json>
// The graph is static: moving NPCs/traffic and seasonal props are not obstructions.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {setup, buildNav, zoneOf} from './cam_audit.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const url = (root, name) => pathToFileURL(path.join(root, name)).href;
const sha = data => createHash('sha256').update(data).digest('hex');
const pos = p => ({x:p.x, y:p.y, z:p.z});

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
    host.place(q.start);const end=host.walk(q.direction.x,q.direction.z,1.2);
    const signed=(end.x-q.wall.a[0])*q.wall.n[0]+(end.z-q.wall.a[1])*q.wall.n[1];
    floorTwo.push({...q,end,entered:signed<-.2});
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

const isPublic=z=>!/^g_D[13678]$|^g_J[12]$|^D[78]_rooms2$/.test(z);
export async function compare(baseRoot,root=ROOT,{step=.25}={}) {
  const before=await prepare(baseRoot),after=await prepare(root);
  const bn=buildNav(before.ctx,{step,start:before.ctx.SITE.gate,playerBlocked:before.playerBlocked});
  const an=buildNav(after.ctx,{step,start:after.ctx.SITE.gate,playerBlocked:after.playerBlocked});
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
  const hashes=ctx=>Object.fromEntries(['js/lm/thptnq_campus.js','js/footprints.js','js/main.js','js/world.js','js/nq/site.js'].map(f=>[f,sha(fs.readFileSync(path.join(ctx.root,f)))]));
  const geometry=ctx=>sha(JSON.stringify([...ctx.b.buffers].map(([k,b])=>[k,b.p,b.n,b.c,b.u,b.i])));
  return {schema:1,baseRoot,root,step,radius:.44,mainSeed:after.ctx.SITE.gate,
    assumptions:['Static campus solids, trees and permanent colliders; no moving NPCs/traffic or seasonal props.','Graph uses 8 neighbours without diagonal corner cutting; components of lost nodes use 4 directed neighbours.','Exact anchor collision and a nearby graph node are reported separately; occupied prop centres are not silently moved.','Newly isolated means previously gate-reachable nodes that remain standable; pre-existing orphan surfaces are outside this comparison.'],
    hashes:{base:hashes(before.ctx),branch:hashes(after.ctx)},geometryUnchanged:geometry(before.ctx)===geometry(after.ctx),
    baseNodes:bn.list.length,branchNodes:an.list.length,returnToGate:{base:br.size,branch:ar.size,newCannotReturn:an.list.filter(n=>br.has(n.k)&&!ar.has(n.k)).map(pos)},zones,removedNodes:lost.length,protectedRemoved:lost.filter(n=>isPublic(n.zone)).length,
    newlyDisconnectedNodes:isolated.length,newlyDisconnectedComponents:components,anchors,exits,
    movement:{base:movementChecks(before,bn),branch:movementChecks(after,an)},removedSamples:lost.slice(0,30)};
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
  const report=await compare(path.resolve(base),path.resolve(arg('--root',ROOT)),{step:Number(arg('--step','.25'))});
  if(process.argv.includes('--ablations'))report.ablations=await barrierAblations(path.resolve(arg('--root',ROOT)),{step:Number(arg('--step','.25'))});
  fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
  fs.writeFileSync(out.replace(/\.json$/,'.md'),table(report)+'\n');
  console.log('NQCOLLIDE1_AUDIT '+JSON.stringify({base:report.baseNodes,branch:report.branchNodes,removed:report.removedNodes,protectedRemoved:report.protectedRemoved,disconnected:report.newlyDisconnectedNodes,geometryUnchanged:report.geometryUnchanged}));
}
