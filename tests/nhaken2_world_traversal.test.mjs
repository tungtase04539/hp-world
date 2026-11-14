await import('./net/register.mjs');
const {default:test} = await import('node:test');
const {default:assert} = await import('node:assert/strict');
const {spawnSync} = await import('node:child_process');
const {fileURLToPath,pathToFileURL} = await import('node:url');
const {readFile} = await import('node:fs/promises');
const path = await import('node:path');
const F = await import('../tools/qa/nhaken2/fixture.mjs');

if (!process.env.NHAKEN2_WORLD_CHILD) {
  for (const tier of [1,3]) test('K7 full production world: entry, three steps, centre, opposite exit T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NHAKEN2_WORLD_CHILD:'1'}; delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:240000,maxBuffer:4<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
  });
} else test('radius .35 m, .25 m samples: zero full-world capsule displacement',async()=>{
  globalThis.localStorage={getItem:()=>null,setItem(){},removeItem(){}};
  globalThis.matchMedia=()=>({matches:true});
  // Use the real world module, bypassing the net loader's world stub. All
  // collisions, fabric, garden, parcels and landmark publication remain live.
  // Raster/asset loading is irrelevant to the CPU capsule and stays offline.
  globalThis.fetch=async url=>{
    const u=new URL(url,'http://localhost/');
    assert.ok(u.protocol==='file:'||u.origin==='http://localhost','offline fixture');
    const p=u.protocol==='file:'?fileURLToPath(u):path.join(F.ROOT,u.pathname);
    try{return new Response(await readFile(p));}catch{return new Response('',{status:404});}
  };
  const create=document.createElement;
  document.createElementNS=(_ns,tag)=>({...create(tag),addEventListener(){},removeEventListener(){},setAttribute(){}});
  const T=await F.production('lib/three.module.js');
  const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
  MeshoptDecoder.useWorkers=()=>{}; // no GLB decoding in this offline collision test
  const {buildWorld}=await import(pathToFileURL(path.join(F.ROOT,'js/world.js')).href+'?nhaken2-world');
  assert.equal(typeof buildWorld,'function','real full world, never the loader stub');
  const scene=new T.Scene(),world=await buildWorld(scene);
  world.lmProc?.releaseIdle?.(); await world.lmProc?.done;
  assert.ok(!world.lmProc?.error,world.lmProc?.error);
  const th=Math.atan2(.631,.775),ground=world.groundHeightNoDeck(475,-153),samples=[];
  for(let z=-6.75;z<=6.75;z+=.25){
    const xw=475+z*Math.sin(th),zw=-153+z*Math.cos(th),p={x:xw,z:zw,y:ground};
    world.resolveCollisions(p,.35);
    const displacement=Math.hypot(p.x-xw,p.z-zw);
    samples.push({z,displacement});
    assert.equal(displacement,0,'full-world route blocked at local z='+z);
  }
  const apothem=5.2*Math.cos(Math.PI/8);
  for(const side of [-1,1])for(let s=0;s<3;s++){
    const z=side*(apothem+(s+.5)*.35),xw=475+z*Math.sin(th),zw=-153+z*Math.cos(th);
    assert.ok(Math.abs(world.decks.topAt(xw,zw,0)-ground-(3-s)*.18)<1e-6,'all three real step supports');
  }
  assert.ok(Math.abs(world.decks.topAt(475,-153,0)-ground-.54)<1e-6,'centre deck support');
  console.log('NHAKEN2_FULL_WORLD '+JSON.stringify({tier:+process.env.HP_TIER,radius:.35,spacing:.25,samples:samples.length,maxDisplacement:Math.max(...samples.map(p=>p.displacement))}));
});
