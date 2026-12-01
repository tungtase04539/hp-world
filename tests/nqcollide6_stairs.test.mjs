await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:path}=await import('node:path');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const root=path.resolve(process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const audit=await import('../tools/qa/nqcampus/collision_audit.mjs');
const target=await import(pathToFileURL(path.join(root,'tools/qa/nqcampus/collision_audit.mjs')));
const {stairEdgeRoutes,stairSurfaces,stairGroupId,zeroMarginStairSweep,underStairGroundProof}=await import('../tools/qa/nqcampus/collision_stairs.mjs');
const {frame}=await import('../tools/qa/nqlink/graph.mjs');
const {clip,uv}=await import('../js/lm/thptnq_geometry.js');
const p=await audit.prepare(root);

test('NQCOLLIDE6 the reported S9 tread advances onto its landing without rescue',()=>{
  const start={x:-207.09,y:3.899583333333333,z:310.66};
  const c=p.ctx.world.landmarkCollision,original=c.rescue;let rescues=0;
  c.rescue=(...a)=>{const yes=original(...a);if(yes)rescues++;return yes;};
  try{
    p.host.place(start);const end=p.host.walk(0,1,.5);
    assert.equal(rescues,0);assert.ok(Math.hypot(end.x-start.x,end.z-start.z)>.8,JSON.stringify({start,end}));
    assert.ok(end.y>=4.06);
  }finally{c.rescue=original;}
});

test('NQCOLLIDE6 every inner/centre/outer stair route works in both directions and pockets remain solid',()=>{
  const routes=stairEdgeRoutes(p.ctx);assert.equal(routes.length,18);
  for(const r of routes)assert.ok(audit.followMovementRoute(p.host,r.points,{secondsPerLeg:4,tolerance:.04}).pass,r.id);
  for(const start of [{x:-222.95,y:2.08,z:245.30},{x:-205.95,y:2.08,z:311.55},{x:-208.2,y:2.08,z:308.3}])assert.ok(p.volume.hits(start,.45).length,JSON.stringify(start));
  for(const q of audit.movementChecks(p).underStairs.filter(q=>q.requiresGuard))assert.ok(!q.popped&&!q.remainingUnder,q.id);
  const ground=underStairGroundProof(p);assert.ok(ground.points>1000);assert.deepEqual(ground.failed,[]);
});

test('NQCOLLIDE6 the full 0.1 m stair sweep has no stuck or rescue-only states',()=>{
  // owner 20/11: D6 corridor section and central stair. The historical
  // removalWitness assumes an empty upper D6 shell. Its new room wall clips
  // the far edge of the J1/J2 top treads: derive that exclusion from the plan,
  // never from the collision query. Keep every original stair in the sweep;
  // d6core1_stair_edges covers the three additional D6 flights independently.
  const d6=p.ctx.E.D6,f=frame(d6),room=clip(d6.poly,q=>uv(f,q)[1]+2.2,false);
  const legacy={...p,ctx:{...p.ctx,E:{...p.ctx.E,D6:{...d6,poly:room,upperFloor:0}},b:{...p.ctx.b,pend:{...p.ctx.b.pend,terraces:p.ctx.b.pend.terraces.filter(t=>!/^D6_(stair_|entrance_steps)/.test(t.id))}}}};
  const q=zeroMarginStairSweep(legacy);
  assert.equal(q.surfaces.length,stairSurfaces(legacy.ctx).length);
  assert.ok(q.points>10000);assert.equal(q.random.length,new Set(stairSurfaces(legacy.ctx).map(t=>stairGroupId(t.id))).size);
  for(const id of ['S1','S6','S7','S2_landing','S8_landing','S9_landing','D9','detail_Y5_step','detail_Y5_platform'])assert.ok(q.surfaces.some(s=>s.id===id),id);
  assert.ok(q.random.every(r=>r.frames===40000&&r.outsideFrames===0),JSON.stringify(q.random.filter(r=>r.frames!==40000||r.outsideFrames!==0)));
  assert.equal(q.stuck.length,0,JSON.stringify(q.stuck.slice(0,2)));
  assert.equal(q.rescueStates.length,0,JSON.stringify(q.rescueStates.slice(0,2)));
  assert.equal(q.rescuedMoves.length,0,JSON.stringify(q.rescuedMoves.slice(0,2)));
  assert.equal(q.pass,true);
});

test('NQCOLLIDE6 require-safe rejects missing, shortened, stuck or rescued stair sweeps',()=>{
  const r={schema:5,stairGround:{points:1126,failed:[]}},codes=()=>target.safetyGate(r).failures.filter(q=>q.code.startsWith('stair_'));
  assert.ok(codes().some(q=>q.code==='stair_sweep_incomplete'),'the old gate must not certify unmeasured edges');
  const q={spacing:.1,radius:.45,directions:8,directionFrames:30,walks:20,walkFrames:2000,surfaces:[{id:'S9_lower',points:10}],random:[{id:'S9',walks:20,frames:40000,outsideFrames:0}],stuck:[],rescueStates:[],rescuedMoves:[]};
  r.stairSweep={expectedSurfaces:['S9_lower'],expectedGroups:['S9'],base:structuredClone(q),branch:structuredClone(q)};
  assert.deepEqual(codes(),[]);
  for(const [mutate,code] of [
    [s=>s.directionFrames=29,'stair_sweep_incomplete'],
    [s=>s.random[0].frames=39999,'stair_sweep_incomplete'],
    [s=>s.random[0].outsideFrames=1,'stair_sweep_incomplete'],
    [s=>s.random[0].id='another_stair','stair_sweep_incomplete'],
    [s=>s.surfaces=[],'stair_sweep_incomplete'],
    [s=>s.stuck.push({start:{x:0,y:0,z:0}}),'stair_stuck'],
    [s=>s.rescueStates.push({start:{x:0,y:0,z:0}}),'stair_rescue_only'],
    [s=>s.rescuedMoves.push({start:{x:0,y:0,z:0}}),'stair_unexpected_rescue'],
  ]){r.stairSweep.branch=structuredClone(q);mutate(r.stairSweep.branch);assert.ok(codes().some(q=>q.code===code),code);}
});

test('NQCOLLIDE6 native stair evidence requires current hashes and all twelve completed keyboard lines',async()=>{
  assert.equal(typeof target.verifyNativeStairs,'function');
  const fs=await import('node:fs'),os=await import('node:os'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'nqcollide6-receipt-'));
  try{
    const runtimeSha=Object.fromEntries(audit.COLLISION_RUNTIME_FILES.map(f=>[f,'1'.repeat(64)]));
    const receipt={complete:true,tier:1,renderer:'ANGLE Metal Renderer: Apple',pageErrors:[],httpErrors:[],runtimeSha,stairs:{routes:[]}};
    for(const stair of ['S8','S9'])for(const line of ['inner','centre','outer'])for(const direction of ['up','down']){
      const id=stair+'_'+line+'_'+direction;receipt.stairs.routes.push({id,pass:true,reason:'complete',rescues:0,reached:10,waypoints:10,samples:[{input:1}]});fs.writeFileSync(path.join(dir,id+'.png'),'fixture');
    }
    const verify=r=>{fs.writeFileSync(path.join(dir,'capture.json'),JSON.stringify(r));return target.verifyNativeStairs({tier:1,hashes:{branch:runtimeSha}},dir);};
    assert.equal(verify(receipt).pass,true);
    for(const mutate of [r=>r.stairs.routes.pop(),r=>r.stairs.routes[0].rescues=1,r=>r.stairs.routes[0].reason='stalled',r=>r.runtimeSha['js/lm/thptnq_campus.js']='0'.repeat(64),r=>delete r.pageErrors,r=>r.httpErrors.push('404'),r=>r.renderer='SwiftShader']){
      const bad=structuredClone(receipt);mutate(bad);assert.equal(verify(bad).pass,false);
    }
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
