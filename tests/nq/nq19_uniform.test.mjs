await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {envSkip, gitHas} from '../helpers/env_gate.mjs';

const THREE = await import('three');
const {makeHumanoid} = await import('../../js/character.js');
const {shippedActor, shippedActorSpec} = await import('../net/helmet_relb_fixture.mjs');
const {contentTable, contentText} = await import('../../js/shared/ui_text.js');

async function loadOrStub(path, stub) {
  try { return await import(path); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === new URL(path, import.meta.url).href) return stub;
    throw error;
  }
}
const emptyUndo = () => {};
const base = {
  applyNqUniform: () => emptyUndo,
  createNqUniform: () => ({tick(){}, wear(){}, remove(){}, isWorn:()=>false, setPreference(){}, preference:()=>true, stats:()=>({materials:0,textures:0}), dispose(){}}),
};
const {applyNqUniform, createNqUniform} = await loadOrStub('../../js/nq/role/uniform.js', base);
const {drawUniformBadge, uniformBadgeCanvas} = await loadOrStub('../../js/nq/tex/uniform_badge.js', {drawUniformBadge(){},uniformBadgeCanvas:()=>null});
const contentPath = new URL('../../content/nq/uniform.json', import.meta.url);
const content = fs.existsSync(contentPath) ? JSON.parse(fs.readFileSync(contentPath, 'utf8')) : {
  badge:{vi:'THPT Ng\u00f4 Quy\u1ec1n',en:'THPT Ng\u00f4 Quy\u1ec1n'},
  colors:{shirt:'#f7f8fa',lower:'#152d56',patch:'#ffffff',ink:'#152d56'},
};
const T = contentTable(content, 'content/nq/uniform.json');
const badgeText = contentText(T, 'badge', 'vi');
const storage = () => { const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}; };
function canvasLog() {
  const ops=[], target={};
  const ctx=new Proxy(target,{
    get(t,k){if(k in t)return t[k];if(k==='measureText')return text=>({width:[...text].length*Number(t.font?.match(/([\d.]+)px/)?.[1]||24)*.58});return (...args)=>ops.push([k,...args]);},
    set(t,k,v){ops.push(['set',k,v]);t[k]=v;return true;},
  });
  const canvas={width:0,height:0,getContext:()=>ctx,setAttribute:(...args)=>ops.push(['attr',...args])};
  return {canvas,ctx,ops};
}
const makeCanvas=()=>canvasLog().canvas;
const options=rig=>({rig,getRole:()=>'student',getPlayer:()=>({x:0,z:0,mounted:false}),inSchool:()=>true,storage:storage(),makeCanvas});
const shader=kind=>({uniforms:{},vertexShader:THREE.ShaderLib[kind].vertexShader,fragmentShader:THREE.ShaderLib[kind].fragmentShader});
function snapshot(mesh) {
  return {geometry:mesh.geometry,attributes:{...mesh.geometry.attributes},arrays:Object.fromEntries(Object.entries(mesh.geometry.attributes).map(([k,a])=>[k,a.array.slice()])),index:mesh.geometry.index,skeleton:mesh.skeleton,bind:mesh.bindMatrix.clone(),material:mesh.material};
}
function unchanged(mesh,s) {
  assert.equal(mesh.geometry,s.geometry);assert.equal(mesh.skeleton,s.skeleton);assert.equal(mesh.geometry.index,s.index);
  assert.deepEqual(mesh.bindMatrix,s.bind);assert.deepEqual(Object.keys(mesh.geometry.attributes),Object.keys(s.attributes));
  for(const [key,attribute] of Object.entries(s.attributes)){assert.equal(mesh.geometry.attributes[key],attribute);assert.deepEqual(attribute.array,s.arrays[key]);}
}
function observeMaterials(t) {
  let created=0,disposed=0;const seen=new Map(),clone=THREE.Material.prototype.clone;
  t.mock.method(THREE.Material.prototype,'clone',function(){const result=clone.call(this);created++;seen.set(result,0);result.addEventListener('dispose',()=>{disposed++;seen.set(result,seen.get(result)+1);});return result;});
  return {counts:()=>({created,disposed}),once:()=>assert.ok([...seen.values()].every(n=>n===1))};
}

test('NQ19: student inside school on foot wears the uniform',()=>{
  const mem=storage(),rig=makeHumanoid();
  const u=createNqUniform({rig,getRole:()=>'student',getPlayer:()=>({x:0,z:0,mounted:false}),inSchool:()=>true,storage:mem,makeCanvas});
  u.tick(0.3);
  assert.equal(u.isWorn(), true, 'NQ19: student inside school on foot wears the uniform');
  u.dispose();
});

test('NQ19: shader patched; standard and lambert preserve hooks and skin guards',()=>{
  for(const kind of ['standard','lambert']) {
    const rig=makeHumanoid(),original=kind==='standard'?new THREE.MeshStandardMaterial():new THREE.MeshLambertMaterial();
    let called=0,receiver;
    original.onBeforeCompile=function(s){called++;receiver=this;s.uniforms.previous={value:7};};
    original.customProgramCacheKey=()=>kind+'-previous';rig.mesh.material=original;
    const undo=applyNqUniform(rig.group,{texture:new THREE.Texture(),colors:content.colors}),s=shader(kind);
    rig.mesh.material.onBeforeCompile(s,{});
    assert.match(s.fragmentShader,/nqUniform/,'NQ19: shader patched');
    assert.equal(called,1);assert.equal(receiver,rig.mesh.material);assert.equal(s.uniforms.previous.value,7);
    assert.equal(rig.mesh.material.customProgramCacheKey(),kind+'-previous-nq-uniform-v1');
    const guarded=s.vertexShader.match(/#ifdef USE_SKINNING([\s\S]*?)#endif/g).join('\n');
    assert.match(guarded,/skinIndex/);assert.match(guarded,/skinWeight/);
    const unguarded=s.vertexShader.replace(/#ifdef USE_SKINNING[\s\S]*?#endif/g,'');
    assert.doesNotMatch(unguarded,/\bskinIndex\b|\bskinWeight\b/);
    assert.doesNotMatch(s.vertexShader,/attribute float nq/);
    assert.equal(s.uniforms.nqUniformUpper.value.length,11);assert.equal(s.uniforms.nqUniformLower.value.length,11);
    undo();undo();assert.equal(rig.mesh.material,original);original.dispose();
  }
});

test('NQ19: procedural and N1-named material arrays restore identities and dispose once',t=>{
  const spy=observeMaterials(t);
  for(const named of [false,true]) {
    const rig=makeHumanoid(),root=new THREE.Group();
    if(named){root.name='N1_male';rig.group.add(root);root.add(rig.mesh);rig.mesh.name='Body';rig.mesh.material=[rig.mesh.material,new THREE.MeshLambertMaterial()];}
    const before=snapshot(rig.mesh),u=createNqUniform(options(rig));let textureDisposed=0;
    u.wear();assert.notEqual(rig.mesh.material,before.material);const s=shader('standard'),material=Array.isArray(rig.mesh.material)?rig.mesh.material[0]:rig.mesh.material;
    material.onBeforeCompile(s,{});s.uniforms.nqUniformBadge.value.addEventListener('dispose',()=>textureDisposed++);
    unchanged(rig.mesh,before);
    u.remove();u.remove();u.dispose();assert.equal(rig.mesh.material,before.material);assert.equal(textureDisposed,1);unchanged(rig.mesh,before);
    assert.deepEqual(u.stats(),{materials:0,textures:0,clubSource:'none'});
  }
  assert.deepEqual(spy.counts(),{created:3,disposed:3});spy.once();
});

test('NQ19: 100 wear/remove cycles keep resources balanced',t=>{
  const spy=observeMaterials(t),rig=makeHumanoid(),u=createNqUniform(options(rig));
  for(let i=0;i<100;i++){u.wear();assert.equal(u.isWorn(),true);u.remove();assert.deepEqual(u.stats(),{materials:0,textures:0,clubSource:'none'});}
  u.dispose();u.dispose();assert.deepEqual(spy.counts(),{created:100,disposed:100});spy.once();
});

test('NQ19: undo preserves a newer material owner and nested meshes have independent lifetimes',t=>{
  const spy=observeMaterials(t),rig=makeHumanoid(),nested=makeHumanoid();rig.mesh.add(nested.mesh);
  const first=rig.mesh.material,second=nested.mesh.material,u=createNqUniform(options(rig));u.wear();
  assert.equal(u.stats().materials,2);const foreign=new THREE.MeshLambertMaterial();rig.mesh.material=foreign;
  u.remove();assert.equal(rig.mesh.material,foreign);assert.equal(nested.mesh.material,second);assert.notEqual(rig.mesh.material,first);
  assert.deepEqual(spy.counts(),{created:2,disposed:2});spy.once();u.dispose();
});

test('NQ19: replacing one material array slot preserves that owner through tick and remove',t=>{
  const spy=observeMaterials(t),rig=makeHumanoid(),original=rig.mesh.material,other=new THREE.MeshLambertMaterial();
  rig.mesh.material=[original,other];const u=createNqUniform(options(rig));u.wear();const foreign=new THREE.MeshStandardMaterial();
  rig.mesh.material[1]=foreign;u.tick(.3);u.remove();assert.equal(rig.mesh.material[0],original);assert.equal(rig.mesh.material[1],foreign);
  assert.deepEqual(spy.counts(),{created:4,disposed:4});spy.once();u.dispose();
});

test('NQ19: root/material/geometry swaps release old clones and reapply',t=>{
  const spy=observeMaterials(t),rig=makeHumanoid(),root=new THREE.Group();root.name='N1_male';root.add(rig.mesh);rig.group.add(root);
  const old=snapshot(rig.mesh),u=createNqUniform(options(rig));u.tick(.3);
  const next=makeHumanoid(),nextRoot=new THREE.Group();nextRoot.name='N1_female';nextRoot.add(next.mesh);const original=next.mesh.material;
  root.removeFromParent();rig.group.add(nextRoot);u.tick(.3);
  assert.equal(rig.mesh.material,old.material);assert.notEqual(next.mesh.material,original);assert.equal(spy.counts().disposed,1);
  const replacement=new THREE.MeshStandardMaterial();next.mesh.material=replacement;u.tick(.3);assert.notEqual(next.mesh.material,replacement);assert.equal(spy.counts().disposed,2);
  const geometry=next.mesh.geometry.clone();next.mesh.geometry=geometry;u.tick(.3);assert.equal(spy.counts().disposed,3);
  u.remove();assert.equal(next.mesh.material,replacement);assert.equal(rig.mesh.material,old.material);assert.deepEqual(spy.counts(),{created:4,disposed:4});spy.once();
});

test('NQ19: club A is suspended and latest club B is restored without stacking',async()=>{
  const rig=makeHumanoid(),baseMaterial=rig.mesh.material,A={color:'#123456'},B={color:'#654321'},calls=[];
  const clubA=baseMaterial.clone(),clubB=baseMaterial.clone();clubA.customProgramCacheKey=()=>'-club-v2';clubB.customProgramCacheKey=()=>'-club-v2';
  const original=async function(badge){calls.push(badge);rig.mesh.material=badge===A?clubA:badge===B?clubB:baseMaterial;};rig.setClubUniform=original;
  const u=createNqUniform(options(rig));await rig.setClubUniform(A);u.wear();
  assert.deepEqual(calls,[A,null]);assert.doesNotMatch(rig.mesh.material.customProgramCacheKey(),/club/);
  await rig.setClubUniform(B);assert.equal(u.isWorn(),true);assert.equal(calls.at(-1),null);
  u.remove();await Promise.resolve();assert.deepEqual(calls,[A,null,null,B]);assert.equal(rig.mesh.material,clubB);u.dispose();assert.equal(rig.setClubUniform,original);
});

test('NQ19: eligibility, preference persistence, storage failures and 4Hz sampling',()=>{
  let role='student',player={x:0,z:0,mounted:false},inside=true,samples=0;const mem=storage(),rig=makeHumanoid();
  const u=createNqUniform({...options(rig),storage:mem,getRole:()=>{samples++;return role;},getPlayer:()=>player,inSchool:()=>inside});
  for(const state of [{role:'guest'},{role:'student',inside:false},{inside:true,mounted:true}]){
    if(state.role)role=state.role;if('inside'in state)inside=state.inside;if('mounted'in state)player.mounted=state.mounted;
    u.tick(.3);assert.equal(u.isWorn(),role !== 'guest');
  }
  player.mounted=false;u.tick(.3);assert.equal(u.isWorn(),true);
  role='alumni';u.tick(.3);assert.equal(u.isWorn(),true);role='guest';u.tick(.3);assert.equal(u.isWorn(),false);
  role='student';u.tick(.3);u.setPreference(false);assert.equal(u.isWorn(),false);u.tick(.3);assert.equal(u.isWorn(),false);
  assert.deepEqual(JSON.parse(mem.getItem('hp3d.nq.uniform.v1')),{on:false});
  const other=createNqUniform({...options(makeHumanoid()),storage:mem});assert.equal(other.preference(),false);other.dispose();
  u.setPreference(true);u.tick(.3);const count=samples;for(let i=0;i<24;i++)u.tick(.01);assert.equal(samples,count);u.tick(.01);assert.equal(samples,count+1);
  u.dispose();u.wear();u.tick(1);assert.equal(u.isWorn(),false);assert.equal(rig.setClubUniform,undefined);
  const bad={getItem(){throw Error('denied');},setItem(){throw Error('denied');}},safe=createNqUniform({...options(makeHumanoid()),storage:bad});
  assert.equal(safe.preference(),true);assert.doesNotThrow(()=>safe.setPreference(false));safe.dispose();
  for(const value of ['invalid','null','{"on":"false"}','[]']){const invalid=createNqUniform({...options(makeHumanoid()),storage:{getItem:()=>value}});assert.equal(invalid.preference(),true);invalid.dispose();}
});

test('NQ19: bone classes exclude extremities, tolerate namespaced names and record >64 bones',()=>{
  const rig=makeHumanoid(),names=['mixamorig:Hips','mixamorig:Spine02','LeftShoulder','LeftArm','LeftForeArm','LeftHand','neck','Head','LeftUpLeg','LeftLeg','LeftFoot'];
  rig.mesh.skeleton.bones.forEach((b,i)=>b.name=names[i]);const originalMaterial=rig.mesh.material,undo=applyNqUniform(rig.group,{texture:new THREE.Texture(),colors:content.colors}),s=shader('standard');assert.notEqual(rig.mesh.material,originalMaterial);rig.mesh.material.onBeforeCompile(s,{});
  assert.deepEqual([...s.uniforms.nqUniformUpper.value],[0,1,1,1,1,0,0,0,0,0,0]);
  assert.deepEqual([...s.uniforms.nqUniformLower.value],[1,0,0,0,0,0,0,0,1,1,0]);undo();
  rig.mesh.skeleton.bones=Array.from({length:65},()=>new THREE.Bone());const original=rig.mesh.material;
  const skip=applyNqUniform(rig.group,{texture:new THREE.Texture(),colors:content.colors});assert.equal(rig.mesh.material,original);
  assert.deepEqual(skip.stats().skipped,[{mesh:'humanoid',reason:'bone-limit',bones:65}]);skip();
});

test('NQ19: badge ops digest is deterministic, NFC text retains stacked marks and long text fits',()=>{
  const a=canvasLog(),b=canvasLog(),c=canvasLog(),digest=ops=>createHash('sha256').update(JSON.stringify(ops)).digest('hex');
  const fixture = contentTable({badge:{vi:content.badge.vi+' 2'},nfd:{vi:content.badge.vi.normalize('NFD')},long:{vi:'A'.repeat(100)}}, 'content/nq/nq19_ops_fixture.json');
  drawUniformBadge(a.ctx,badgeText);drawUniformBadge(b.ctx,badgeText);drawUniformBadge(c.ctx,contentText(fixture,'badge','vi'));
  assert.equal(digest(a.ops),digest(b.ops));assert.notEqual(digest(a.ops),digest(c.ops));
  const text=a.ops.find(op=>op[0]==='fillText')[1];assert.equal(text,content.badge.vi.normalize('NFC'));assert.ok(text.includes('\u00f4'));assert.ok(text.includes('\u1ec1'));
  const nfd=canvasLog();drawUniformBadge(nfd.ctx,contentText(fixture,'nfd','vi'));assert.equal(nfd.ops.find(op=>op[0]==='fillText')[1],text);
  const long=canvasLog();drawUniformBadge(long.ctx,contentText(fixture,'long','vi'),{w:256,h:96});
  const px=ctx=>Number(ctx.font.match(/([\d.]+)px/)[1]);
  assert.ok(px(long.ctx)<px(a.ctx));assert.ok(96>=1.6*px(a.ctx));
  const output=canvasLog(),canvas=uniformBadgeCanvas(badgeText,{makeCanvas:()=>output.canvas});assert.equal(canvas,output.canvas);assert.equal(canvas.width,256);assert.equal(canvas.height,96);
  assert.ok(output.ops.some(op=>op[0]==='attr'&&op[1]==='aria-label'&&op[2]===content.badge.en));
});

test('NQ19: imports and owner lifetime install no listeners, timers or DOM/storage work',async()=>{
  const names=['document','window','localStorage','setTimeout','setInterval','fetch'],saved=new Map(names.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])),touches=[];
  try {
    for(const name of names)Object.defineProperty(globalThis,name,{configurable:true,get(){touches.push(name);throw Error('import side effect: '+name);}});
    await loadOrStub('../../js/nq/role/uniform.js?side-effect-check',base);
    await loadOrStub('../../js/nq/tex/uniform_badge.js?side-effect-check',{drawUniformBadge(){}});
  } finally {for(const [key,descriptor]of saved){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}}
  assert.deepEqual(touches,[]);
});

const missing=envSkip('NQ19 shipped N1',{missing:gitHas(shippedActorSpec)?[]:[shippedActorSpec],owner:'NQ19',hint:'provide the pinned actor object'});
test('NQ19: real shipped N1 keeps every geometry/skin/UV identity and balances resources',{skip:missing},async t=>{
  const {actor}=await shippedActor(),meshes=[];actor.traverse(mesh=>{if(mesh.isSkinnedMesh)meshes.push([mesh,snapshot(mesh)]);});
  const spy=observeMaterials(t),u=createNqUniform(options({group:actor}));u.tick(.3);assert.equal(u.isWorn(),true);assert.ok(meshes.length>0);
  for(const [mesh,s]of meshes){assert.notEqual(mesh.material,s.material);unchanged(mesh,s);}
  u.dispose();for(const [mesh,s]of meshes){assert.equal(mesh.material,s.material);unchanged(mesh,s);}
  assert.deepEqual(u.stats(),{materials:0,textures:0,clubSource:'none'});assert.equal(spy.counts().created,spy.counts().disposed);spy.once();
});
