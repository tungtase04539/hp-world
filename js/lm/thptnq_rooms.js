// NQROOMS1: contents have their own runtime group and measured ledger. Never add
// their triangles to thptnq's pinned Builder, worker packet or landmark summary.
import {NQ_PLAN} from './thptnq_plan.js';
import {deriveRooms,roomPoint,roomObstacles} from './thptnq_rooms_plan.js';
import {createRoomBatch,furnishClassroom,furnishLobby,closedLeaves} from './thptnq_rooms_kit.js';

// The pinned hotfix explicitly seals D6 with player volumes. Removing those is
// outside this job's collision permission; use a visible door until integration.
export const D6_OPEN = false;

export function roomContents(plan=NQ_PLAN) {
  const layout=deriveRooms(plan),q=plan.elements.D6;
  const closures=[...layout.closures];
  for(const r of layout.rooms)if(r.status==='closed')closures.push({id:r.id+'_door',frame:r.frame,u0:r.u0+r.door.x-r.door.width/2,width:r.door.width,front:r.front+.015,floor:r.floor,height:r.door.height});
  if(!D6_OPEN)closures.push({id:'D6_main_closed',frame:layout.lobby.frame,u0:(layout.lobby.frame.L-q.stageWidth)/2,width:q.stageWidth,front:q.projection+.015,floor:plan.Y0+.085,height:3.42});
  return {...layout,closures,open:D6_OPEN};
}

export function roomVolumes(layout) {
  const volumes=[];
  function volume(r,id,x0,x1,z0,z1,height) {
    const ring=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(([x,z])=>{const p=roomPoint(r,x,z);return [p[0],p[2]];});
    volumes.push({id:'NQROOMS1_'+id,ring,y0:r.floor-.1,y1:r.floor+height});
  }
  for(const r of layout.rooms){
    if(r.status==='deferred')continue;
    const W=r.width,D=r.depth,H=r.height,d=r.door;
    volume(r,r.id+'_west',-.08,.08,0,D,H);volume(r,r.id+'_east',W-.08,W+.08,0,D,H);
    volume(r,r.id+'_rear',0,W,D-.08,D+.08,H);
    volume(r,r.id+'_front_left',0,d.x-d.width/2,-.08,.08,H);
    volume(r,r.id+'_front_right',d.x+d.width/2,W,-.08,.08,H);
    if(r.status==='furnished')for(const b of roomObstacles(r))volume(r,b.id,b.x0,b.x1,b.z0,b.z1,b.height);
  }
  for(const d of layout.closures)volume({...d,depth:.16},d.id,0,d.width,-.055,.055,d.height);
  return volumes;
}

export function registerCampusRooms(k,campus,yardSurface) {
  const layout=roomContents();
  campus.rooms={module:'thptnq_rooms',stage:layout.stage,open:layout.open,
    furnished:layout.rooms.filter(r=>r.status==='furnished').map(r=>r.number),
    closed:layout.closures.map(d=>d.id),deferred:layout.deferred};
  // Runtime installation owns its terrace too: the pinned campus packet,
  // including the collision digest used by FLAGGAME, stays byte-identical.
}

export function roomTerrace(layout,yard) {
  const r=layout.rooms[0],f=r.frame,ring=[[0,0],[r.width,0],[r.width,r.depth],[0,r.depth]].map(([x,z])=>{const p=roomPoint(r,x,z);return [p[0],p[2]];});
  return {id:'NQROOMS1_contents',kind:'straight',frame:{ox:f.a[0],oz:f.a[1],th:Math.atan2(f.n[0],f.n[1]),y0:0},ring,u0:r.u0,u1:r.u0+r.width,
    rows:[{d0:r.front-r.depth,d1:r.front,y:r.floor}],stairs:[],solidBelow:false,
    playerCollisionRing:NQ_PLAN.lot,playerSafePoints:yard.playerSafePoints,playerSolids:roomVolumes(layout)};
}

export function buildRoomContents({tier=3,night={value:0},plan=NQ_PLAN,tribute=false}={}) {
  const layout=roomContents(plan),K=createRoomBatch(tier,night);
  for(const r of layout.rooms)if(r.status==='furnished')furnishClassroom(K,r,{tribute});
  furnishLobby(K,layout.lobby);K.floor(layout.corridor);K.floor(layout.corridor,true);
  for(const d of layout.closures)closedLeaves(K,d);
  const built=K.finish();return {...built,layout,summary:{...built.summary,stage:layout.stage,open:layout.open,tribute,furnished:4,closed:layout.closures.length}};
}

export async function installRoomContents(hp) {
  if(!hp?.scene||!hp.world?.lmProc?.planned?.thptnq?.info?.campus?.rooms||hp.world.nqRooms)return null;
  const {NIGHT_U}=await import('../daynight.js');
  const built=buildRoomContents({tier:hp.tier,night:NIGHT_U,tribute:!!hp.nq?.state().decorOn});
  const yard=hp.world.decks.terraces.find(t=>t.playerCollisionRing);
  hp.world.decks.addTerrace(roomTerrace(built.layout,yard));
  hp.scene.add(built.group);hp.world.nqRooms=built;
  hp.world.lmProc.built.thptnq_rooms={...built.summary,gpu:hp.gpu};
  return built;
}

// The main-thread module is imported by the existing landmark loader, while
// worker builds only register JSON collision metadata. boot-ready follows __hp.
if(!globalThis.__LM_WORKER&&typeof globalThis.addEventListener==='function'&&/^https?:$/.test(globalThis.location?.protocol??'')){
  globalThis.addEventListener('hp3d:boot-ready',()=>{
    installRoomContents(globalThis.__hp).catch(error=>{if(globalThis.__hp?.world)globalThis.__hp.world.nqRoomsError=error.message;console.error('[nqrooms1]',error);});
  },{once:true});
}
