import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../net/register.mjs');
const THREE=await import('three');
const {createHomeScene}=await import('../../js/interior/home.js');
const {installCanvasStubs,snapshots,signature,materialSignature,cellLayout,digest}=await import('./fixtures/nx54/legacy_snapshot.mjs');
const {trackedLibrary,instrument,compile,meshes,costs,used,deferred,catalog}=await import('./fixtures/nx54/helpers.mjs');
const {paintLinear}=await import('../../js/gfx/materials/tokens.js');
const furniture=JSON.parse(fs.readFileSync(new URL('../../content/v2/furniture.json',import.meta.url),'utf8'));
installCanvasStubs();

test('NX54 binds the real ward synchronously before parenting or first render',()=>{
  const records=[];
  const port={version:1,bind(mesh,descriptor){
    assert.equal(this,port);assert.equal(mesh.parent,null);
    assert.equal(mesh.instanceColor,null,'bind must precede local colour allocation');
    assert.ok(Array.from(mesh.instanceMatrix.array).every(Number.isFinite));
    assert.equal(descriptor.cellId,'ward');assert.equal(descriptor.tier,3);
    assert.equal(descriptor.paint.length,mesh.count);
    records.push({mesh,descriptor,releases:0});const record=records.at(-1);
    return {material:mesh.material,route:'local',reason:'spy',release(){record.releases++;}};
  },stats:()=>({profile:'T3',closing:false}),dispose(){assert.fail('scene must not dispose caller port');}};
  let view;
  try{
    view=createHomeScene({furniture,houseId:'ward_bed',cell:'ward',tier:3,materialPort:port});
    assert.ok(records.length>0,'BASE regression: supplied synchronous port must bind before render');
    assert.equal(records.length,view.scene.children[0].children.length);
    assert.ok(records.every(r=>r.mesh.parent===view.scene.children[0]));
    let renders=0;
    view.render({getSize:v=>v.set(640,360),setRenderTarget(){},render(){renders++;assert.ok(records.length>0);}});
    assert.equal(renders,1);
  }finally{view?.dispose();view?.dispose();}
  assert.ok(records.every(r=>r.releases===1));
});

test('NX54 no-port legacy and six G7 cells T0–T3 equal immutable BASE signatures',async()=>{
  const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/nx54/legacy_signature.json',import.meta.url),'utf8'));
  assert.deepEqual(await snapshots(),fixture);
});

const adapter=()=>import('../../js/interior/home_material_port.js');
const renderer={getSize:v=>v.set(390,844),setRenderTarget(){},render(){},capabilities:{getMaxAnisotropy:()=>4}};
function spy(){
  const records=[];
  return {records,version:1,stats:()=>({profile:'T3',closing:false}),dispose(){assert.fail('caller port ownership');},bind(mesh,descriptor){
    const record={mesh,descriptor,releases:0};records.push(record);
    return {route:'local',reason:'spy',material:mesh.material,release(){record.releases++;}};
  }};
}
function target(t,{kind='metal',tier=3}={}){
  const port=spy();port.stats=()=>({profile:'T'+tier,closing:false});
  const view=createHomeScene({furniture,houseId:'ward_bed',cell:'ward',tier,materialPort:port});
  t.after(()=>view.dispose());
  const record=port.records.find(r=>r.descriptor.materialClass===kind);assert.ok(record,'real G7 '+kind);
  record.mesh.removeFromParent();record.mesh.instanceColor=null;
  return {...record,view};
}
async function owner(t,profile='T3',extra={}){
  const tracked=trackedLibrary({profile,...extra});
  const {createHomeMaterialPort}=await adapter();
  const port=await createHomeMaterialPort({library:tracked.library,profile});
  t.after(()=>{port.dispose();tracked.library.dispose();});
  return {...tracked,port};
}
const close=(...views)=>{for(const v of views){v?.dispose();v?.dispose();}};
const approx=(actual,expected,message)=>actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<2e-6,`${message} [${i}]: ${v} / ${expected[i]}`));

test('NX54 validates a ready synchronous v1 port before allocation; legacy never reads it',()=>{
  const canvases=installCanvasStubs(),good=spy();
  const invalid=[false,0,'',{},Promise.resolve(good),{...good,version:2},{...good,bind:async()=>{}},{...good,stats:async()=>({})},
    {...good,stats:()=>({profile:'T3',closing:true})},{...good,stats:()=>({profile:'T1',closing:false})},{...good,dispose:null}];
  for(const materialPort of invalid)assert.throws(()=>createHomeScene({furniture,houseId:'ward_bed',tier:3,materialPort}),TypeError);
  assert.equal(canvases.length,0,'invalid port allocated no canvas');
  const v=createHomeScene({get materialPort(){assert.fail('legacy read materialPort');}});v.dispose();
});

test('NX54 real XB3 T1/T3 composition preserves G7 paint, BRDF, maps, features, costs and programs',async()=>{
  const evidence=[],residency=[];
  for(const tier of [1,3]){
    const {createHomeMaterialPort}=await adapter(),{library,log}=trackedLibrary({profile:'T'+tier});
    const port=await createHomeMaterialPort({library,profile:'T'+tier}),wire=instrument(port),keys=new Map();
    const allocated=library.stats().allocated,programs=library.programKeys(),libraryKeys=new Set();
    try{
      for(const cell of Object.values(furniture.cells)){
        const options={furniture,tier,houseId:cell.houseId,cell:cell.id,reducedMotion:true},plain=createHomeScene(options),start=wire.records.length;
        let view;
        try{
          view=createHomeScene({...options,materialPort:wire.materialPort});
          const update={layout:cellLayout(furniture,cell),people:[{x:1,z:1,cell:cell.id}],hour:21};view.update(update);plain.update(update);
          const records=wire.records.slice(start).filter(r=>!r.releases),converted=records.filter(r=>r.route==='converted'),local=records.filter(r=>r.route==='local');
          assert.equal(records.length,meshes(view).length);assert.ok(converted.length);assert.ok(local.length);
          assert.deepEqual(costs(view),costs(plain));
          assert.equal(view.materialStats().converted,converted.length);assert.equal(view.materialStats().local,local.length);
          assert.equal(view.materialStats().bindings,records.length);assert.equal(view.materialStats().actors.local,1);
          assert.equal(port.stats().bindings,records.length);assert.equal(port.stats().converted,converted.length);
          const originals=new Map(meshes(plain).map(m=>[m.name,m]));
          for(const r of records){
            const {mesh,descriptor:d,material:m,route}=r,original=originals.get(mesh.name);
            assert.ok(original);assert.ok(Object.isFrozen(d)&&Object.isFrozen(d.paint)&&Object.isFrozen(d.state));
            assert.equal(d.cellId,cell.id);assert.equal(d.tier,tier);assert.equal(d.g7Radii,mesh.geometry.getAttribute('g7Radii'));
            assert.equal(d.paint.length,mesh.count);assert.ok(d.paint.every(p=>Object.isFrozen(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&n>=0&&n<=1)));
            assert.deepEqual(mesh.instanceMatrix.array,original.instanceMatrix.array);
            for(const attr of ['position','normal','uv','g7Radii'])assert.deepEqual(mesh.geometry.getAttribute(attr).array,original.geometry.getAttribute(attr).array);
            assert.deepEqual(mesh.geometry.index.array,original.geometry.index.array);
            for(const key of Object.keys(d.state))assert.equal(d.state[key],original.material[key]);
            const c=new THREE.Color();
            for(let i=0;i<mesh.count;i++){
              original.getColorAt(i,c);const rgb=c.getRGB({},THREE.SRGBColorSpace);approx(d.paint[i],[rgb.r,rgb.g,rgb.b],mesh.name+' final sRGB paint');
            }
            if(route==='converted'){
              assert.equal(d.materialClass,'metal');assert.equal(d.map,null);assert.equal(d.cutaway,false);assert.equal(d.uvMetres,null);
              assert.equal(mesh.instanceColor,null);assert.ok(m.userData.gfx);assert.ok(!log.materials.has(m));
              assert.ok(!view.resources().includes(m));assert.ok(![...log.materials].some(src=>view.resources().includes(src)));
              for(const key of Object.keys(d.state))assert.equal(m[key],d.state[key],key+' copied');
              assert.equal(m.side,THREE.DoubleSide);assert.equal(m.roughness,.42);assert.equal(m.metalness,.2);assert.equal(m.envMapIntensity,.35);
              const shader=compile(m),u=m.userData.nx54.uniforms;
              assert.equal(shader.uniforms.nx54Roughness,u.nx54Roughness);assert.equal(u.nx54Roughness.value,.42);assert.equal(u.nx54Metalness.value,.2);
              assert.equal(shader.uniforms.gfxWet,library.wet.uniform);
              assert.match(shader.vertexShader,/attribute vec2 g7Radii;/);
              assert.match(shader.vertexShader,/transformed.xz \*= mix\(g7Radii.y, g7Radii.x, position.y \+ 0.5\);/);
              assert.match(shader.vertexShader,/objectNormal.y \+= g7Radii.y - g7Radii.x;/);
              assert.match(shader.fragmentShader,/float roughnessFactor=nx54Roughness;/);assert.match(shader.fragmentShader,/roughnessFactor=nx54Roughness;/);
              assert.match(shader.fragmentShader,/float metalnessFactor=nx54Metalness;/);
              assert.ok(!shader.fragmentShader.includes('float roughnessFactor=gfxNumeric.b;'));
              assert.ok(!shader.fragmentShader.includes('roughnessFactor=vGfx0.z;'));
              assert.ok(!shader.fragmentShader.includes('float metalnessFactor=vGfx4.x>0.5?gfxColour.a:vGfx0.w;'));
              assert.match(shader.fragmentShader,/gfxAlbedoLin = vGfxTint;\nfloat gfxExposure=/,'absolute paint AFTER luminance clamp and BEFORE wet response');
              assert.ok(shader.fragmentShader.indexOf('gfxAlbedoLin = vGfxTint;')>shader.fragmentShader.indexOf('clamp(l,vGfx1.y,vGfx1.z)'));
              const tint=mesh.geometry.getAttribute('gfxTint'),aux=mesh.geometry.getAttribute('gfxAux');
              for(let i=0;i<mesh.count;i++){
                approx([tint.getX(i),tint.getY(i),tint.getZ(i)],paintLinear(d.paint[i]),'gfxTint exact linear paint');
                assert.deepEqual([aux.getX(i),aux.getY(i),aux.getZ(i),aux.getW(i)],[1,0,0,0]);
              }
              if(!keys.has(d.primitive))keys.set(d.primitive,new Set());keys.get(d.primitive).add(m.customProgramCacheKey());
              assert.ok(m.customProgramCacheKey().endsWith('|nx54-v1:metal:'+d.primitive));
              for(const src of log.materials){libraryKeys.add(src.customProgramCacheKey());assert.equal(m.onBeforeRender,src.onBeforeRender);}
            }else{
              assert.ok(mesh.instanceColor);assert.equal(d.map,mesh.material.map??null);
              assert.deepEqual(mesh.instanceColor.array,original.instanceColor.array);
              assert.deepEqual(materialSignature(m),materialSignature(original.material));
              if(d.map)assert.equal(d.uvMetres,d.materialClass==='decal'?null:d.materialClass==='fabric'?.5:d.finish?.includes('gach_bong')?.8:d.finish?.includes('gach_the')?.48:d.finish?.includes('men_60')?.6:1);
            }
          }
          assert.ok(local.some(r=>r.material.isMeshStandardMaterial),'valid G7 standard surfaces stay local');
          assert.deepEqual(view.scene.children.filter(o=>o.isLight).map(o=>[o.type,o.intensity,o.visible]),plain.scene.children.filter(o=>o.isLight).map(o=>[o.type,o.intensity,o.visible]));
          const resources=view.resources(),setCount=log.sets,attempts=wire.attempts;
          for(const hour of [12,17.5,21]){view.update({hour});view.setLights(hour===21);view.render(renderer);}
          assert.deepEqual(view.resources(),resources);assert.equal(log.sets,setCount);assert.equal(wire.attempts,attempts,'frames do not bind/allocate programs');
          evidence.push({tier,cell:cell.id,...costs(view),converted:converted.length,local:local.length,bindings:records.length});
        }finally{close(view,plain);}
        assert.equal(port.stats().bindings,0);assert.ok(wire.records.slice(start).every(r=>r.releases===1));
        assert.equal(library.stats().allocated,allocated);assert.equal(library.stats().pendingUploads,0);assert.deepEqual(library.programKeys(),programs);
      }
      assert.ok([...keys.values()].every(s=>s.size===1),'one key per primitive for fixed source/profile');assert.equal(libraryKeys.size,1);
      residency.push({profile:'T'+tier,capacities:8,allocatedBefore:allocated,allocatedAfter:library.stats().allocated,pendingUploads:library.stats().pendingUploads,keys:[...keys.values()].flatMap(s=>[...s])});
      assert.deepEqual(log.ids,[['flat:metal']]);assert.equal(log.disposals,0);assert.equal(log.releases,0);
      port.dispose();port.dispose();assert.equal(log.releases,1);assert.equal(port.stats().bindings,0);
    }finally{port.dispose();library.dispose();}
  }
  console.log('NX54_ROUTE_COST_TABLE '+JSON.stringify(evidence));
  console.log('NX54_RESIDENCY_TABLE '+JSON.stringify(residency));
});

test('NX54 mapping is exactly frozen metal:flat:metal and rejects changes before acquire',async t=>{
  const {HOME_MATERIAL_PORT_ADAPTER_VERSION,HOME_MATERIAL_IDS,createHomeMaterialPort}=await adapter();
  const {HOME_MATERIAL_PORT_VERSION}=await import('../../js/interior/home.js');
  assert.equal(HOME_MATERIAL_PORT_VERSION,1);assert.equal(HOME_MATERIAL_PORT_ADAPTER_VERSION,1);
  assert.deepEqual(HOME_MATERIAL_IDS,{metal:'flat:metal'});assert.ok(Object.isFrozen(HOME_MATERIAL_IDS));
  const {library,log}=trackedLibrary();t.after(()=>library.dispose());await library.ready;
  for(const materialIds of [null,{},[],Promise.resolve({metal:'flat:metal'}),{metal:'flat:glass'},{metal:'flat:metal',wood:'flat:metal'},
    {metal:catalog.materials[0].uid},Object.assign(Object.create({wood:'flat:metal'}),{metal:'flat:metal'}),{metal:'flat:metal',[Symbol('extra')]:1}]){
    await assert.rejects(createHomeMaterialPort({library,profile:'T3',materialIds}),TypeError);
  }
  for(const profile of [undefined,'T4','T1'])await assert.rejects(createHomeMaterialPort({library,profile}),TypeError);
  assert.equal(log.acquires,0);assert.equal(log.releases,0);
  const source=fs.readFileSync(new URL('../../js/interior/home_material_port.js',import.meta.url),'utf8');
  assert.doesNotMatch(source,/(?:from\s*|import\s*\()["'][^"']*(?:gfx\/|v2\/)/);
  assert.doesNotMatch(source,/library\.(?:tick|dispose|wet\.set)\s*\(/);
  const home=fs.readFileSync(new URL('../../js/interior/home.js',import.meta.url),'utf8');
  assert.doesNotMatch(home,/import[^\n]*home_material_port/);
});

test('NX54 descriptor validation uses actual identities, cardinalities, states and positive finite transforms',async t=>{
  const {port}=await owner(t),{mesh,descriptor:d}=target(t);
  const bad=[null,Promise.resolve(d),{...d,cellId:''},{...d,materialClass:'unknown'},{...d,tier:1},{...d,primitive:'cone'},{...d,primitive:d.primitive==='b'?'c':'b'},
    {...d,finish:3},{...d,cutaway:'maybe'},{...d,paint:d.paint.slice(1)},{...d,paint:d.paint.map(()=>['#2f6b5e'])},
    {...d,paint:d.paint.map(()=>[NaN,0,0])},{...d,paint:d.paint.map(()=>[0,-.1,0])},{...d,paint:d.paint.map(()=>[0,0,1.1])},
    {...d,g7Radii:mesh.geometry.getAttribute('g7Radii').clone()},{...d,map:new THREE.Texture()},{...d,uvMetres:1},
    {...d,state:{...d.state,type:'MeshLambertMaterial'}},{...d,state:{...d.state,roughness:NaN}},
    {...d,state:{...d.state,metalness:.55}},{...d,state:{...d.state,envMapIntensity:Infinity}},
    {...d,state:{...d.state,opacity:2}},{...d,state:{...d.state,side:THREE.FrontSide}},
  ];
  for(const desc of bad)assert.throws(()=>port.bind(mesh,desc),TypeError);
  const group=new THREE.Group();group.add(mesh);assert.throws(()=>port.bind(mesh,d),TypeError);group.remove(mesh);
  const oldMatrix=mesh.instanceMatrix.array[0];mesh.instanceMatrix.array[0]=NaN;assert.throws(()=>port.bind(mesh,d),TypeError);mesh.instanceMatrix.array[0]=oldMatrix;
  mesh.matrix.elements[0]=Infinity;assert.throws(()=>port.bind(mesh,d),TypeError);mesh.matrix.identity();
  mesh.instanceMatrix.array[0]=-oldMatrix;assert.throws(()=>port.bind(mesh,d),TypeError);mesh.instanceMatrix.array[0]=oldMatrix;
  const a=d.g7Radii,x=a.array[0];a.array[0]=NaN;assert.throws(()=>port.bind(mesh,d),TypeError);a.array[0]=x;
  const matrixCount=mesh.instanceMatrix.count;mesh.instanceMatrix.count--;assert.throws(()=>port.bind(mesh,d),TypeError);mesh.instanceMatrix.count=matrixCount;
  const radiiCount=a.count;a.count--;assert.throws(()=>port.bind(mesh,d),TypeError);a.count=radiiCount;
  mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(mesh.count*3),3);assert.throws(()=>port.bind(mesh,d),TypeError);mesh.instanceColor=null;
  assert.equal(port.stats().bindings,0);assert.deepEqual(port.stats().totals,{bindings:0,converted:0,local:0});
  const binding=port.bind(mesh,d);assert.equal(binding.material,mesh.material);binding.release();binding.release();
  assert.equal(port.stats().bindings,0);assert.throws(()=>port.bind(mesh,d),/already bound/);
});

test('NX54 untextured plastic and all excluded metal cases stay local with explicit reasons',async t=>{
  const {port}=await owner(t),reasons=[];
  for(const [change,expected] of [[()=>{},'unmapped_class'],[(m,d)=>{m.transparent=true;return {...d,state:{...d.state,transparent:true}};},'non_opaque'],
    [(m,d)=>({...d,cutaway:true}),'cutaway'],[(m,d)=>{m.map=new THREE.Texture();return {...d,map:m.map,uvMetres:1};},'textured']]){
    const {mesh,descriptor:d}=target(t,{kind:expected==='unmapped_class'?'plastic':'metal'}),old=mesh.material;
    const descriptor=change(mesh.material,d)??d,b=port.bind(mesh,descriptor);
    assert.equal(b.route,'local');assert.equal(b.reason,expected);assert.equal(b.material,old);assert.equal(mesh.material,old);
    assert.equal(mesh.geometry.getAttribute('gfxTint'),undefined);reasons.push(b);
  }
  assert.equal(port.stats().local,4);assert.deepEqual(port.stats().byReason,{unmapped_class:1,non_opaque:1,cutaway:1,textured:1});
  for(const b of reasons){b.release();b.release();}assert.equal(port.stats().bindings,0);
});

test('NX54 dark black, green and teal metal paint bypasses the luminance clamp without quantization',async t=>{
  const {port,library}=await owner(t);
  library.wet.set(1);
  for(const token of ['m.black','m.iron_green','fb.teal']){
    const {mesh,descriptor:d}=target(t),paint=new THREE.Color(furniture.materials.colours[token]).lerp(new THREE.Color(0xfff1d9),.1),rgb=paint.getRGB({},THREE.SRGBColorSpace);
    const descriptor={...d,paint:Array.from({length:mesh.count},()=>[rgb.r,rgb.g,rgb.b])},before=digest(descriptor.paint),b=port.bind(mesh,descriptor);
    const shader=compile(b.material),a=mesh.geometry.getAttribute('gfxTint');
    approx([a.getX(0),a.getY(0),a.getZ(0)],paintLinear([rgb.r,rgb.g,rgb.b]),token);
    assert.match(shader.fragmentShader,/gfxAlbedoLin = vGfxTint;\nfloat gfxExposure=/);assert.equal(mesh.geometry.getAttribute('gfxAux').getX(0),1);
    assert.equal(before,digest(descriptor.paint),'descriptor remains untouched');b.release();
  }
});

test('NX54 clone uniforms and extension hooks are scoped, source stays unchanged, T2M matches T2',async t=>{
  const {library,log}=trackedLibrary({profile:'T2M'});t.after(()=>library.dispose());
  const hook={value:.7};library.registerChunk('light_end',{id:'nx54-test-light',code:'reflectedLight.directDiffuse *= nx54TestLight;',uniforms:{nx54TestLight:hook}});
  const {createHomeMaterialPort}=await adapter(),port=await createHomeMaterialPort({library,profile:'T2M'});t.after(()=>port.dispose());
  const src=[...log.materials][0],before={state:materialSignature(src),uniforms:Object.fromEntries(Object.entries(src.userData.gfx.uniforms).map(([k,u])=>[k,{ref:u,value:u.value}]))};
  const a=target(t,{tier:2}),b=target(t,{tier:2}),ba=port.bind(a.mesh,a.descriptor),bb=port.bind(b.mesh,b.descriptor);
  try{
    assert.notEqual(ba.material,bb.material);assert.equal(ba.material.customProgramCacheKey(),bb.material.customProgramCacheKey());
    for(const k of Object.keys(src.userData.gfx.uniforms)){
      const u=ba.material.userData.gfx.uniforms[k],v=bb.material.userData.gfx.uniforms[k];
      if(k==='gfxWet'){assert.equal(u,library.wet.uniform);assert.equal(v,u);}else{assert.notEqual(u,v);assert.notEqual(u,src.userData.gfx.uniforms[k]);}
    }
    ba.material.userData.gfx.uniforms.gfxDebug.value=2;ba.material.userData.gfx.uniforms.gfxDetail.value[0]=99;
    assert.equal(bb.material.userData.gfx.uniforms.gfxDebug.value,0);assert.notEqual(bb.material.userData.gfx.uniforms.gfxDetail.value[0],99);
    const shader=compile(ba.material);assert.match(shader.fragmentShader,/reflectedLight.directDiffuse \*= nx54TestLight/);assert.equal(shader.uniforms.nx54TestLight,hook);
    assert.equal(ba.material.onBeforeRender,src.onBeforeRender);assert.doesNotThrow(()=>ba.material.onBeforeRender(null,null,null,a.mesh.geometry,a.mesh));
    assert.deepEqual(materialSignature(src),before.state);
    for(const [k,v] of Object.entries(before.uniforms)){assert.equal(src.userData.gfx.uniforms[k],v.ref);assert.equal(src.userData.gfx.uniforms[k].value,v.value);}
  }finally{ba.release();bb.release();}
});

test('NX54 missing or ambiguous shader anchors fail at bind and dispose the partial clone',async t=>{
  const {port,log}=await owner(t),src=[...log.materials][0],original=src.onBeforeCompile;
  const anchors=[['vertexShader','#include <begin_vertex>'],['vertexShader','#include <beginnormal_vertex>'],
    ['fragmentShader','float gfxExposure='],['fragmentShader','float roughnessFactor=gfxNumeric.b;'],
    ['fragmentShader','roughnessFactor=vGfx0.z;'],['fragmentShader','float metalnessFactor=vGfx4.x>0.5?gfxColour.a:vGfx0.w;']];
  for(const [stage,anchor] of anchors)for(const ambiguous of [false,true]){
    const {mesh,descriptor}=target(t);let disposed=0;
    src.onBeforeCompile=function(shader,...args){
      assert.notEqual(this,src,'source compile receives clone as this');this.addEventListener('dispose',()=>disposed++);
      original.call(this,shader,...args);shader[stage]=ambiguous?shader[stage]+'\n'+anchor:shader[stage].replace(anchor,'nx54_missing_anchor');
    };
    try{assert.throws(()=>port.bind(mesh,descriptor),/missing\/ambiguous shader anchor/);assert.equal(disposed,1);assert.equal(mesh.material.userData.gfx,undefined);}
    finally{src.onBeforeCompile=original;}
    assert.equal(port.stats().bindings,0);
  }
});

test('NX54 two scenes share a port; abort/dispose defers the lease until all bindings release',async()=>{
  const {createHomeMaterialPort}=await adapter(),{library,log}=trackedLibrary(),controller=new AbortController();
  const port=await createHomeMaterialPort({library,profile:'T3',signal:controller.signal}),wire=instrument(port);
  let a,b;
  try{
    a=createHomeScene({furniture,tier:3,cell:'ward',materialPort:wire.materialPort});
    b=createHomeScene({furniture,tier:3,cell:'canho',materialPort:wire.materialPort});
    const n=meshes(a).length+meshes(b).length;assert.equal(port.stats().bindings,n);
    const converted=wire.records.filter(r=>r.route==='converted');let clonedDisposes=0;
    for(const r of converted)r.material.addEventListener('dispose',()=>clonedDisposes++);
    controller.abort();port.dispose();port.dispose();assert.equal(port.stats().closing,true);assert.equal(log.releases,0);
    a.dispose();assert.equal(port.stats().bindings,meshes(b).length);assert.equal(log.releases,0);assert.ok(clonedDisposes>0);
    assert.doesNotThrow(()=>b.render(renderer));assert.doesNotThrow(()=>b.dispose());b.dispose();
    assert.equal(log.releases,1);assert.equal(port.stats().leaseReleased,true);assert.equal(port.stats().bindings,0);assert.equal(clonedDisposes,converted.length);
    assert.ok(wire.records.every(r=>r.releases===1));assert.equal(log.disposals,0);
    assert.throws(()=>port.bind({},{}),/disposed\/aborted/);
  }finally{close(a,b);port.dispose();library.dispose();}
});

test('NX54 constructor Nth-bind failure releases successful bindings before every partial resource',async t=>{
  const {port,log}=await owner(t),canvases=installCanvasStubs(),watched=new Map(),clones=new Map();
  let wire;
  const watch=r=>{if(r&&!watched.has(r)){watched.set(r,0);r.addEventListener('dispose',()=>{assert.ok(wire.records.every(b=>b.releases===1),'bindings release first');watched.set(r,watched.get(r)+1);});}};
  wire=instrument(port,{throwAt:5,onBind(mesh,d){watch(mesh);watch(mesh.geometry);watch(mesh.material);watch(d.map);}});
  const bind=wire.materialPort.bind;
  wire.materialPort.bind=function(...args){const r=bind.apply(this,args);if(r.route==='converted'){clones.set(r.material,0);r.material.addEventListener('dispose',()=>clones.set(r.material,clones.get(r.material)+1));}return r;};
  assert.throws(()=>createHomeScene({furniture,tier:3,cell:'ward',materialPort:wire.materialPort}),/nx54_injected_bind_failure/);
  assert.equal(wire.attempts,5);assert.ok(watched.size>5);assert.ok([...watched.values()].every(n=>n===1));assert.ok([...clones.values()].every(n=>n===1));
  assert.ok(wire.records.every(r=>r.releases===1));assert.equal(port.stats().bindings,0);assert.equal(log.releases,0);
  assert.ok(canvases.length&&canvases.every(c=>c.width===0&&c.height===0));
});

test('NX54 layout/cell rebuild failures clean partial builds and permanently fall back once to local',async t=>{
  for(const next of [{layout:[{item:'giuong_sat_don',x:1,z:2,rotation:0}]},{cell:'nhapho_t2'}]){
    const {port,log}=await owner(t),wire=instrument(port),options={furniture,tier:3,houseId:'townhouse',cell:'nhapho_t1'};
    const view=createHomeScene({...options,materialPort:wire.materialPort}),plain=createHomeScene(options);t.after(()=>close(view,plain));
    const old=[...wire.records],resources=view.resources(),canvases=view.canvases();let disposals=0;
    for(const r of resources)r.addEventListener('dispose',()=>{assert.ok(old.every(b=>b.releases===1));disposals++;});
    wire.failAt(wire.attempts+4);const before=wire.attempts;
    assert.doesNotThrow(()=>view.update(next));plain.update(next);
    assert.equal(wire.attempts,before+4);assert.equal(disposals,resources.length);assert.ok(canvases.every(c=>c.width===0&&c.height===0));
    assert.ok(wire.records.every(r=>r.releases===1));assert.equal(port.stats().bindings,0);
    assert.equal(view.materialStats().mode,'local');assert.equal(view.materialStats().reason,'bind_failed');
    assert.equal(view.materialStats().bindings,0);assert.equal(view.materialStats().converted,0);assert.equal(view.materialStats().byReason.bind_failed,meshes(view).length);
    assert.deepEqual(signature(view),signature(plain),'fallback is exactly the existing G7 build');
    const attempts=wire.attempts;
    for(const change of [{hour:21},{cell:'nhapho_roof'},{layout:[]}]){assert.doesNotThrow(()=>view.update(change));assert.doesNotThrow(()=>view.render(renderer));}
    assert.equal(wire.attempts,attempts,'no per-frame or later-layout retry');assert.equal(log.disposals,0);assert.equal(log.releases,0);
    close(view,plain);port.dispose();assert.equal(log.releases,1);
  }
});

test('NX54 successful layout and cell rebuilds release bindings exactly once and return live counts to zero',async t=>{
  const {port,log}=await owner(t),wire=instrument(port),view=createHomeScene({furniture,tier:3,houseId:'townhouse',cell:'nhapho_t1',materialPort:wire.materialPort});
  try{
    for(const change of [{layout:[{item:'giuong_sat_don',x:1,z:2,rotation:0}]},{cell:'nhapho_t2'},{cell:'nhapho_roof'}]){
      const old=wire.records.filter(r=>r.releases===0);view.update(change);
      assert.ok(old.every(r=>r.releases===1));assert.equal(port.stats().bindings,meshes(view).length);
      assert.equal(view.materialStats().converted,port.stats().converted);assert.equal(view.materialStats().local,port.stats().local);
    }
    assert.equal(log.releases,0);assert.equal(log.disposals,0);
  }finally{close(view);}
  assert.equal(port.stats().bindings,0);assert.ok(wire.records.every(r=>r.releases===1));
});

test('NX54 home release/disposal preserves a NON-flat catalog sibling lease on the same library',async t=>{
  const {library,real,log,port}=await owner(t),id=catalog.materials.find(r=>r.kind==='mat'&&!r.noTex).uid;
  const foreign=await real.acquire([id]),before=library.place(id);assert.notEqual(before.layer,null);assert.ok(used(library)>0);
  const view=createHomeScene({furniture,tier:3,cell:'ward',materialPort:port});
  close(view);port.dispose();port.dispose();
  assert.equal(log.releases,1);assert.deepEqual(library.place(id),before);assert.ok(used(library)>0);
  real.release(foreign);assert.equal(library.place(id).layer,null);assert.equal(used(library),0);assert.equal(log.disposals,0);
});

test('NX54 flat metal never loads textures or queues uploads even in a manifest-backed real pool',async()=>{
  const row=catalog.materials.find(r=>r.kind==='mat'),files=['unused/albedo-full','unused/albedo-lite','unused/nrao-full','unused/nrao-lite'];
  const texManifest={rows:[{uid:row.uid,maps:{albedo:{full:files[0],lite:files[1]},nrao:{full:files[2],lite:files[3]}}}],files:files.map(path=>({path}))};
  for(const profile of ['T1','T3']){
    let loads=0;
    const textures={ready:Promise.resolve(),info:()=>({caps:{}}),load(){loads++;throw Error('flat metal must not request texture IO');}};
    const {library,log}=trackedLibrary({profile,texManifest,textures}),{createHomeMaterialPort}=await adapter();let port,view;
    try{
      port=await createHomeMaterialPort({library,profile});assert.ok(library.info().pools.some(p=>p.allocated&&!p.fallback),'real published pool branch');
      view=createHomeScene({furniture,tier:Number(profile.slice(1)),cell:'ward',materialPort:port});
      assert.ok(view.materialStats().converted>0);assert.equal(loads,0);assert.equal(library.stats().pendingUploads,0);
      close(view);port.dispose();assert.equal(log.releases,1);assert.equal(loads,0);
    }finally{close(view);port?.dispose();library.dispose();}
  }
});

test('NX54 abort before ready/acquire, rejection, late acquire and ready disposal release exactly once',async()=>{
  const {createHomeMaterialPort}=await adapter();
  for(const mode of ['already_aborted','waiting_ready','reject_ready','reject_acquire','late_acquire','after_ready','bad_source']){
    const {library,log,real}=trackedLibrary(),controller=new AbortController();await library.ready;
    const gate=deferred(),entered=deferred();let port;
    if(mode==='already_aborted')controller.abort();
    if(mode==='waiting_ready'||mode==='reject_ready')library.ready=gate.promise;
    if(mode==='reject_acquire')library.acquire=async()=>{log.acquires++;throw Error('nx54_acquire_rejected');};
    if(mode==='late_acquire')library.acquire=async ids=>{log.acquires++;entered.resolve();await gate.promise;const lease=await real.acquire(ids);return lease;};
    if(mode==='bad_source')library.material=()=>{throw Error('nx54_material_rejected');};
    const pending=createHomeMaterialPort({library,profile:'T3',signal:controller.signal});
    try{
      if(['already_aborted','waiting_ready','late_acquire'].includes(mode)){
        const rejected=assert.rejects(pending,{name:'AbortError'});
        if(mode==='waiting_ready'){controller.abort();gate.resolve();}
        if(mode==='late_acquire'){await entered.promise;controller.abort();gate.resolve();}
        await rejected;
      }else if(mode==='reject_ready'){const rejected=assert.rejects(pending,/nx54_ready_rejected/);gate.reject(Error('nx54_ready_rejected'));await rejected;}
      else if(mode==='reject_acquire'||mode==='bad_source')await assert.rejects(pending,/nx54_(acquire|material)_rejected/);
      else{port=await pending;controller.abort();port.dispose();port.dispose();assert.equal(port.stats().leaseReleased,true);}
      const acquired=['late_acquire','after_ready','bad_source'].includes(mode);
      assert.equal(log.releases,acquired?1:0,mode+' lease releases');assert.equal(log.disposals,0);
      if(['already_aborted','waiting_ready','reject_ready'].includes(mode))assert.equal(log.acquires,0);
    }finally{port?.dispose();library.dispose();}
  }
});

test('NX54 library-disposed release is recorded and never escapes binding/port/scene cleanup',async()=>{
  const {createHomeMaterialPort}=await adapter(),{library,log}=trackedLibrary();
  const port=await createHomeMaterialPort({library,profile:'T3'}),view=createHomeScene({furniture,tier:3,cell:'ward',materialPort:port});
  library.dispose();assert.doesNotThrow(()=>port.dispose());assert.equal(log.releases,0);
  assert.doesNotThrow(()=>view.dispose());assert.doesNotThrow(()=>view.dispose());assert.doesNotThrow(()=>port.dispose());
  assert.equal(log.releases,1);assert.equal(port.stats().leaseReleased,'library_disposed');assert.equal(port.stats().bindings,0);
});

test('NX54 prepare/setInstance failures roll back mesh feeds and clones; abort during bind defers release',async t=>{
  const {createHomeMaterialPort}=await adapter();
  for(const mode of ['prepare','setInstance','abort_prepare','abort_set','dispose_prepare']){
    const {library,real,log}=trackedLibrary(),controller=new AbortController();
    const port=await createHomeMaterialPort({library,profile:'T3',signal:controller.signal}),{mesh,descriptor}=target(t),old=mesh.material,attrs=Object.keys(mesh.geometry.attributes);
    let clone,disposes=0,sets=0;
    library.prepare=m=>{
      if(!clone){clone=m.material;clone.addEventListener('dispose',()=>disposes++);}
      real.prepare(m);
      if(mode==='prepare')throw Error('nx54_prepare_failure');
      if(mode==='abort_prepare')controller.abort();
      if(mode==='dispose_prepare')port.dispose();
      assert.equal(log.releases,0,'in-progress binding retains its lease');return m;
    };
    library.setInstance=(...args)=>{
      sets++;real.setInstance(...args);
      if(mode==='setInstance')throw Error('nx54_set_failure');
      if(mode==='abort_set')controller.abort();
      assert.equal(log.releases,0);
    };
    try{
      assert.throws(()=>port.bind(mesh,descriptor),/nx54_(prepare|set)_failure|aborted/);
      assert.equal(mesh.material,old);assert.equal(mesh.userData.gfxMaterialId,undefined);assert.deepEqual(Object.keys(mesh.geometry.attributes),attrs);
      assert.equal(disposes,1);assert.equal(port.stats().bindings,0);assert.deepEqual(port.stats().totals,{bindings:0,converted:0,local:0});
      if(mode==='abort_prepare'||mode==='dispose_prepare')assert.equal(sets,0);
      if(mode==='abort_set')assert.equal(sets,1);
      port.dispose();port.dispose();assert.equal(log.releases,1);
    }finally{port.dispose();library.dispose();}
  }
});

test('NX54 rejects asynchronous or inconsistent bind results and cleans construction resources',()=>{
  for(const mode of ['promise','route','material','instanceColor']){
    const port=spy(),canvases=installCanvasStubs();let releases=0,resourceDisposes=0,expected=0,unused;
    port.bind=function(mesh){
      for(const r of [mesh,mesh.geometry,mesh.material,mesh.material.map].filter(Boolean)){expected++;r.addEventListener('dispose',()=>resourceDisposes++);}
      const result={material:mesh.material,route:'local',release(){releases++;}};
      if(mode==='promise')return Promise.resolve(result);
      if(mode==='route')result.route='invalid';
      if(mode==='material')result.material=unused=new THREE.MeshBasicMaterial();
      if(mode==='instanceColor')mesh.setColorAt(0,new THREE.Color());
      return result;
    };
    assert.throws(()=>createHomeScene({furniture,tier:3,cell:'ward',materialPort:port}),/invalid_home_material_binding/);
    assert.equal(resourceDisposes,expected);assert.ok(canvases.every(c=>c.width===0&&c.height===0));
    assert.equal(releases,mode==='promise'?0:1,'release returned synchronous binding once');
    unused?.dispose();
  }
});

test('NX54 shader failure first seen by render releases bindings and renders a local rebuild once',async t=>{
  const {port,log}=await owner(t),src=[...log.materials][0],original=src.onBeforeCompile;
  const wire=instrument(port);
  for(const failure of ['anchor',null,undefined,'non_error_throw']){
    const view=createHomeScene({furniture,tier:3,cell:'ward',materialPort:wire.materialPort});t.after(()=>view.dispose());
    let fail=true,renders=0;
    src.onBeforeCompile=function(shader,...args){
      original.call(this,shader,...args);
      if(fail){if(failure==='anchor')shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','nx54_changed_after_binding');else throw failure;}
    };
    const render={...renderer,render(scene){renders++;for(const mesh of scene.children[0].children)if(mesh.material.userData.gfx)compile(mesh.material);}};
    try{
      assert.doesNotThrow(()=>view.render(render));assert.equal(renders,2);assert.equal(view.materialStats().reason,'bind_failed');
      assert.equal(view.materialStats().mode,'local');assert.equal(view.materialStats().converted,0);assert.equal(port.stats().bindings,0);
      assert.ok(wire.records.every(r=>r.releases===1));const attempts=wire.attempts;fail=false;
      view.render(render);view.update({layout:[{item:'giuong_sat_don',x:1,z:2,rotation:0}]});assert.equal(wire.attempts,attempts);assert.equal(log.releases,0);
      assert.throws(()=>view.render({...renderer,render(){throw Error('unrelated_renderer_error');}}),/unrelated_renderer_error/);
    }finally{src.onBeforeCompile=original;close(view);}
  }
});

test('NX54 local maps, cutaway, lamps and animation remain identical with a real port',async t=>{
  for(const tier of [1,3]){
    const {port}=await owner(t,'T'+tier),wire=instrument(port);
    const options={furniture,tier,cell:'nhapho_t2',houseId:'townhouse',now:()=>210};
    const view=createHomeScene({...options,materialPort:wire.materialPort}),plain=createHomeScene(options);t.after(()=>close(view,plain));
    const layout=[{item:'be_ca',x:2,z:2,rotation:0,cell:'nhapho_t2'},
      {item:'quat_dung',x:3,z:3,rotation:0,cell:'nhapho_t2'},
      {item:'den_cay',x:4,z:3,rotation:0,cell:'nhapho_t2'}];
    const rect=furniture.cells.nhapho_t2.rects.find(r=>r.prop==='partition'),centre=new THREE.Vector3(rect.x+rect.w/2,1.35,rect.z+rect.d/2);
    for(const v of [view,plain]){
      v.update({layout,people:[{x:centre.x-1.5,z:centre.z-1.5}],hour:21});
      v.camera.position.copy(centre).add(new THREE.Vector3(5,furniture.cells.nhapho_t2.floorY,5));v.animate(.21);
    }
    const local=wire.records.filter(r=>r.releases===0&&r.route==='local'),originals=new Map(meshes(plain).map(m=>[m.name,m]));
    assert.ok(local.some(r=>r.descriptor.cutaway));assert.ok(local.some(r=>r.descriptor.map));
    for(const {mesh,descriptor:d} of local){
      const original=originals.get(mesh.name);assert.deepEqual(mesh.instanceMatrix.array,original.instanceMatrix.array);
      assert.deepEqual(materialSignature(mesh.material),materialSignature(original.material));
      assert.deepEqual(mesh.instanceColor.array,original.instanceColor.array);const shader=compile(mesh.material);
      assert.match(shader.vertexShader,/g7Radii/);assert.match(shader.vertexShader,/objectNormal.y \+= g7Radii.y - g7Radii.x/);
      if(d.map&&d.materialClass!=='decal')assert.match(shader.fragmentShader,/texture2D\(map, g7Uv\)/);
    }
    const faded=local.filter(r=>r.descriptor.cutaway&&r.mesh.material.opacity===.25);assert.ok(faded.length);
    for(const on of [false,true]){
      view.setLights(on);plain.setLights(on);
      assert.deepEqual(meshes(view).map(m=>[m.name,m.visible,m.material.color.toArray()]),meshes(plain).map(m=>[m.name,m.visible,m.material.color.toArray()]));
    }
  }
});

test('NX54 full and concentrated layouts preserve all G7 hard budgets and fixed library residency',async()=>{
  const {validLayoutV2}=await import('../../js/shared/home.js'),houses=JSON.parse(fs.readFileSync(new URL('../../content/v2/houses.json',import.meta.url),'utf8'));
  const full=(houseId,n,item,spread)=>{
    const result=[],cells=Object.values(furniture.cells).filter(c=>c.houseId===houseId),candidates=cells.map(cell=>{
      const out=[];for(let z=0;z<(cell.grid?.d??0);z++)for(let x=0;x<cell.grid.w;x++)out.push({item,x,z,rotation:0,...(houseId==='townhouse'?{cell:cell.id}:{})});return out;
    });
    const take=i=>{while(candidates[i].length){const p=candidates[i].shift();if(validLayoutV2(houses,furniture,houseId,[...result,p],{[item]:n})){result.push(p);return true;}}return false;};
    if(spread){let progress=true;while(result.length<n&&progress){progress=false;for(let i=0;i<cells.length&&result.length<n;i++)progress=take(i)||progress;}}
    else for(let i=0;i<cells.length&&result.length<n;i++)while(result.length<n&&take(i)){}
    assert.equal(result.length,n);return result;
  };
  const layouts=[['apartment',full('apartment',32,'home_chair',false)],['townhouse',full('townhouse',80,'home_chair',true)],['townhouse',full('townhouse',80,'phuong_bonsai',false)]];
  const evidence=[];
  for(const tier of [0,1,2,3]){
    const {createHomeMaterialPort}=await adapter(),{library,log}=trackedLibrary({profile:'T'+tier}),port=await createHomeMaterialPort({library,profile:'T'+tier});
    const before=library.stats().allocated;
    try{
      for(const [houseId,layout] of layouts)for(const cell of Object.values(furniture.cells).filter(c=>c.houseId===houseId)){
        const options={furniture,tier,houseId,cell:cell.id},view=createHomeScene({...options,materialPort:port}),plain=createHomeScene(options);
        try{
          const people=Array.from({length:houses.rows.find(r=>r.id===houseId).guests+1},(_,i)=>({x:i%5,z:4,cell:cell.id}));
          view.update({layout,people});plain.update({layout,people});
          const actual=costs(view),budget=furniture.budgets.room['T'+tier];assert.deepEqual(actual,costs(plain));assert.ok(actual.calls<=budget.calls);assert.ok(actual.triangles<=budget.tris);
          assert.equal(library.stats().allocated,before);assert.equal(library.stats().pendingUploads,0);
          evidence.push({tier,cell:cell.id,items:layout.length,...actual,budget});
        }finally{close(view,plain);}
        assert.equal(port.stats().bindings,0);
      }
      assert.equal(log.acquires,1);assert.equal(log.releases,0);port.dispose();assert.equal(log.releases,1);
    }finally{port.dispose();library.dispose();}
  }
  console.log('NX54_FULL_BUDGET_TABLE '+JSON.stringify(evidence));
});
