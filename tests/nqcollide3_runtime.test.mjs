await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const path=await import('node:path');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const root=path.resolve(process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const A=await import('../tools/qa/nqcampus/collision_audit.mjs');
const {buildNav}=await import('../tools/qa/nqcampus/cam_audit.mjs');
const {standableCensus}=await import('../tools/qa/nqcampus/collision_certificate.mjs');
const p=await A.prepare(root),nav=buildNav(p.ctx,{boundaryApron:1,start:p.ctx.SITE.gate,playerBlocked:p.playerBlocked}),ret=A.returnableKeys(nav);
const points=p.ctx.b.pend.terraces.flatMap(t=>t.playerSafePoints??[]);
const checks={blocked:q=>p.playerBlocked(q.x,q.z,q.y,.45),reachable:q=>A.pointStatus(p.ctx,nav,q,p.playerBlocked).reachable,returnable:q=>ret.has(A.pointStatus(p.ctx,nav,q,p.playerBlocked).node)};

test('NQCOLLIDE3 twelve upper shell bays resist three seconds of production movement',()=>{
  const rows=A.movementChecks(p,nav).floorTwo;assert.equal(rows.length,12);
  assert.deepEqual(rows.filter(q=>q.entered).map(q=>q.id),[]);
});

test('NQCOLLIDE3 S8/S9 pocket seeds are solid and recover to the gate in ONE frame',()=>{
  for(const start of [{x:-222.95,y:2.08,z:245.30},{x:-205.95,y:2.08,z:311.55},{x:-208.2,y:2.08,z:308.3}]){
    assert.ok(checks.blocked(start),'the enclosed pocket must not remain standable');
    const r=A.atomicRecovery(p.host,start,checks);assert.ok(r.pass,JSON.stringify(r));
  }
});

test('NQCOLLIDE3 the J1-adjacent saved pose uses a declared same-floor gate point',()=>{
  assert.ok(points.length>50&&points.length<1000,'finite baked table required');
  const start={x:-269.3731234457727,y:6.13,z:257.84555090305844};
  const r=A.atomicRecovery(p.host,start,checks);assert.equal(r.startBlocked,true);assert.ok(r.pass,JSON.stringify(r));
  assert.ok(points.some(q=>Math.hypot(q.x-r.end.x,q.z-r.end.z)<1e-7&&Math.abs(q.y-r.end.y)<.001),'no runtime lattice targets');
  const candidates=points.filter(q=>Math.abs(q.y-start.y)<=.1&&!checks.blocked(q));
  const distance=q=>(q.x-start.x)**2+(q.z-start.z)**2+(q.y-start.y)**2;
  assert.ok(Math.abs(distance(r.end)-Math.min(...candidates.map(distance)))<1e-6,'nearest declared same-floor target');
});

test('NQCOLLIDE3 all stable spawn surfaces are in the gate component, including old closed shells',()=>{
  const census=standableCensus(p.ctx,nav);assert.ok(census.nodes>100000);
  assert.deepEqual(census.byZone,{},JSON.stringify(census.byZone));
  assert.equal(census.disconnected.length,0);
});

test('NQCOLLIDE3 old closed-shell saves recover in one frame, using another floor only when necessary',()=>{
  for(const start of [{x:-270.6,y:2.08,z:236.395},{x:-197,y:6.58,z:304}]){
    assert.equal(checks.blocked(start),true);
    const r=A.atomicRecovery(p.host,start,checks);
    assert.equal(r.frames,1);assert.equal(r.stillBlocked,false);assert.equal(r.mainComponent,true);assert.equal(r.canReturn,true);
    const same=points.filter(q=>Math.abs(q.y-start.y)<=.1&&!checks.blocked(q));
    assert.equal(r.sameFloor,same.length>0);
    const candidates=same.length?same:points.filter(q=>!checks.blocked(q));
    const distance=q=>(q.x-start.x)**2+(q.y-start.y)**2+(q.z-start.z)**2;
    assert.ok(Math.abs(distance(r.end)-Math.min(...candidates.map(distance)))<1e-6);
  }
});

test('NQCOLLIDE3 every baked rescue point is collision-free and returnable',()=>{
  assert.ok(points.length>50);
  for(const q of points){assert.ok(checks.reachable(q),JSON.stringify(q));assert.ok(checks.returnable(q));assert.equal(checks.blocked(q),false);}
  for(const r of A.stairRoutes(p.ctx))assert.ok(A.followMovementRoute(p.host,r.points).pass,r.id);
  assert.ok(A.wideLaneProof(p).every(q=>q.pass),'1.2 m J1 and D6 lanes');
});

test('NQCOLLIDE3 declared recovery prefers the same floor, falls back, loads late and leaves other landmarks unchanged',async()=>{
  const fp=await import(pathToFileURL(path.join(root,'js/footprints.js')));assert.equal(typeof fp.playerVolumeIndex,'function');
  const world={decks:{terraces:[],yAt:(x,z,ref)=>ref},resolveCollisions(){}};
  const v=fp.playerVolumeIndex(world),outside={x:50,y:2,z:50};assert.equal(v.rescue(outside),false);assert.deepEqual(outside,{x:50,y:2,z:50});
  const ring=[[-1,-1],[1,-1],[1,1],[-1,1]],safe=[{x:10,y:2,z:0},{x:1.5,y:6,z:0}];
  world.decks.terraces.push({playerSolids:[{ring,y0:0,y1:9}],playerSafePoints:safe});
  const ground={x:0,y:2,z:0};assert.equal(v.rescue(ground),true);assert.deepEqual(ground,safe[0]);
  const upper={x:0,y:6,z:0};assert.equal(v.rescue(upper),true);assert.deepEqual(upper,safe[1]);
  const fallback={x:0,y:4,z:0};assert.equal(v.rescue(fallback),true);assert.deepEqual(fallback,safe[1]);
  assert.equal(v.canStep({x:-2,y:2,z:0},0,0,6),false,'check incoming and destination heights');
  const far={x:50,y:2,z:50};v.pushOut(far);assert.deepEqual(far,outside);
  world.decks.terraces=[];assert.equal(v.rescue({x:0,y:2,z:0}),false,'live plan replacement drops old volumes');
});

test('NQCOLLIDE3 the real room controller rescues L1/L2 outdoor exit poses before yielding',async()=>{
  const {host,fixtureRooms}=await import('./nq/fixtures/nq01/rooms.test.mjs');
  const {createNqInterior}=await import(pathToFileURL(path.join(root,'js/nq/interior/controller.js')));
  const fs=await import('node:fs'),strings=JSON.parse(fs.readFileSync(new URL('../content/nq/interior.json',import.meta.url),'utf8'));
  assert.ok(points.length>50,'exit rescue must use the certified table');
  for(const y of [2.08,6.13])for(const room of ['nq_hanh_lang','nq_lop_hoc']){
    const h=host(),start={x:-269.3731234457727,y,z:257.84555090305844};h.game.world=p.ctx.world;h.game.surfaceY=p.ctx.surfaceY;
    h.game.pState.pos={...start};h.game.cam={yaw:.5};
    const c=createNqInterior(h.game,{...h.options,rooms:fixtureRooms().rooms,strings});
    assert.equal(await c.enter(room,{exit:{...start,yaw:0}}),true);await c.leave();
    assert.equal(checks.blocked(h.game.pState.pos),false);assert.ok(checks.reachable(h.game.pState.pos));assert.ok(Math.abs(h.game.pState.pos.y-y)<.1);
    await c.dispose();
  }
});
