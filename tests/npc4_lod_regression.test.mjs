import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../lib/three.module.js';
import './net/register.mjs';
const {riderContacts}=await import('../js/models_kit.js');
const {attachHelmet}=await import('../js/helmet.js');
const policy=await import('../js/npc4_policy.js');

const source=fs.readFileSync(new URL('../js/npc4.js',import.meta.url),'utf8');
const section=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)));
const functions=section('  const memoryLimits', '  let lastGlobalGreet')
  +section('function releaseActor(', 'function makeWorkProp(');

test('local QA can exercise actual tier 0 without changing renderer detection or public quality selection',()=>{
  const device=fs.readFileSync(new URL('../js/device.js',import.meta.url),'utf8');
  const code=device.slice(device.indexOf('export const TIER ='),device.indexOf('export const LITE =')).replace('export const','const');
  const tier=new Function('search','hostname',`const location={search,hostname},GRAPHICS={},QUALITY_PREF='auto';${code}return TIER;`);
  for(const hostname of ['localhost','127.0.0.1'])assert.equal(tier('?qa=1&qaTier=0&quality=lite',hostname),0);
  assert.equal(tier('?qaTier=0&quality=lite','localhost'),1);
  assert.equal(tier('?qa=1&qaTier=0&quality=lite','phocang.app'),1);
});

// Run production cache, cloning, materials, animation and riders with real
// THREE objects. Only network, DOM and work props are fake.
function harness(tier) {
  const loaded=[],decoder={async loadAsync(url){const gltf=asset(url);loaded.push(gltf);return gltf;}};
  const run=new Function('THREE','tier','decoder','riderContacts','policy','attachHelmet',`
    ${section('// Shared NPC4 geometry ownership.', '// Public crowd controller;').replaceAll('export function ', 'function ')}
    const actors=[],riderActors=new Map(),riderPassengers=new Map(),trafficWalkers=new Map();
    const templates=new Map(),failures=new Set(),memoryDeferred=new Set(),root=new THREE.Group();
    const stats={modelLoads:0,modelFailures:0},catalog={assets:Object.fromEntries(Array.from({length:8},(_,i)=>['P'+(i+1),{lite:'P'+(i+1),full:'P'+(i+1)}]))};
    const document={createElement:()=>({})};
    ${section('  const atlasScale=', '  const cx=')}
    const riderCanvas={width:1024*atlasScale,height:1024*atlasScale};
    const assetURL=url=>url,SHIRTS=[0x647f86,0xba8470,0x8b778a,0x9b9d74];
    let fetching=false,dead=false,enabled=true,firstAssetAttempted=false,sessionFallback=false;
    const controller={setEnabled(value){enabled=value;}};
    const actorMaterial=m=>m,makeWorkProp=()=>null,alignSoles=()=>{};
    function ensureRig(){throw new Error('unexpected legacy rig in Meshy session');}
    ${functions}
    ${section('  let lastGlobalGreet', '  const bikeNear=')}
    ${section('  const bikeNear=', '  function updateTrafficWalkers(')}
    const {chooseLOD,shiftOpen,npc4Phase}=policy;
    const world={groundHeight:()=>0,footSurfaceY:()=>0},features={},budget=policy.npc4Budget(tier,0),walkerReserve=0,routeCount=0;
    const localActors=()=>actors,bounds=new THREE.Sphere(new THREE.Vector3(),1.2);
    let previousActive=new Set();
    const far=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial(),budget.total);
    const atlasCells=new THREE.InstancedBufferAttribute(new Float32Array(budget.total*2),2),atlasAlpha=new THREE.InstancedBufferAttribute(new Float32Array(budget.total),1);
    ${section('  function update(dt,', '  const controller =')}
    const v=new THREE.Object3D(),riderFar={count:0,setMatrixAt(){},instanceMatrix:{}},riderCells={setXY(){}};
    return {actors,riderActors,riderPassengers,trafficWalkers,templates,stats,root,memoryDeferred,requestBase,setModel,renderMeshyActor,
      sourceInUse,resident,templateKey,releaseActor,prepareRiders,updateRiders,
      update,far,atlasAlpha,noFarRefresh(){riderFarAt=Infinity;},resetPrep(){riderPrepAt=0;},limits:memoryLimits,fallback:()=>sessionFallback};`);
  return {...run(THREE,tier,decoder,riderContacts,policy,attachHelmet),loaded,decoder};
}

function asset(base) {
  const scene=new THREE.Group(),hips=new THREE.Bone();hips.name='Hips';hips.position.y=.5;scene.add(hips);
  const bone=(name,parent,position)=>{const b=new THREE.Bone();b.name=name;b.position.set(...position);parent.add(b);return b;};
  const bones=[hips];
  for(const side of ['Left','Right']){
    const s=side==='Left'?1:-1;
    const arm=bone(side+'Arm',hips,[s*.2,.5,0]),fore=bone(side+'ForeArm',arm,[s*.25,0,0]),hand=bone(side+'Hand',fore,[s*.25,0,0]);
    const leg=bone(side+'UpLeg',hips,[s*.12,0,0]),shin=bone(side+'Leg',leg,[0,-.25,0]),foot=bone(side+'Foot',shin,[0,-.25,.05]);
    bones.push(arm,fore,hand,leg,shin,foot);
  }
  bones.push(bone('Head',hips,[0,.8,0]));
  const geometry=new THREE.BoxGeometry(.5,1.6,.3);
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(new Uint16Array(geometry.attributes.position.count*4),4));
  const weights=new Float32Array(geometry.attributes.position.count*4);for(let i=0;i<weights.length;i+=4)weights[i]=1;
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  const textures=[256,512,256].map(size=>new THREE.Texture({width:size,height:size,closed:false,close(){this.closed=true;}}));
  const material=new THREE.MeshStandardMaterial({map:textures[1],normalMap:textures[0],roughnessMap:textures[2]});
  const mesh=new THREE.SkinnedMesh(geometry,material);scene.add(mesh);scene.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton(bones));
  return {scene,animations:[],base,textures};
}
const actor=(base,id='01')=>({id:base,role:{base,id,loop:'commute',prop:null,schedule:[[0,24]]},preset:{outfit:2,hair:1},scale:1,tick:0,x:0,y:0,z:0,yaw:0,lod:'mid',aiAt:Infinity});
async function ready(h,a,lod='mid') {h.actors.push(a);h.renderMeshyActor(a,lod,.1,1);await Promise.resolve();h.renderMeshyActor(a,lod,.1,1);assert.ok(a.model);}

test('tier 0 admits eight lite bases while tracking atlas bytes and live texture ownership',async()=>{
  const h=harness(0);
  for(let i=1;i<=8;i++)await ready(h,actor('P'+i));
  assert.equal(h.templates.size,8);assert.equal(h.memoryDeferred.size,0);assert.equal(h.fallback(),false);
  assert.ok(h.resident().texture<=h.limits[0]);
  assert.ok(h.loaded.every(g=>g.textures.every(t=>!t.image.closed)));
});

test('P1/P3 and seated story mid models keep complete source geometry, skin, clothing and near/mid identity',async()=>{
  const h=harness(3),p1=actor('P1'),p3=actor('P3'),story=actor('P4');story.sit=true;story.namedRef={};
  for(const a of [p1,p3,story])await ready(h,a);
  assert.notEqual(p1.model.getObjectByProperty('isSkinnedMesh',true).material.map,p3.model.getObjectByProperty('isSkinnedMesh',true).material.map);
  for(const a of [p1,p3,story]){
    const mesh=a.model.getObjectByProperty('isSkinnedMesh',true),template=h.templates.get(a.modelSourceKey).scene.getObjectByProperty('isSkinnedMesh',true);
    assert.deepEqual([...mesh.geometry.index.array],[...template.geometry.index.array]);
    assert.ok(mesh.geometry.attributes.aNpcCloth);assert.ok(mesh.geometry.attributes.skinWeight);
    const model=a.model,geometry=mesh.geometry,map=mesh.material.map;
    for(const lod of ['near','mid','near','far','mid']){h.renderMeshyActor(a,lod,.1,2);assert.equal(a.model,model);assert.equal(mesh.geometry,geometry);assert.equal(mesh.material.map,map);}
  }
  const at=n=>story.model.getObjectByName(n).getWorldPosition(new THREE.Vector3());assert.ok(Math.abs(at('Hips').y-.36)<.05);assert.ok(Math.min(at('LeftFoot').y,at('RightFoot').y)>=-.02);for(const n of ['LeftLeg','RightLeg'])assert.ok(at(n).z>at('Hips').z);
});

test('cache protects live mid/rider/walker textures; released sources evict and reload safely',async()=>{
  const h=harness(0),a=actor('P1');await ready(h,a);
  const original=a.modelSourceKey;a.preset.look=2;assert.equal(h.sourceInUse(original),true);
  for(const collection of [h.riderActors,h.trafficWalkers]){h.actors.length=0;collection.set({},a);assert.equal(h.sourceInUse(original),true);collection.clear();}
  h.actors.push(a);a.preset.look=0;
  for(let i=2;i<=8;i++)await ready(h,actor('P'+i));
  const first=h.loaded[0];h.releaseActor(a,h.root);
  const extra=actor('P2');extra.preset.look=1;await ready(h,extra);
  assert.ok(first.textures.every(t=>t.image.closed));assert.equal(h.templates.has(original),false);
  h.releaseActor(extra,h.root);await h.requestBase(a);h.setModel(a,'mid');assert.ok(a.model);
  assert.ok(h.loaded.at(-1).textures.every(t=>!t.image.closed));
});

test('Meshy session renders three nearby bikes plus passengers on every tier; far riders survive skipped refreshes',async()=>{
  for(const tier of [0,1,2,3]){
    const h=harness(tier),agents=[3,4,5,60].map((x,i)=>({type:'bike',x,z:0,y:0,h:0,far:true,kind:'scooter',opt:1,audioId:i,audioRole:'V08',v:2}));
    h.prepareRiders(agents,{x:0,z:0});
    for(let frame=0;frame<20;frame++){h.updateRiders(agents,{x:0,z:0},.016,{x:0,z:0});await Promise.resolve();}
    for(const map of [h.riderActors,h.riderPassengers])for(const agent of agents.slice(0,3)){const a=map.get(agent);assert.ok(a?.model?.visible,`tier ${tier}, rider ${agent.audioId}`);assert.equal(a.rig,null);}
    if(tier>0){
      const far=agents[3],a=h.riderActors.get(far),passenger=h.riderPassengers.get(far),model=a.model;
      assert.ok(model);h.noFarRefresh();
      for(let i=0;i<5;i++){far.x+=.1;h.updateRiders(agents,{x:0,z:0},.016,{x:0,z:0});assert.equal(h.riderActors.get(far),a);assert.equal(a.model,model);assert.equal(model.position.x,far.x);assert.equal(h.riderPassengers.get(far),passenger);}
      h.updateRiders(agents.slice(0,3),{x:0,z:0},.016,{x:0,z:0});assert.equal(h.riderActors.has(far),false);assert.equal(h.riderPassengers.has(far),false);
    }
  }
});

test('compiled Meshy shader consumes fade; atlas night tint precedes output lighting',async()=>{
  const h=harness(2),a=actor('P1');await ready(h,a);
  const material=a.model.getObjectByProperty('isSkinnedMesh',true).material;
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  material.onBeforeCompile(shader);assert.equal(shader.uniforms.uNpcMeshFade,a.meshFade);
  assert.ok(shader.fragmentShader.includes('>= uNpcMeshFade) discard;'));
  for(const name of ['farMaterial','riderMaterial']){
    const compile=section(`  ${name}.onBeforeCompile=`, `  ${name}.customProgramCacheKey=`);
    const run=new Function('THREE',`const ${name}={userData:{hpNight:1}},atlasShaders=[];${compile}const shader={uniforms:{},vertexShader:THREE.ShaderLib.basic.vertexShader,fragmentShader:THREE.ShaderLib.basic.fragmentShader};${name}.onBeforeCompile(shader);return shader;`);
    const result=run(THREE);assert.equal(result.uniforms.uNpcAtlasNight.value,1);
    assert.ok(result.fragmentShader.indexOf('diffuseColor.rgb*=mix')<result.fragmentShader.indexOf('vec3 outgoingLight'));
  }
});

test('near/mid/far dither reverses continuously and retains the atlas during delayed return loading',async()=>{
  const h=harness(0),a=actor('P1');await ready(h,a,'near');
  const camera={x:20,z:0},player={x:20,z:0};
  const tick=(x,dt=.03,time=1)=>{camera.x=x;h.update(dt,time,player,12,camera);};
  tick(20);const model=a.model;assert.equal(a.meshWeight,1);
  tick(60);assert.equal(a.model,model);assert.ok(a.meshWeight>0&&a.meshWeight<1);
  assert.ok(Math.abs(h.atlasAlpha.getX(0)+a.meshFade.value-1)<1e-6);
  const lower=a.meshWeight;tick(20);assert.equal(a.model,model);assert.ok(a.meshWeight>lower);
  for(let i=0;i<8;i++)tick(60,.03,2+i*.1);
  assert.equal(a.model,null);assert.equal(h.far.count,1);assert.equal(h.atlasAlpha.getX(0),1);
  h.templates.clear();let finish;
  h.decoder.loadAsync=()=>new Promise(resolve=>{finish=resolve;});
  tick(20);assert.equal(a.model,null);assert.equal(h.far.count,1);assert.equal(h.atlasAlpha.getX(0),1);
  finish(asset('P1'));await Promise.resolve();tick(20);
  assert.ok(a.model);assert.ok(a.meshFade.value>0&&a.meshFade.value<1);assert.equal(h.far.count,1);
  for(let i=0;i<8;i++)tick(20,.03,4+i*.1);
  assert.equal(h.far.count,0);assert.equal(a.meshFade.value,1);
});
