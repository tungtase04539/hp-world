await import('./net/register.mjs');
import {gitHas} from './helpers/env_gate.mjs';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {deriveRooms,roomPoint,floodRoom,closedPortals}=await import('../js/lm/thptnq_rooms_plan.js');
const {NQ_PLAN}=await import('../js/lm/thptnq_plan.js');
const {inside}=await import('../js/lm/thptnq_geometry.js');
const {roomContents,roomVolumes,D6_OPEN}=await import('../js/lm/thptnq_rooms.js');

test('production registers an independent room module after the last shell feature (fails on pinned base)',()=>{
  // Optional, owner-named negative control: missing Git input is an error, never a skip.
  if(process.env.NQROOMS_BASE)assert.ok(gitHas(process.env.NQROOMS_BASE+':js/lm/thptnq_campus.js'),'NQROOMS_BASE must exist');
  const source=process.env.NQROOMS_BASE?execFileSync('git',['show',process.env.NQROOMS_BASE+':js/lm/thptnq_campus.js'],{encoding:'utf8',timeout:15000}):readFileSync(new URL('../js/lm/thptnq_campus.js',import.meta.url),'utf8');
  assert.match(source,/registerCampusRooms\(k,campus,yardSurface\); \/\/ NQROOMS1/);
  assert.ok(source.indexOf('registerCampusRooms(k,campus,yardSurface)')>source.indexOf('k.solid=originalSolid;'));
});
test('D6 has P6–P9 and P24–P27, distinct enclosed floor areas and internal doors',()=>{
  const {rooms,lobby,corridor}=deriveRooms();
  assert.equal(rooms.length,8);
  assert.deepEqual(rooms.filter(r=>!r.level).map(r=>r.number),[6,7,8,9]);
  assert.deepEqual(rooms.filter(r=>r.level).map(r=>r.number),[27,26,25,24]);
  assert.deepEqual(rooms.filter(r=>!r.level).map(r=>r.number).sort((a,b)=>a-b),[6,7,8,9]);
  assert.deepEqual(rooms.filter(r=>r.level).map(r=>r.number).sort((a,b)=>a-b),[24,25,26,27]);
  for(const r of rooms){
    assert.ok(r.width>7&&r.depth>8);assert.ok(r.door.width>=1.6&&r.door.height>=2.9);
    assert.ok(r.door.x-r.door.width/2>.45&&r.door.x+r.door.width/2<r.width-.45);
    for(const [x,z]of [[0,0],[r.width,0],[r.width,r.depth],[0,r.depth]]){const p=roomPoint(r,x,z);assert.ok(inside([p[0],p[2]],NQ_PLAN.elements.D6.poly),r.id);}
    for(const other of rooms)if(other!==r&&other.level===r.level)assert.ok(r.u0+r.width<=other.u0||other.u0+other.width<=r.u0);
    assert.ok(r.u0+r.width<=lobby.u0+1e-8||r.u0>=lobby.u0+lobby.width-1e-8);
  }
  assert.ok(corridor.depth>=1.8);assert.ok(lobby.width>=6);
  assert.ok(Math.abs(corridor.front-corridor.depth-rooms[0].front)<1e-8,'ceiling edge meets the classroom threshold');
});
test('room placement follows translated and rotated runtime plan without a fixed world position',()=>{
  const plan=structuredClone(NQ_PLAN),a=.13,move=([x,z])=>[Math.cos(a)*x-Math.sin(a)*z+7,Math.sin(a)*x+Math.cos(a)*z-3];
  for(const e of Object.values(plan.elements))for(const key of ['poly','yard_face'])if(e[key])e[key]=e[key].map(move);
  const old=deriveRooms(),next=deriveRooms(plan);
  for(let i=0;i<old.rooms.length;i++){
    const p=roomPoint(old.rooms[i],2,2),q=roomPoint(next.rooms[i],2,2),expected=move([p[0],p[2]]);
    assert.ok(Math.hypot(q[0]-expected[0],q[2]-expected[1])<1e-7);
  }
});
test('capsule flood fill reaches every free room cell from the door; blocking mutation is rejected',()=>{
  for(const r of deriveRooms().rooms.filter(r=>!r.level)){
    const result=floodRoom(r);assert.ok(result.pass,JSON.stringify({id:r.id,...result}));
    assert.ok(result.cells>0);assert.ok(r.aisle>=1.2);
    assert.equal(floodRoom(r,{extra:[{x0:0,x1:r.width,z0:1.01,z1:1.15}]}).pass,false);
  }
});
test('fallback leaves cover regular facade portals and never stair portal bays',()=>{
  const doors=closedPortals();assert.equal(doors.length,24);
  for(const id of ['D7','D8'])for(const level of [0,1])for(const bay of [1,4,7,10])assert.ok(doors.some(d=>d.id===id+'_'+level+'_bay'+bay));
  assert.ok(!doors.some(d=>/D7_\d_bay(?:2|12)$|D8_\d_bay0$/.test(d.id)));
  assert.equal(doors.filter(d=>d.id.startsWith('D1_')).length,5);
  const layout=roomContents(),volumes=roomVolumes(layout);
  for(const d of layout.closures){const v=volumes.find(v=>v.id==='NQROOMS1_'+d.id);assert.ok(v&&v.y1-v.y0>=d.height);}
  if(!D6_OPEN)assert.ok(layout.closures.some(d=>d.id==='D6_main_closed'),'closed visible fallback while blanket blocker is retained');
});
