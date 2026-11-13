await import('../net/register.mjs');
const [{default:test},{default:assert},{default:fs},{createHash},THREE,world,integration,transit,{diffPrograms}]=await Promise.all([
  import('node:test'),import('node:assert/strict'),import('node:fs'),import('node:crypto'),import('three'),
  import('../../js/v2/world_meshes.js'),import('../../js/v2/integration/world.js'),import('../../js/v2/vehicle_kit_transit.js'),
  import('../../tools/qa/v2fix2_programs.mjs')]);
const read=name=>JSON.parse(fs.readFileSync(new URL('./fixtures/v2fix2/'+name,import.meta.url)));
const baseline=read('material_baseline.json'),table=read('key_table.json');
const tables=Object.fromEntries(['transit','transit_geo'].map(name=>[name,JSON.parse(fs.readFileSync(new URL('../../content/v2/'+name+'.json',import.meta.url)))]));
const hash=value=>createHash('sha256').update(value).digest('hex');
const textureState=m=>Object.fromEntries(baseline.textureKeys.map(k=>[k,m[k]?{type:m[k].constructor.name,colorSpace:m[k].colorSpace,channel:m[k].channel,wrapS:m[k].wrapS,wrapT:m[k].wrapT,minFilter:m[k].minFilter,magFilter:m[k].magFilter}:null]));
const snapshot=m=>({type:m.type,color:m.color?.toArray()??null,emissive:m.emissive?.toArray()??null,
  state:Object.fromEntries(baseline.stateKeys.filter(k=>m[k]!==undefined).map(k=>[k,m[k]])),textures:textureState(m)});
const parameters=m=>({defines:Object.entries(m.defines??{}).sort(),flags:Object.fromEntries(baseline.parameterKeys.map(k=>[k,m[k]??null])),
  textures:Object.fromEntries(baseline.textureKeys.map(k=>[k,m[k]?{channel:m[k].channel,colorSpace:m[k].colorSpace}:null]))});
const identity=m=>JSON.stringify([m.type,m.customProgramCacheKey(),parameters(m)]);
function source(m){
  const lib=m.isMeshStandardMaterial?THREE.ShaderLib.standard:THREE.ShaderLib.basic;
  const shader={vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader,uniforms:{}};m.onBeforeCompile(shader);
  return {vertexHash:hash(shader.vertexShader),fragmentHash:hash(shader.fragmentShader)};
}
function withProducers(tier,run){
  let pos={x:0,z:0};const scene=new THREE.Scene();
  const producer=integration.shareI1StreetPrograms(world.startWorldMeshes({tables,tier,scene,nowMs:()=>0,player:{pos:()=>pos}},
    {surfaceY:()=>0,pState:{pos:{y:0}}}),tier);
  const materials=new Set();let body,display;
  try{
    for(const row of producer.plan){pos=row.pose;producer.update();producer.root.traverse(o=>{if(o.material)materials.add(o.material);});}
    body=transit.buildBusGeometry({profile:'T'+tier});
    display=body.userData.resources.createDisplayBatch({doc:globalThis.document,entries:[{routeNumber:tables.transit.routes[0].id,destination:'',matrix:new THREE.Matrix4()}]});
    materials.add(body.userData.resources.material);materials.add(display.material);
    return run([...materials]);
  }finally{display?.dispose();body?.dispose();producer.dispose();assert.equal(scene.children.length,0);}
}

test('V2FIX2 T3 v2 program identities fit the T3 allowance',()=>withProducers(3,materials=>{
  const n=new Set(materials.map(identity)).size,limit=table.limits[3];
  assert.ok(n<=limit,'V2FIX2 T3 v2 program identities '+n+' > '+limit);
}));
test('V2FIX2 T2 v2 program identities fit the T2 allowance',()=>withProducers(2,materials=>{
  const n=new Set(materials.map(identity)).size,limit=table.limits[2];
  assert.ok(n<=limit,'V2FIX2 T2 v2 program identities '+n+' > '+limit);
}));
test('V2FIX2 T0/T1 identities remain exactly the pinned BASE identities',()=>{
  for(const tier of [0,1])withProducers(tier,materials=>{
    assert.deepEqual([...new Set(materials.map(identity))].sort(),[...new Set(baseline.tiers[tier].rows.map(r=>r.identity))].sort());
  });
});
test('V2FIX2 every shared key retains equal complete shader source and defines at every tier',()=>{
  for(const tier of [0,1,2,3])withProducers(tier,materials=>{
    const programs=new Map();
    for(const material of materials){
      const key=identity(material),shader=source(material);
      if(programs.has(key))assert.deepEqual(shader,programs.get(key),'sharing must not collapse different shader source at T'+tier);
      programs.set(key,shader);
      const expected=baseline.tiers[tier].rows.find(r=>r.name===material.name);
      assert.ok(expected,'attributed producer '+material.name);
      assert.deepEqual(shader,{vertexHash:expected.vertexHash,fragmentHash:expected.fragmentHash},'shader source unchanged: '+material.name);
      assert.deepEqual(parameters(material),expected.parameters,'program parameters unchanged: '+material.name);
    }
  });
});
test('V2FIX2 material colours, opacity, maps, other uniforms and ownership remain unchanged',()=>{
  for(const tier of [0,1,2,3])withProducers(tier,materials=>{
    for(const material of materials)assert.deepEqual(snapshot(material),baseline.tiers[tier].rows.find(r=>r.name===material.name).snapshot,material.name);
    const opaque=materials.filter(m=>/^g15\.street\.(concrete|metal|soft)$/.test(m.name));
    assert.equal(new Set(opaque).size,3,'only programs are shared, never material instances');
    const other=opaque[1],original={color:other.color.getHex(),opacity:other.opacity,map:other.map};
    const texture=new THREE.Texture();
    try{opaque[0].color.setHex(0x123456);opaque[0].opacity=.57;opaque[0].map=texture;
      assert.deepEqual({color:other.color.getHex(),opacity:other.opacity,map:other.map},original);
    }finally{opaque[0].map=null;texture.dispose();}
  });
});
test('V2FIX2 sharing rejects different hooks, defines, maps and transparency before key alignment',()=>{
  // BASE has no optimisation helper, so its identity operation is already safe.
  const share=world.shareStreetSurfacePrograms??(materials=>materials);
  for(const change of [m=>{m.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=0.125;');};},
    m=>{m.defines={V2FIX2_OTHER:1};},m=>{m.map=new THREE.Texture();},m=>{m.transparent=true;},m=>{m.side=THREE.FrontSide;}]){
    const materials=['concrete','metal','soft'].map(name=>{const m=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide});m.name='g15.street.'+name;m.customProgramCacheKey=()=> 'g15-surface-'+name;return m;});
    try{change(materials[1]);const before=materials.map(m=>m.customProgramCacheKey());share(materials);
      assert.deepEqual(materials.map(m=>m.customProgramCacheKey()),before,'different source/state must never collapse');
    }finally{for(const m of materials){m.map?.dispose();m.dispose();}}
  }
});
test('V2FIX2 diff unions keys without mistaking union size for the budget delta',()=>{
  const owner={program:{name:'surface'},material:{type:'MeshStandardMaterial',name:'g15.street.concrete'},mesh:'cell',subsystem:'street',source:'js/v2/world_meshes.js'};
  const row=(id,keys,attribution={})=>({view:{id},programs:keys.length,programCacheKeys:keys,programAttribution:attribution});
  const on={tier:3,gpu:'fixture',rows:[row('a',['common','a'],{a:[owner]}),row('b',['common','a','b'],{a:[owner],b:[{program:{name:'orphan'},source:'unowned'}]})]};
  const off={tier:3,rows:[row('a',['common','old']),row('b',['common','old'])]};
  const d=diffPrograms(on,off);assert.equal(d.v2OnlyCount,2);assert.equal(d.programsOverBase,1);
  assert.equal(d.groups.find(g=>g.source==='js/v2/world_meshes.js').count,1);assert.equal(d.table.find(r=>r.cacheKey==='b').owners[0].program.name,'orphan');
  assert.equal(diffPrograms({...on,rows:[row('a',['common']),row('b',['common'])]},off).programsOverBase,0);
  assert.throws(()=>diffPrograms({...on,tier:2},off),/different tiers/);
  assert.throws(()=>diffPrograms({...on,rows:[]},off),/different views/);
});
