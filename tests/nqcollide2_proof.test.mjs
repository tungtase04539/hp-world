await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:path}=await import('node:path');
const {pathToFileURL,fileURLToPath}=await import('node:url');
const root=path.resolve(process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const audit=await import(pathToFileURL(path.join(root,'tools/qa/nqcampus/collision_audit.mjs')));
const THREE=await import('three');

function host(pushOutBelow,surfaceY=()=>2.08){
  const decks={terraces:[],yAt:surfaceY,crossesParapet:()=>false,pushOutBelow};
  return audit.movementHost({root,THREE,world:{decks},surfaceY,b:{pend:{solids:[],colliders:[],plants:[]}}});
}
const checks={blocked:p=>p.x<1,reachable:p=>p.x>=1,returnable:p=>p.x>=1};

test('NQCOLLIDE2 one-frame proof rejects the production speed-capped push-out',()=>{
  assert.equal(typeof audit.atomicRecovery,'function','audit must inspect the first frame');
  const h=host(p=>{if(p.x<1)p.x=2;}),p={x:0,y:2.08,z:0};
  const r=audit.atomicRecovery(h,p,checks);
  assert.equal(r.frames,1);assert.equal(r.startBlocked,true);
  assert.ok(Math.abs(r.end.x-.055)<1e-10);assert.equal(r.stillBlocked,true);assert.equal(r.pass,false);
  assert.ok(h.walk(0,0,6).x>=1,'six seconds would conceal the atomicity failure');
});

test('NQCOLLIDE2 a free same-floor endpoint on an island is not a successful rescue',()=>{
  assert.equal(typeof audit.atomicRecovery,'function');
  const h=host(()=>{}),r=audit.atomicRecovery(h,{x:0,y:6.13,z:0},{blocked:()=>false,reachable:()=>false,returnable:()=>false});
  assert.equal(r.sameFloor,true);assert.equal(r.stillBlocked,false);assert.equal(r.mainComponent,false);assert.equal(r.pass,false);
  const oneWay=audit.atomicRecovery(h,{x:0,y:6.13,z:0},{blocked:()=>false,reachable:()=>true,returnable:()=>false});
  assert.equal(oneWay.mainComponent,true);assert.equal(oneWay.canReturn,false);assert.equal(oneWay.pass,false,'gate-to-node reachability alone is insufficient');
});

test('NQCOLLIDE2 grounding onto a flight cannot pass same-floor recovery',()=>{
  assert.equal(typeof audit.atomicRecovery,'function');
  const r=audit.atomicRecovery(host(()=>{},()=>3),{x:0,y:2.08,z:0},{blocked:()=>false,reachable:()=>true,returnable:()=>true});
  assert.equal(r.end.y,3);assert.equal(r.sameFloor,false);assert.equal(r.pass,false);
});

function completeProof(){
  return {protectedRemoved:0,zones:{},newlyDisconnectedNodes:0,newlyDisconnectedComponents:[],returnToGate:{newCannotReturn:[],branchCannotReturn:[]},anchors:[],movement:{branch:{floorTwo:Array.from({length:12},()=>({entered:false}))}},
    frameProof:{branch:{recovery:Array.from({length:20},(_,x)=>({start:{x,y:2.08,z:0},frames:1,startBlocked:true,pass:true})),stairs:['S2_up','S2_down','S8_up','S8_down','S9_up','S9_down'].map(id=>({id,pass:true}))},nonCampus:['street','raised_deck','low_slab'].map(id=>({id,frames:320,identical:true})),notDone:[]}};
}

test('NQCOLLIDE2 strict gate rejects public-node loss even with zero isolated components',()=>{
  assert.equal(typeof audit.safetyGate,'function');
  const r=completeProof();assert.equal(audit.safetyGate(r).pass,true,'positive control');
  r.protectedRemoved=1;r.zones.J1_deck={protected:true,removed:1};
  const g=audit.safetyGate(r);assert.equal(g.pass,false);assert.equal(g.failures[0].code,'protected_nodes_removed');
  assert.deepEqual(g.failures[0].details,[{zone:'J1_deck',removed:1}]);
});

test('NQCOLLIDE2 gate counts one-way traps even at nodes absent from the base component',()=>{
  assert.equal(typeof audit.safetyGate,'function');
  const r=completeProof();r.returnToGate.branchCannotReturn=[{x:3,y:6.13,z:4}];
  assert.ok(audit.safetyGate(r).failures.some(q=>q.code==='one_way_traps'&&q.count===1));
});

test('NQCOLLIDE2 certificate needs 20 distinct blocked starts and complete stair/trace measurements',()=>{
  assert.equal(typeof audit.safetyGate,'function');
  const r=completeProof();r.frameProof.branch.recovery[19]=r.frameProof.branch.recovery[0];r.frameProof.branch.stairs.pop();r.frameProof.nonCampus.pop();
  const codes=audit.safetyGate(r).failures.map(q=>q.code);
  for(const code of ['insufficient_rescue_samples','missing_stair_route','missing_outside_traces'])assert.ok(codes.includes(code),code);
  r.frameProof.notDone=['room exits'];assert.ok(audit.safetyGate(r).failures.some(q=>q.code==='proof_not_done'));
});

test('NQCOLLIDE2 real-frame route cannot silently teleport past an obstruction',()=>{
  assert.equal(typeof audit.followMovementRoute,'function');
  const h=host(p=>{if(p.x>.2)p.x=.2;}),r=audit.followMovementRoute(h,[{x:0,y:2.08,z:0},{x:1,y:2.08,z:0}],{secondsPerLeg:.5});
  assert.equal(r.pass,false);assert.equal(r.legs[0].reached,false);assert.ok(r.end.x<=.2);assert.equal(r.frames,30);
  assert.ok(r.maxFrameDistance<=.055+1e-9);
});

test('NQCOLLIDE2 A/B capture manifest includes both movement and interior-exit hooks',()=>{
  assert.ok(Array.isArray(audit.COLLISION_RUNTIME_FILES),'a two-file overlay is no longer a valid base capture');
  for(const file of ['js/main.js','js/nq/interior/controller.js','js/footprints.js','js/lm/thptnq_campus.js','js/lm/thptnq_geometry.js'])assert.ok(audit.COLLISION_RUNTIME_FILES.includes(file),file);
  assert.equal(new Set(audit.COLLISION_RUNTIME_FILES).size,audit.COLLISION_RUNTIME_FILES.length);
});
