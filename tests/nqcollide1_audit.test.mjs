await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const path=await import('node:path');
const {pathToFileURL,fileURLToPath}=await import('node:url');
const root=path.resolve(process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const {buildNav}=await import(pathToFileURL(path.join(root,'tools/qa/nqcampus/cam_audit.mjs')));
const {movementHost,returnableKeys}=await import('../tools/qa/nqcampus/collision_audit.mjs');
const THREE=await import('three');

function fixture(block=()=>false){
  const SITE={gate:{x:10,z:6},yard:{centre:{x:2,z:6}},gateWalkways:[],sideGate:{x:0,z:6}};
  return {SITE,POLY:[[0,0],[12,0],[12,12],[0,12]],block,surfaceY:()=>2.08,b:{decks:{yAt:()=>2.08}}};
}

test('NQCOLLIDE1 main-component proof starts at the requested gate, never seeds the disconnected yard',()=>{
  const ctx=fixture(x=>x>=5&&x<=6),nav=buildNav(ctx,{step:.5,street:0,start:ctx.SITE.gate});
  assert.ok(nav.list.length>0);
  assert.ok(nav.list.every(n=>n.x>6),'a gate on the east must not claim the isolated west courtyard');
  assert.equal(nav.list.filter(n=>n.from===null).length,1,'one seed only');
});

test('NQCOLLIDE1 a blocked seed produces no claimed reachable nodes',()=>{
  const ctx=fixture(x=>x>8),nav=buildNav(ctx,{step:.5,street:0,start:ctx.SITE.gate});
  assert.equal(nav.list.length,0,'do not force a blocked gate into the graph');
});

test('NQCOLLIDE1 height-aware collision is applied even when a high deck bypasses the 2D solids',()=>{
  const ctx=fixture();ctx.surfaceY=()=>6.13;ctx.b.decks.yAt=()=>6.13;
  const nav=buildNav(ctx,{step:.5,street:0,start:{...ctx.SITE.gate,y:6.13},playerBlocked:(x,z,y)=>y>5&&x>=5&&x<=6});
  assert.ok(nav.list.length>0);
  assert.ok(nav.list.every(n=>n.x>6),'the upper floor must not bypass an explicit movement barrier');
});

test('NQCOLLIDE1 transition checks use the incoming foot height before a low slab can lift the player',()=>{
  const ctx=fixture();ctx.surfaceY=x=>x>=5&&x<=6?3:2.08;
  const nav=buildNav(ctx,{step:.5,street:0,start:ctx.SITE.yard.centre,playerBlocked:(x,z,y)=>x>=5&&x<=6&&y<2.5});
  assert.ok(nav.list.length>0);
  assert.ok(nav.list.every(n=>n.x<5),'checking only the destination height would pop the player onto the slab');
});

test('NQCOLLIDE1 a specified upper-floor start preserves its floor reference',()=>{
  const ctx=fixture();ctx.surfaceY=(x,z,ref)=>ref>5?6.13:2.08;ctx.b.decks.yAt=(x,z,ref)=>ref>5?6.13:2.08;
  const nav=buildNav(ctx,{step:.5,street:0,start:{...ctx.SITE.gate,y:6.13}});
  assert.ok(nav.list.length>0);assert.ok(nav.list.every(n=>n.y===6.13));
});

test('NQCOLLIDE1 zero collision changes preserve the existing traversal and prevent diagonal corner cuts',()=>{
  const ctx=fixture((x,z)=>(x===2.5&&z===6)||(x===2&&z===6.5));
  const nav=buildNav(ctx,{step:.5,street:0}),seed=nav.list.find(n=>n.from===null);
  assert.ok(seed);assert.equal(seed.x,2);assert.equal(seed.z,6);
  const diagonal=nav.key(seed.i+1,seed.j+1,seed.y);
  assert.ok(!seed.nb.includes(diagonal),'a blocked pair of cardinal steps cannot be cut diagonally');
});

function recoveryFixture(surfaceY=()=>2.08){
  const decks={yAt:()=>2.08,crossesParapet:()=>false,pushOutBelow(p){if(p.x<1)p.x=2;}};
  return movementHost({root,THREE,world:{decks},surfaceY,b:{pend:{solids:[],colliders:[],plants:[]}}});
}
test('NQCOLLIDE1 recovery probe executes the real post-collision speed cap instead of claiming an instant relocation',()=>{
  const h=recoveryFixture();h.place({x:0,y:2.08,z:0});const p=h.walk(0,0,1/60);
  assert.ok(Math.abs(p.x-.055)<1e-10,'idle displacement is capped to 3 m/s × 1.1 × dt');
  assert.equal(p.y,2.08);
});
test('NQCOLLIDE1 recovery probe exposes the lift after a partial push out from under a low slab',()=>{
  const h=recoveryFixture(x=>x<1?3:2.08);h.place({x:0,y:2.08,z:0});const p=h.walk(0,0,1/60);
  assert.ok(p.x<1,'the cap leaves the foot under the slab');
  assert.equal(p.y,3,'the unchanged grounding rule can still lift the foot in this frame');
});
test('NQCOLLIDE1 reverse reachability rejects a one-way pocket even when the gate can reach every node',()=>{
  const nav={list:[{k:'gate',from:null,nb:['a','safe']},{k:'a',from:'gate',nb:['b']},{k:'b',from:'a',nb:['a']},{k:'safe',from:'gate',nb:['gate']}]};
  assert.deepEqual([...returnableKeys(nav)].sort(),['gate','safe']);
});
