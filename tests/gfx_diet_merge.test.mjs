import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyDiet } from '../js/gfx/diet/index.js';
import { dietOn } from '../js/gfx/diet/flag.js';
import { splitAll } from '../js/gfx/diet/merge.js';
beforeEach(()=>{globalThis.location={hostname:'localhost',search:'?gfx2=diet&dietOnly=A'};});
const ctx = scene => ({scene,THREE,mergeGeometries,T:220,LITE:true,TIER:1,farHideList:[],shadowOn:false});
function mesh(mat=new THREE.MeshStandardMaterial(),x=20) { const o=new THREE.Mesh(new THREE.BoxGeometry(2,3,4),mat);o.position.set(x,3,20);o.name='fixture';return o; }
function sceneHash(s){const rows=[];s.traverse(o=>rows.push([o.name,o.type,o.material?.uuid,Object.entries(o.geometry?.attributes||{}).map(([n,a])=>[n,createHash('sha256').update(Buffer.from(a.array.buffer)).digest('hex')]),o.matrix.toArray(),o.matrixWorld.toArray()]));return JSON.stringify(rows);}
test('A: two cells × two cast states; same material instance and receiver preserved',()=>{
  const s=new THREE.Scene(),m=new THREE.MeshStandardMaterial();
  for(const cell of [0,1])for(const cast of [false,true])for(let n=0;n<4;n++){const o=mesh(m,cell*220+20+n*5);o.castShadow=cast;o.receiveShadow=true;s.add(o);}
  const result=applyDiet(ctx(s));assert.equal(s.children.length,4);assert.equal(result.classes.A.callsSavedEst,12);
  for(const o of s.children){assert.equal(o.material,m);assert.equal(o.receiveShadow,true);assert.equal(o.matrixAutoUpdate,false);assert.deepEqual(o.matrix.toArray(),new THREE.Matrix4().toArray());assert.match(o.name,/^dietX_A_-?\d+,-?\d+$/);assert.ok(o.geometry.boundingSphere.radius>0);}
});
test('splitAll preserves typed, normalized, interleaved, uv1/uv2 and custom attributes',()=>{
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([1,2,3,2,2,3,1,3,3],3));g.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1],3));
  g.setAttribute('tangent',new THREE.Float32BufferAttribute([1,0,0,1,1,0,0,1,1,0,0,1],4));
  g.setAttribute('uv1',new THREE.Float32BufferAttribute([0,0,1,0,0,1],2));g.setAttribute('uv2',g.attributes.uv1.clone());
  g.setAttribute('custom',new THREE.Uint8BufferAttribute([1,2,3,254,255,0],2,true));
  const data=new THREE.InterleavedBuffer(new Uint16Array([9,11,12,9,21,22,9,31,32]),3);g.setAttribute('interleaved',new THREE.InterleavedBufferAttribute(data,2,1,false));
  const m=new THREE.Matrix4().compose(new THREE.Vector3(17,2,-3),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),.4),new THREE.Vector3(2,3,4));
  const out=[...splitAll(g,m,Infinity,THREE).values()][0],expected=g.clone().applyMatrix4(m);
  assert.deepEqual(Object.keys(out.attributes),Object.keys(g.attributes));
  for(const n of ['position','normal','tangent','uv1','uv2','custom'])assert.deepEqual(out.attributes[n].array,expected.attributes[n].array,n);
  assert.deepEqual([...out.attributes.interleaved.array],[11,12,21,22,31,32]);assert.equal(out.attributes.custom.normalized,true);assert.ok(out.attributes.custom.array instanceof Uint8Array);
});
test('mirrored sources flip winding and split centroids into negative/positive cells',()=>{
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([2,0,0,3,0,0,2,1,0, -2,0,0,-1,0,0,-2,1,0],3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(Array(6).fill([0,0,1]).flat(),3));g.setIndex([0,1,2,3,4,5]);
  const out=splitAll(g,new THREE.Matrix4().makeScale(-1,1,1),2,THREE);assert.ok(out.size>=2);
  for(const gg of out.values()){const a=gg.attributes.position;for(let i=0;i<a.count;i+=3){const p=new THREE.Vector3().fromBufferAttribute(a,i),q=new THREE.Vector3().fromBufferAttribute(a,i+1),r=new THREE.Vector3().fromBufferAttribute(a,i+2);assert.ok(q.sub(p).cross(r.sub(p)).z>0);}}
});
for(const [name,change]of [
  ['transparent',o=>o.material.transparent=true],['onBeforeCompile',o=>o.material.onBeforeCompile=()=>{}],
  ['dyn ancestor',(o,s)=>{const p=new THREE.Group();p.userData.dyn=true;p.add(o);s.add(p);}],
  ['farHide entry',(o,s,c)=>c.farHideList.push([o,0,0])],['lookup ground',o=>o.name='ground_local'],['lookup bone',o=>o.name='Head'],
  ['layers',o=>o.layers.set(1)],['renderOrder',o=>o.renderOrder=2],['act3d root',(o,s)=>{const p=new THREE.Group();p.name='act3d_table';p.add(o);s.add(p);}],
  ['callback',o=>o.onBeforeRender=()=>{}],['other package',o=>o.userData.gfx2=true],['noMerge',o=>o.userData.noMerge=true],['farHide tag',o=>o.userData.farHide={x:0,z:0,r:10}],['hidden',o=>o.visible=false],['array',o=>o.material=[o.material]],['morph',o=>o.geometry.morphAttributes.position=[o.geometry.attributes.position.clone()]],
])test(`exclusion: ${name}`,()=>{const s=new THREE.Scene(),m=new THREE.MeshStandardMaterial(),a=mesh(m),b=mesh(m,30);s.add(a,b);const c=ctx(s);change(a,s,c);s.updateMatrixWorld(true);const parent=a.parent;applyDiet(c);assert.equal(a.parent,parent);assert.equal(b.parent,s);});
test('single bucket remains the same object and shared source geometry is not disposed',()=>{
  const s=new THREE.Scene(),a=mesh();s.add(a);const g=a.geometry;let disposed=false;g.addEventListener('dispose',()=>disposed=true);applyDiet(ctx(s));assert.equal(s.children[0],a);assert.equal(disposed,false);
});
test('build restores Math.random, including an exception, without consuming the caller sequence',()=>{
  const s=new THREE.Scene(),m=new THREE.MeshStandardMaterial();s.add(mesh(m),mesh(m,25));const orig=Math.random;let calls=0;
  const rng=()=>{calls++;return .25;};Math.random=rng;
  try{applyDiet(ctx(s));assert.equal(Math.random,rng);assert.equal(calls,0);
    const bad=new THREE.Scene();bad.add(mesh(m),mesh(m,25));calls=0;
    assert.throws(()=>applyDiet({...ctx(bad),mergeGeometries(){throw Error('test failure');}}),/test failure/);assert.equal(Math.random,rng);assert.equal(calls,0);
  }finally{Math.random=orig;}
});
test('flag off never invokes applyDiet and leaves a structural hash unchanged',()=>{
  const s=new THREE.Scene();s.add(mesh(),mesh());s.updateMatrixWorld(true);const before=sceneHash(s);let calls=0;
  for(const query of ['', '?gfx2=0','?gfx2=kits'])if(dietOn(query)){calls++;applyDiet(ctx(s));}
  assert.equal(calls,0);assert.equal(sceneHash(s),before);
});
test('default diet and public dietOnly leave scene structure and attributes untouched',()=>{
  for(const [hostname,search]of [['localhost','?gfx2=diet'],['localhost','?gfx2=1'],['example.org','?gfx2=diet&dietOnly=A']]){
    globalThis.location={hostname,search};const s=new THREE.Scene(),m=new THREE.MeshStandardMaterial();s.add(mesh(m),mesh(m,25));
    s.updateMatrixWorld(true);const before=sceneHash(s),result=applyDiet(ctx(s));
    assert.equal(sceneHash(s),before);assert.deepEqual(result.classes,{});assert.equal(result.extraGeoBytes,0);
  }
});

test('T2M caster rule is gated by local QA/profile/shadows and only acts at build time',async()=>{
  const {smallCasterRule}=await import('../js/gfx/diet/shadow.js');const old=globalThis.location;
  const fixture=()=>{const s=new THREE.Scene(),a=new THREE.Mesh(new THREE.BoxGeometry(.1,.1,.1),new THREE.MeshStandardMaterial()),b=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),a.material);a.castShadow=b.castShadow=true;s.add(a,b);s.updateMatrixWorld(true);return {s,a,b};};
  try{
    for(const [hostname,search,shadowOn,expected]of [['localhost','?qaProfile=T2M',true,1],['localhost','',true,0],['localhost','?qaProfile=T2M',false,0],['example.org','?qa=1&qaProfile=T2M',true,0],['localhost','?qaProfile=T1',true,0]]){
      globalThis.location={hostname,search};const {s,a,b}=fixture(),r=smallCasterRule({...ctx(s),shadowOn});assert.equal(r.casters,expected);assert.equal(a.castShadow,!expected);assert.equal(b.castShadow,true);
    }
  }finally{globalThis.location=old;}
});

test('roadnet shader exception requires the exact audited material and identity consumers',async()=>{
  const {roadMaterialAllowlist}=await import('../js/gfx/diet/classes.js');
  const s=new THREE.Scene(),m=new THREE.MeshPhongMaterial();m.name='roadnet';m.onBeforeCompile=()=>{};m.customProgramCacheKey=()=> 'roadnet-v4-lanes-wet';m.userData.tex=new THREE.DataArrayTexture(new Uint8Array(4),1,1,1);
  const o=mesh(m);o.position.set(0,0,0);o.name='roads_0,0';const n=o.geometry.attributes.position.count;o.geometry.setAttribute('aSurf',new THREE.Float32BufferAttribute(new Float32Array(n*4),4));o.geometry.setAttribute('aZeb',new THREE.Float32BufferAttribute(new Float32Array(n*2),2));s.add(o);s.updateMatrixWorld(true);
  assert.equal(roadMaterialAllowlist(s,THREE).has(m),true);
  const other=mesh(m,10);s.add(other);s.updateMatrixWorld(true);assert.equal(roadMaterialAllowlist(s,THREE).has(m),false);
});

test('A copies every merged source custom value and does not dispose a shared source',()=>{
  const s=new THREE.Scene(),m=new THREE.MeshStandardMaterial(),g=new THREE.BoxGeometry(2,3,4),n=g.attributes.position.count;
  g.setAttribute('custom',new THREE.Uint16BufferAttribute(Array.from({length:n},(_,i)=>i*17),1));
  const a=new THREE.Mesh(g,m),b=new THREE.Mesh(g,m),held=new THREE.Mesh(g,new THREE.MeshLambertMaterial());a.position.set(10,0,10);b.position.set(20,0,20);held.position.set(500,0,500);s.add(a,b,held);s.updateMatrixWorld(true);
  const wanted=[];for(const o of [a,b])for(const gg of splitAll(g,o.matrixWorld,Infinity,THREE).values())wanted.push(...gg.attributes.custom.array);
  let disposed=false;g.addEventListener('dispose',()=>disposed=true);applyDiet(ctx(s));const merged=s.children.find(o=>o.userData.dietClass==='A');
  assert.deepEqual([...merged.geometry.attributes.custom.array],wanted);assert.equal(held.geometry,g);assert.equal(disposed,false);
});
test('A never partially publishes a split source or increases the total object count',()=>{
  const s=new THREE.Scene(),m=new THREE.MeshStandardMaterial();
  for(let i=0;i<2;i++){const o=new THREE.Mesh(new THREE.BoxGeometry(1400,1,1400),m);o.position.y=i*2;s.add(o);}
  const originals=[...s.children];const r=applyDiet(ctx(s));assert.equal(r.classes.A.meshesIn,0);assert.deepEqual(s.children,originals);
});
test('displacement, custom blending and an unrelated shader instance stay excluded',()=>{
  for(const adjust of [m=>m.displacementMap=new THREE.Texture(),m=>m.blending=THREE.AdditiveBlending,m=>m.onBeforeCompile=()=>{}]){
    const s=new THREE.Scene(),m=new THREE.MeshStandardMaterial();adjust(m);const a=mesh(m),b=mesh(m,25);s.add(a,b);applyDiet(ctx(s));assert.deepEqual(s.children,[a,b]);
  }
});

test('identity world transforms preserve original normal bits without a second normalization',()=>{
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([1,0,1,2,0,1,1,0,2],3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute([.001,.999,.002,.001,.999,.002,.001,.999,.002],3));
  const out=[...splitAll(g,new THREE.Matrix4(),Infinity,THREE).values()][0];assert.deepEqual(out.attributes.normal.array,g.attributes.normal.array);
});

test('QA stats are a detached read-only snapshot and public origins do not receive them',()=>{
  const oldHP=globalThis.__hp,oldLocation=globalThis.location;
  try{
    globalThis.location={hostname:'localhost',search:''};globalThis.__hp={};const s=new THREE.Scene();applyDiet(ctx(s));
    const desc=Object.getOwnPropertyDescriptor(globalThis.__hp,'diet');assert.equal(typeof desc.get,'function');assert.equal(desc.set,undefined);
    const copy=globalThis.__hp.diet;copy.buildMs= -999;copy.excluded.fake=100;assert.notEqual(globalThis.__hp.diet.buildMs,-999);assert.equal(globalThis.__hp.diet.excluded.fake,undefined);
    globalThis.location={hostname:'example.org',search:'?qa=1'};globalThis.__hp={};applyDiet(ctx(new THREE.Scene()));assert.equal(Object.hasOwn(globalThis.__hp,'diet'),false);
  }finally{globalThis.__hp=oldHP;globalThis.location=oldLocation;}
});
