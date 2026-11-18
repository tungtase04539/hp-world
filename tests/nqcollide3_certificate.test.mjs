await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const path=await import('node:path');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const root=path.resolve(process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const A=await import(pathToFileURL(path.join(root,'tools/qa/nqcampus/collision_audit.mjs')));
const C=A;

test('NQCOLLIDE3 schema-3 gate requires sixty distinct blocked recovery starts and an exhaustive census',()=>{
  const r={schema:3,protectedRemoved:0,zones:{},newlyDisconnectedNodes:0,returnToGate:{branchCannotReturn:[]},anchors:[],geometryUnchanged:true,
    movement:{branch:{floorTwo:Array.from({length:12},()=>({entered:false}))}},
    frameProof:{branch:{recovery:Array.from({length:20},(_,x)=>({start:{x,y:2,z:0},frames:1,startBlocked:true,pass:true})),stairs:['S2_up','S2_down','S8_up','S8_down','S9_up','S9_down'].map(id=>({id,pass:true}))},nonCampus:['street','raised_deck','low_slab'].map(id=>({id,frames:320,identical:true})),notDone:[]}};
  const codes=A.safetyGate(r).failures.map(q=>q.code);
  for(const code of ['insufficient_rescue_samples','standable_islands','missing_safe_points','rescue_group_incomplete','interior_exit_failed'])assert.ok(codes.includes(code),code);
});

test('NQCOLLIDE3 a public zone label alone cannot excuse removing a yard point',()=>{
  assert.equal(typeof C.removalWitness,'function');
  const ctx={POLY:[[0,0],[20,0],[20,20],[0,20]],b:{pend:{solids:[],terraces:[]}},E:Object.fromEntries(['D1','D3','D6','D7','D8','J1','J2'].map(id=>[id,{poly:[[1,1],[3,1],[3,3],[1,3]],yard_face:[[1,1],[3,1]],eave:8,upperFloor:4}]))};
  assert.equal(C.removalWitness(ctx,{x:10,y:2.08,z:10,zone:'g_D7'}),null);
  assert.equal(C.removalWitness(ctx,{x:10,y:6.13,z:10,zone:'J1_deck'}),null);
  const shell=C.removalWitness(ctx,{x:2,y:2.08,z:2});assert.equal(shell.kind,'shell_interior_contact');
  assert.equal(C.removalWitness(ctx,{x:-.01,y:2.08,z:2}),null,'no waiver outside the campus');
});

test('NQCOLLIDE3 witness measures the actual underside; high-clearance space is protected',()=>{
  assert.equal(typeof C.removalWitness,'function');
  const ctx={POLY:[[0,0],[20,0],[20,20],[0,20]],E:Object.fromEntries(['D1','D3','D6','D7','D8','J1','J2'].map(id=>[id,{poly:[[15,15],[17,15],[17,17],[15,17]],yard_face:[[15,15],[17,15]],eave:8,upperFloor:4}])),b:{pend:{solids:[],terraces:[{id:'S8_landing',ring:[[4,4],[8,4],[8,8],[4,8]],frame:{ox:0,oz:0,th:0},rows:[{d0:4,d1:8,y:4.065}]}]}}};
  assert.equal(C.removalWitness(ctx,{x:6,y:2.08,z:6}).kind,'landing_pocket');
  ctx.b.pend.terraces[0].rows[0].y=5;assert.equal(C.removalWitness(ctx,{x:6,y:2.08,z:6}),null);
  ctx.b.pend.terraces[0].rows[0].y=2.08;assert.equal(C.removalWitness(ctx,{x:6,y:2.08,z:6}),null,'standing on a tread is not standing below its underside');
});

test('NQCOLLIDE3 an open stair well with sufficient headroom is not an empty room',()=>{
  const far={poly:[[15,15],[17,15],[17,17],[15,17]],yard_face:[[15,15],[17,15]],eave:8,upperFloor:4};
  assert.equal(typeof C.removalWitness,'function');
  const ctx={POLY:[[0,0],[20,0],[20,20],[0,20]],E:Object.fromEntries(['D1','D3','D6','D7','D8','J1','J2'].map(id=>[id,{...far}])),b:{pend:{solids:[],terraces:[
    {id:'D7_room_0',ring:[[1,1],[3,1],[3,9],[1,9]]},
    {id:'S8_upper',ring:[[4,4],[8,4],[8,8],[4,8]],frame:{ox:0,oz:0,th:0},rows:[{d0:4,d1:8,y:6.13}]}
  ]}}};
  ctx.E.D7={poly:[[0,0],[10,0],[10,10],[0,10]],yard_face:[[0,0],[10,0]],eave:8,upperFloor:4};
  assert.equal(C.removalWitness(ctx,{x:6,y:2.08,z:6,zone:'g_D7'}),null);
});

test('NQCOLLIDE3 the survey boundary apron includes the real open lane without changing the default graph domain',async()=>{
  const {buildNav}=await import(pathToFileURL(path.join(root,'tools/qa/nqcampus/cam_audit.mjs')));
  assert.equal(typeof C.removalWitness,'function');
  const ctx={POLY:[[0,0],[10,0],[10,10],[0,10]],SITE:{gate:{x:5,z:5},sideGate:{x:5,z:0},gateWalkways:[],yard:{centre:{x:5,z:5}}},block:()=>false,surfaceY:()=>2.08,b:{decks:{yAt:()=>2.08}}};
  const ordinary=buildNav(ctx,{street:0,step:.25}),apron=buildNav(ctx,{street:0,step:.25,boundaryApron:1});
  assert.equal(ordinary.allowed(-.5,5),false);assert.equal(apron.allowed(-.5,5),true);
  assert.equal(apron.allowed(-1.01,5),false);assert.ok(apron.list.some(n=>n.x<0));
});
