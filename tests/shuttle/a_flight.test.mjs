await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const fs=await import('node:fs');
const {flightAt,solveLaunch,TAU,flightOrientation}=await import('../../js/shared/shuttle_flight.js');
const {shuttleAt}=await import('../../js/shared/life.js');
test('drag flight reaches the exact 3D target, also in crosswind',()=>{
 for(const wind of [{x:0,z:0},{x:1.2,z:-.8}])for(const T of [700,1000,1600,2400]){
  const f={from:{x:2,y:.5,z:-3},to:{x:-4,y:.25,z:5},T,wind},p=flightAt(f,T);
  assert.ok(Math.hypot(p.x+4,p.y-.25,p.z-5)<.001);assert.equal(p.phase,1);
  const a=solveLaunch({dx:6,dy:-.25,T:T/1000,w:wind.x});assert.ok(Number.isFinite(a.v0y));
 }
 assert.equal(TAU,7/9.81);
});
test('feather drag apex is higher and earlier than the old equal-duration parabola',()=>{
 const f={from:{x:2,y:.5,z:0},to:{x:-2,y:.5,z:0},T:1600},o=flightOrientation(f,800);
 assert.ok(o.apexMs<800);assert.ok(flightAt(f,o.apexMs).y>.5+4.6*.8-2.875*.8*.8);
 assert.equal(flightOrientation(f,o.apexMs+120).flip,1);
 const p=shuttleAt({at:1000,from:0,to:1},2600);assert.equal(p.x,-2);assert.equal(p.due,2600);assert.ok(shuttleAt({at:1000,from:0,to:1},1800).y>1);
});
test('legacy, local play and server replay share one flight/rule graph',()=>{
 const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
 assert.match(read('../../js/shared/life.js'),/from '\.\/shuttle_flight.js'/);
 assert.match(read('../../server/src/game/shuttle2.js'),/shared\/shuttle_sim.js/);
 assert.match(read('../../js/shared/shuttle_sim.js'),/rendering only/);
});
