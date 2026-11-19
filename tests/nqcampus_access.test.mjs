await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const probe=await import('../tools/qa/nqcampus/probe.mjs');

if(process.env.NQCAMPUS_TEST_CHILD!=='1'){
  const layouts=[];
  for(const tier of [0,1,2,3])test('NQCAMPUS A1 capsule access and support T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQCAMPUS_TEST_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{cwd:probe.ROOT,env,encoding:'utf8',timeout:180000,maxBuffer:8<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);layouts.push(r.stdout.match(/NQCAMPUS_LAYOUT (\w+)/)?.[1]);
  });
  test('T0 through T3 retain identical collision, routes, plants and support',()=>{assert.equal(layouts.length,4);assert.ok(layouts.every(Boolean));assert.equal(new Set(layouts).size,1);});
}else{
  const built=await probe.buildTarget();
  const {createHash}=await import('node:crypto');
  // INTEG2 (STAIRCAM1 merge): terrace.stairCameras is camera-only payload built from the emitted render faces of each
  // stair hall, so it follows the tier's detail level by design. Collision, routes, plants, support and every other
  // terrace field (including the camera walls/roofs) stay in the cross-tier identity hash.
  console.log('NQCAMPUS_LAYOUT '+createHash('sha256').update(JSON.stringify({solids:built.pend.solids,colliders:built.pend.colliders,plants:built.pend.plants.map(([,x,z,o])=>[x,z,o.h,o.r]),surfaces:built.pend.terraces.map(({stairCameras,...t})=>t),routes:built.info.campus?.routes})).digest('hex'));
  test('both Me Linh entries, side gate, d1, centre and both verandas retain capsule clearance',()=>console.log('NQCAMPUS_ACCESS '+JSON.stringify(probe.accessGate(built))));
  test('red stair treads and landings install continuous production deck support',async()=>{
    assert.ok(built.info.campus,'missing stair access');console.log('NQCAMPUS_SUPPORT '+JSON.stringify(await probe.supportGate(built)));
  });
  test('a veranda blocker mutation is rejected by sampled routes',async()=>{
    assert.ok(built.info.layout?.version===4,'missing veranda access');
    const {buildRoutes}=await import('../tools/qa/nqcampus/routes.mjs');
    const P=buildRoutes(built).routes.S2,q=P.at(-7),ring=[[q[0]-1,q[1]-1],[q[0]+1,q[1]-1],[q[0]+1,q[1]+1],[q[0]-1,q[1]+1]];
    built.pend.solids.push({ring,h:8});assert.throws(()=>probe.accessGate(built),error=>{assert.match(error.message,/clearance|route/);console.log('NQCAMPUS_MUTATION '+JSON.stringify({tier:built.k.tier,kind:'blocked-veranda',error:error.message}));return true;});built.pend.solids.pop();probe.accessGate(built);
  });
  test('worker/cache/fallback plain plans keep identical plants, surfaces and collision',async()=>{
    assert.ok(built.info.campus,'missing serialized campus access');
    const source=probe.readTarget('js/lm/index.js'),start=source.indexOf('  function installPlan(e, p) {'),end=source.indexOf('  // The fallback',start);
    assert.ok(start>=0&&end>start,'production installer anchors');
    const plans=[];
    for(const mode of ['fallback','worker','cache']){
      const p={solids:built.pend.solids,colliders:built.pend.colliders,plants:built.pend.plants,terraces:built.pend.terraces,info:built.info};
      plans.push(mode==='fallback'?p:mode==='worker'?structuredClone(p):JSON.parse(JSON.stringify(p)));
    }
    assert.deepEqual(plans[0],plans[1]);assert.deepEqual(plans[1],plans[2]);
    const {makeDeckIndex}=await import(new URL('../js/bridges.js',new URL('file://'+built.root+'/tests/')));
    const installed=[];
    for(const p of plans){
      const plants=[],colliders=[],lmSolids=[],world={lmMasses:[],decks:makeDeckIndex([])},state={planned:{},layout:{}};
      const deps={LAND_H:2,lmSolids,colliders,lmSolid:(ring,key)=>lmSolids.push({ring,key}),addCollider:(x,z,r)=>colliders.push({x,z,r}),veg:{plant:(...args)=>plants.push(args)}};
      const install=new Function('suppress','state','deps','scene','world','performance','return ('+source.slice(start,end)+')')(()=>({}),state,deps,{},world,{now:()=>0,measure:()=>{}});
      install({name:'thptnq',target:{key:'thptnq'},mod:built.mod},p);
      assert.equal(plants.length,15);assert.equal(world.decks.terraces.length,p.terraces.length);assert.equal(colliders.length,27); // NQFENCE1 item 4: four boundary pots; identical positions/collisions at every tier.
      assert.equal(lmSolids.length,p.solids.length);assert.equal(world.lmMasses.length,p.solids.length+p.terraces.length);
      installed.push({plants,colliders,lmSolids,surfaces:world.decks.terraces});
    }
    assert.deepEqual(installed[0],installed[1]);assert.deepEqual(installed[1],installed[2]);
  });
  test('production suppression retires only the measured legacy north-body circle',()=>{
    assert.ok(built.info.campus,'missing replacement campus');
    const source=probe.readTarget('js/lm/index.js'),start=source.indexOf('function suppress(name, T, extra, deps, scene) {'),end=source.indexOf('  return rep;\n}',start)+'  return rep;\n}'.length;
    assert.ok(start>=0&&end>start);const suppress=new Function('return ('+source.slice(start,end)+')')();
    const ghost={x:-246.20836958125474,z:231.53429417941638,r:7.6},pole={...built.site.SITE.flagpole},nearby={x:ghost.x+1,z:ghost.z,r:7.6};
    const colliders=[ghost,pole,nearby],world={lmMasses:[]},scene={children:[],getObjectByName:()=>null};
    const result=suppress('thptnq',{key:'thptnq',legacy:{}},built.mod.suppress,{world,colliders,lmSolids:[]},scene);
    assert.equal(result.colliders,1);assert.equal(ghost.x,1e7);assert.equal(ghost.z,1e7);
    assert.equal(pole.x,built.site.SITE.flagpole.x);assert.equal(nearby.x,-245.20836958125474);
  });
}
