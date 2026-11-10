import '../net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const THREE=await import('three');
const {STREET_KIT}=await import('../../js/gfx/street/street_data.js');
const {buildItemGeometry,MATERIAL_CLASSES}=await import('../../js/gfx/street/parts.js');

const root=fileURLToPath(new URL('../../',import.meta.url));
const read=p=>fs.readFile(path.join(root,p),'utf8');
const factory=()=>import('../../js/v2/shop_cart_meshes.js');
const dataModule=()=>import('../../js/v2/shop_cart_data.js');
const shops=JSON.parse(await read('content/v2/shops.json'));
const kit=JSON.parse(await read('content/gfx/street_kit.json'));
const source=kit.items.find(item=>item.id==='cart_glass');
const sourceBefore=JSON.stringify(STREET_KIT);
const policy=[{lod:2,segments:4},{lod:1,segments:6},{lod:0,segments:12},{lod:0,segments:12}];
const view=(extra={})=>({version:1,id:'cart.fixture',kind:'cart',type:'banh_mi',open:true,
  position:{x:37.25,y:6.125,z:-18.5},yaw:Math.PI/3,...extra});
const close=(a,b,message)=>assert.ok(Math.abs(a-b)<1e-6,`${message}: ${a} / ${b}`);
const hash=s=>createHash('sha256').update(s).digest('hex');
const lf=s=>s.replace(/\r\n/g,'\n');
const errorCode=code=>error=>error.code===code;
const meshes=cart=>cart.root.children.filter(child=>child.isMesh);
const token=mesh=>MATERIAL_CLASSES[mesh.geometry.attributes.aMat.getX(0)];
const localBounds=cart=>meshes(cart).reduce((box,mesh)=>{
  mesh.geometry.computeBoundingBox();return box.union(mesh.geometry.boundingBox);
},new THREE.Box3());
const plainBounds=box=>({min:{x:box.min.x,y:box.min.y,z:box.min.z},max:{x:box.max.x,y:box.max.y,z:box.max.z},
  size:{x:box.max.x-box.min.x,y:box.max.y-box.min.y,z:box.max.z-box.min.z}});
const bytes=g=>Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)+(g.index?.array.byteLength??0);

// Verbatim dispatch contracts, plus the append-ready documentation markers.
const REQUIRES=[
  ['js/v2/solo/shop4.js',/export function createSoloShop4\(/],
  ['js/v2/shop_geometry.js',/export\s+(?:function|const)\s+acquireShopGeometry\b/],
  ['content/v2/shops.json',/"id"\s*:\s*"banh_mi"/],
  ['content/gfx/street_kit.json',/"id"\s*:\s*"cart_glass"/],
  ['js/gfx/street/parts.js',/export const itemById\b/],
  ['js/gfx/street/parts.js',/export function buildItemGeometry\(/],
  ['js/gfx/street/street_data.js',/export\s+const\s+STREET_KIT\b/],
  ['docs/v2/design/D1/SPEC.md',/footprint 1,2/],
  ['js/shared/v2/shop_sim.js',/banh_mi:\{jobId:\x27banh_mi_que\x27/],
];
const PROVIDES=[
  ['js/v2/shop_cart_meshes.js',/export\s+const\s+SHOP_CART_VIEW_VERSION\s*=\s*1\b/],
  ['js/v2/shop_cart_meshes.js',/export\s+function\s+createShopCart\b/],
  ['js/v2/shop_cart_data.js',/export\s+const\s+SHOP_CART_LOOK_VERSION\s*=\s*1\b/],
  ['tools/v2/gen_shop_cart_look.mjs',/export\s+async\s+function\s+generateShopCartLook\b/],
  ['docs/NX32acc_REPORT.md',/^## NX32a \(2026-11-10\)$/m],
  ['docs/NX32acc_REPORT.md',/CART_LOD_POLICY/],
  ['docs/NX32acc_REPORT.md',/NX32b/],
];

test('NX32a REQUIRES: all committed producer, design and mapping inputs exist',async t=>{
  for(const [file,regex]of REQUIRES){assert.match(await read(file),regex,file);t.diagnostic(`REQUIRES PASS ${file} :: ${regex.source}`);}
});

test('NX32a Provides: every produced path, verbatim export regex and documentation marker',async t=>{
  for(const [file,regex]of PROVIDES){assert.match(await read(file),regex,file);t.diagnostic(`PROVIDES PASS ${file} :: ${regex.source}`);}
});

test('NX32a generator: independent CLI outputs, committed module, hashes and approved mapping agree',async()=>{
  const {generateShopCartLook}=await import('../../tools/v2/gen_shop_cart_look.mjs');
  const {SHOP_CART_LOOK_VERSION,SHOP_CART_LOOK}=await dataModule();
  assert.equal(SHOP_CART_LOOK_VERSION,1);assert.equal(SHOP_CART_LOOK.version,1);assert.equal(SHOP_CART_LOOK.viewVersion,1);
  assert.deepEqual(SHOP_CART_LOOK.mapping,{banh_mi:{jobId:'banh_mi_que',itemId:'cart_glass'}});
  assert.deepEqual(SHOP_CART_LOOK.unsupportedTypes,shops.types.map(row=>row.id).filter(id=>id!=='banh_mi').sort());
  for(const file of ['content/v2/shops.json','content/gfx/street_kit.json'])assert.equal(SHOP_CART_LOOK.source.hashes[file],hash(await fs.readFile(path.join(root,file))));
  assert.deepEqual(SHOP_CART_LOOK.tiers,policy.map(p=>({lod:p.lod,builderLod:0,wheelSegments:p.segments})));
  assert.deepEqual(SHOP_CART_LOOK.cart,{itemId:'cart_glass',partCount:source.parts.length,sourceTriangles:source.tris_lod0});
  for(const key of new Set(source.parts.map(p=>p.m))){
    const material=kit.material_classes[key];
    assert.deepEqual(SHOP_CART_LOOK.materials[key],{roughness:material.rough,metalness:material.metal,opacity:material.opacity??1});
  }
  assert.ok(Object.isFrozen(SHOP_CART_LOOK)&&Object.isFrozen(SHOP_CART_LOOK.mapping.banh_mi)&&Object.isFrozen(SHOP_CART_LOOK.tiers[0]));
  const tmp=await fs.mkdtemp(path.join(root,'tests/v2/fixtures/nx32a/.generation-'));
  try{
    const outputs=[];
    for(const name of ['first.mjs','second.mjs']){
      const destination=path.join(tmp,name);
      const run=spawnSync(process.execPath,['tools/v2/gen_shop_cart_look.mjs','--out',destination],{cwd:root,encoding:'utf8',timeout:30000});
      assert.equal(run.status,0,run.stderr);outputs.push(lf(await fs.readFile(destination,'utf8')));
    }
    assert.equal(outputs[0],outputs[1]);assert.equal(outputs[0],lf(await read('js/v2/shop_cart_data.js')));
    assert.equal(outputs[0],lf(await generateShopCartLook()));
    assert.deepEqual((await fs.readdir(tmp)).sort(),['first.mjs','second.mjs']);
  }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

// Expected topology is counted analytically from the source grammar. Expected
// attributes are built one source part at a time, independent of cart grouping.
function expected(tier){
  const segments=policy[tier].segments,groups=new Map(),bounds=new THREE.Box3();let triangles=0;
  for(const original of source.parts){
    const p=structuredClone(original);if(p.m==='rubber'&&p.t==='c')p.seg=segments;
    triangles+=p.face?2:p.t==='b'?12:p.t==='c'?4*p.seg:assert.fail('unapproved source primitive');
    const g=buildItemGeometry({...structuredClone(source),parts:[p]},0);
    bounds.union(g.boundingBox);
    const group=groups.get(p.m)??[];group.push(g);groups.set(p.m,group);
  }
  return {triangles,groups,bounds,dispose:()=>{for(const gs of groups.values())for(const g of gs)g.dispose();}};
}

function proveTier(cart,tier){
  const reference=expected(tier);
  try{
    const children=meshes(cart),stats=cart.stats();let triangles=0,geometryBytes=0;
    assert.equal(children.length,reference.groups.size);assert.equal(cart.root.children.length,children.length);
    assert.equal(stats.tier,tier);assert.equal(stats.lod,policy[tier].lod);
    assert.equal(stats.builderLod,0);assert.equal(stats.wheelSegments,policy[tier].segments);assert.equal(stats.parts,source.parts.length);
    for(const mesh of children){
      const g=mesh.geometry,key=token(mesh),parts=reference.groups.get(key);
      assert.ok(parts,key);assert.ok(g.isBufferGeometry);assert.ok(g.attributes.position.count>0);
      triangles+=(g.index?g.index.count:g.attributes.position.count)/3;geometryBytes+=bytes(g);
      assert.deepEqual(mesh.position.toArray(),[0,0,0]);assert.deepEqual(mesh.scale.toArray(),[1,1,1]);
      assert.deepEqual(mesh.rotation.toArray(),[0,0,0,'XYZ']);
      for(const name of ['position','normal','color','aMat','uv']){
        assert.ok(g.attributes[name].array.every(Number.isFinite),key+' '+name);
        const expectedArray=new Float32Array(parts.flatMap(p=>Array.from(p.attributes[name].array)));
        assert.deepEqual(g.attributes[name].array,expectedArray,`T${tier} ${key} ${name}: all parts, tokens and axes preserved`);
      }
      const params=kit.material_classes[key],m=mesh.material;
      assert.equal(m.roughness,params.rough);assert.equal(m.metalness,params.metal);
      assert.equal(m.opacity,params.opacity??1);assert.equal(m.transparent,(params.opacity??1)<1);
      assert.equal(m.vertexColors,true);assert.equal(m.map,null);
      assert.equal(m.onBeforeCompile,THREE.Material.prototype.onBeforeCompile);
    }
    assert.equal(triangles,reference.triangles);assert.equal(stats.triangles,reference.triangles);assert.equal(stats.calls,reference.groups.size);
    assert.equal(stats.visibleCalls,cart.root.visible?stats.calls:0);assert.equal(stats.visibleTriangles,cart.root.visible?triangles:0);
    assert.deepEqual(stats.bounds,plainBounds(localBounds(cart)));assert.deepEqual(stats.bounds,plainBounds(reference.bounds));
    assert.deepEqual(stats.owned,{geometries:children.length,materials:new Set(children.map(m=>m.material)).size,textures:0,geometryBytes});
    assert.ok(Object.isFrozen(stats)&&Object.isFrozen(stats.bounds.min)&&Object.isFrozen(stats.view.position));
    close(stats.bounds.max.x,.87,'handle reach');close(stats.bounds.max.y,1.725,'sign height');close(stats.bounds.size.z,.64,'authored depth');
    assert.ok(stats.bounds.size.x>1.2,'protrusions extend beyond the placement decal');
    const wheels=children.find(mesh=>token(mesh)==='rubber').geometry.attributes.position;
    for(const side of [-1,1]){
      const y=[];for(let i=0;i<wheels.count;i++)if(Math.sign(wheels.getX(i))===side)y.push(wheels.getY(i));
      assert.ok(y.length>0);close(Math.min(...y),0,`T${tier} wheel ${side} ground`);close(Math.max(...y),.44,'authored wheel radius');
    }
    return triangles;
  }finally{reference.dispose();}
}

for(const tier of [0,1,2,3])test(`NX32a T${tier}: actual geometry, exact recipe, wheel contact, materials and measured costs`,async()=>{
  const {createShopCart,SHOP_CART_VIEW_VERSION}=await factory();assert.equal(SHOP_CART_VIEW_VERSION,1);
  const dto=view(),before=structuredClone(dto),cart=createShopCart(dto,{tier});
  try{
    assert.equal(cart.ok,true);assert.ok(cart.root.isGroup);assert.equal(cart.root.parent,null);
    assert.deepEqual(cart.root.scale.toArray(),[1,1,1]);assert.deepEqual(cart.root.position.toArray(),Object.values(dto.position));
    close(cart.root.rotation.y,dto.yaw,'yaw radians');proveTier(cart,tier);assert.deepEqual(dto,before);
  }finally{cart.dispose();}
});

test('NX32a stable root, authoritative pose and visibility, immutable snapshots and setTier cycles',async()=>{
  const {createShopCart}=await factory();const dto=view(),cart=createShopCart(dto,{tier:3}),identity=cart.root;
  try{
    const old=cart.stats();dto.position.y=900;assert.equal(old.view.position.y,6.125);
    const next=view({position:{x:-123.75,y:-8.625,z:41},yaw:-2.7,open:false});
    assert.equal(cart.update(next).ok,true);assert.equal(cart.root,identity);assert.equal(cart.root.visible,false);
    assert.deepEqual(cart.root.position.toArray(),[-123.75,-8.625,41]);close(cart.root.rotation.y,-2.7,'updated yaw');
    assert.equal(old.view.open,true);assert.equal(old.view.position.y,6.125);
    next.position.y=1;assert.equal(cart.stats().view.position.y,-8.625);
    const counts=[];
    for(const tier of [3,2,1,0,1,2,3,0]){
      assert.equal(cart.setTier(tier).ok,true);assert.equal(cart.root,identity);assert.equal(cart.root.visible,false);
      assert.deepEqual(cart.root.position.toArray(),[-123.75,-8.625,41]);close(cart.root.rotation.y,-2.7,'tier keeps yaw');
      counts.push(proveTier(cart,tier));
    }
    assert.ok(counts[0]>=counts[1]&&counts[1]>=counts[2]&&counts[2]>=counts[3]);
    assert.equal(cart.update(view({position:{x:-123.75,y:-8.625,z:41},yaw:Math.PI/2})).ok,true);
    assert.equal(cart.root.visible,true);cart.root.updateMatrixWorld(true);
    const forward=new THREE.Vector3(0,0,1).transformDirection(cart.root.matrixWorld);
    close(forward.x,1,'+Y yaw turns +Z toward +X');close(forward.z,0,'yaw axis');
    assert.equal(cart.root.parent,null);proveTier(cart,0);
  }finally{cart.dispose();}
});

test('NX32a invalid DTOs/tiers, identity changes and unsupported updates roll back before mutation',async()=>{
  const {createShopCart}=await factory();
  const getter=view();Object.defineProperty(getter,'open',{enumerable:true,get(){throw Error('getter must not execute');}});
  const invalid=[null,[],new Date(),{},view({version:2}),view({id:''}),view({id:'  '}),view({id:9}),view({kind:'front'}),
    view({type:''}),view({type:12}),view({open:1}),view({yaw:NaN}),view({yaw:Infinity}),view({yaw:'0'}),view({extra:1}),
    view({position:null}),view({position:[0,1,2]}),view({position:{x:0,z:0}}),view({position:{x:0,y:Infinity,z:0}}),
    view({position:{x:'0',y:0,z:0}}),view({position:{x:0,y:0,z:0,extra:1}}),Object.create(view()),getter];
  for(const dto of invalid)assert.throws(()=>createShopCart(dto,{tier:1}),errorCode('invalid_view'));
  for(const tier of [-1,4,1.5,NaN,Infinity,'1',null,undefined])assert.throws(()=>createShopCart(view(),{tier}),errorCode('invalid_tier'));
  for(const options of [undefined,null,{},[],{tier:0,extra:true}])assert.throws(()=>createShopCart(view(),options),errorCode('invalid_tier'));
  const cart=createShopCart(Object.freeze({...view(),position:Object.freeze({x:1,y:2,z:3})}),{tier:2});
  try{
    const before=cart.stats(),children=[...cart.root.children];
    const pose=()=>({position:cart.root.position.toArray(),rotation:cart.root.rotation.toArray(),scale:cart.root.scale.toArray(),
      visible:cart.root.visible,parent:cart.root.parent});
    const beforePose=pose();
    for(const dto of invalid){assert.throws(()=>cart.update(dto),errorCode('invalid_view'));assert.deepEqual(cart.stats(),before);assert.deepEqual(pose(),beforePose);}
    assert.throws(()=>cart.update(view({id:'different'})),errorCode('identity_change'));
    assert.deepEqual(cart.update(view({type:'tra_da',open:false})),{ok:false,code:'unsupported_type',type:'tra_da'});
    for(const tier of [-1,4,1.25,undefined,'0']){assert.throws(()=>cart.setTier(tier),errorCode('invalid_tier'));assert.deepEqual(cart.stats(),before);}
    assert.deepEqual(cart.stats(),before);assert.deepEqual(cart.root.children,children);assert.deepEqual(pose(),beforePose);
    assert.equal(cart.setTier(2).ok,true);assert.deepEqual(cart.root.children,children);
  }finally{cart.dispose();}
});

test('NX32a every unmapped G8 type and unknown type returns unsupported without render allocations',async()=>{
  const {createShopCart}=await factory();let allocations=0;
  const random=Math.random,setValues=THREE.Material.prototype.setValues,setAttribute=THREE.BufferGeometry.prototype.setAttribute;
  Math.random=()=>{allocations++;return random();};
  THREE.Material.prototype.setValues=function(...args){allocations++;return setValues.apply(this,args);};
  THREE.BufferGeometry.prototype.setAttribute=function(...args){allocations++;return setAttribute.apply(this,args);};
  try{
    for(const type of [...shops.types.map(row=>row.id).filter(id=>id!=='banh_mi'),'unknown','toString','__proto__']){
      for(const tier of [0,1,2,3])assert.deepEqual(createShopCart(view({type}),{tier}),{ok:false,code:'unsupported_type',type});
    }
    assert.equal(allocations,0);
  }finally{Math.random=random;THREE.Material.prototype.setValues=setValues;THREE.BufferGeometry.prototype.setAttribute=setAttribute;}
});

test('NX32a failed tier construction releases staged geometry and preserves the live cart',async()=>{
  const {createShopCart}=await factory(),cart=createShopCart(view(),{tier:3});
  const before=cart.stats(),children=[...cart.root.children],created=new Set(),disposed=new Map();
  const position=cart.root.position.toArray(),rotation=cart.root.rotation.toArray();
  const typeDescriptor=Object.getOwnPropertyDescriptor(THREE.Mesh.prototype,'type');
  const setAttribute=THREE.BufferGeometry.prototype.setAttribute,dispose=THREE.BufferGeometry.prototype.dispose;
  let construction=0;
  THREE.BufferGeometry.prototype.setAttribute=function(...args){created.add(this);return setAttribute.apply(this,args);};
  THREE.BufferGeometry.prototype.dispose=function(){disposed.set(this,(disposed.get(this)??0)+1);return dispose.call(this);};
  Object.defineProperty(THREE.Mesh.prototype,'type',{configurable:true,set(value){
    if(++construction===2)throw Error('injected mesh construction failure');
    Object.defineProperty(this,'type',{configurable:true,writable:true,enumerable:true,value});
  }});
  try{
    assert.throws(()=>cart.setTier(0),/injected mesh construction failure/);
    assert.equal(construction,2);assert.deepEqual(cart.stats(),before);assert.deepEqual(cart.root.children,children);
    assert.deepEqual(cart.root.position.toArray(),position);assert.deepEqual(cart.root.rotation.toArray(),rotation);
    assert.ok(created.size>0);assert.ok([...created].every(g=>disposed.get(g)===1));
    assert.ok(children.every(m=>!disposed.has(m.geometry)));
  }finally{
    THREE.BufferGeometry.prototype.setAttribute=setAttribute;THREE.BufferGeometry.prototype.dispose=dispose;
    if(typeDescriptor)Object.defineProperty(THREE.Mesh.prototype,'type',typeDescriptor);else delete THREE.Mesh.prototype.type;
    cart.dispose();
  }
});

test('NX32a two instances, replaced geometry, repeated rebuild/dispose and post-dispose calls own their resources',async()=>{
  const {createShopCart}=await factory(),a=createShopCart(view(),{tier:0}),b=createShopCart(view({id:'sibling'}),{tier:3});
  const scene=new THREE.Scene(),foreignGeometry=new THREE.BoxGeometry(),foreignMaterial=new THREE.MeshBasicMaterial(),foreign=new THREE.Mesh(foreignGeometry,foreignMaterial);
  let foreignDisposals=0;foreignGeometry.addEventListener('dispose',()=>foreignDisposals++);foreignMaterial.addEventListener('dispose',()=>foreignDisposals++);
  scene.add(a.root,b.root,foreign);a.root.add(new THREE.Mesh(foreignGeometry,foreignMaterial));
  const all=new Map(),materials=new Set();
  const track=cart=>{for(const mesh of meshes(cart).filter(m=>m!==foreign&&m.geometry!==foreignGeometry))for(const resource of [mesh.geometry,mesh.material])if(!all.has(resource)){
    all.set(resource,0);resource.addEventListener('dispose',()=>all.set(resource,all.get(resource)+1));if(resource.isMaterial)materials.add(resource);
  }};
  track(a);const aResources=new Set(all.keys());track(b);assert.equal([...all.keys()].filter(r=>aResources.has(r)).length,aResources.size);
  assert.ok(meshes(a).filter(m=>m.geometry!==foreignGeometry).every(m=>!meshes(b).some(n=>n.geometry===m.geometry||n.material===m.material)));
  try{
    const old=meshes(a).filter(m=>m.geometry!==foreignGeometry).map(m=>m.geometry);
    a.setTier(1);track(a);assert.ok(old.every(g=>all.get(g)===1));assert.ok([...materials].every(m=>all.get(m)===0));
    for(let i=0;i<20;i++){a.setTier(i%4);track(a);}
    a.dispose();a.dispose();assert.equal(a.root.parent,null);assert.equal(scene.children.includes(b.root),true);assert.equal(scene.children.includes(foreign),true);
    assert.equal(foreignDisposals,0);proveTier(b,3);
    assert.throws(()=>a.update(view()),errorCode('disposed'));assert.throws(()=>a.setTier(0),errorCode('disposed'));
    const stats=a.stats();assert.equal(stats.disposed,true);assert.equal(stats.calls,0);assert.equal(stats.triangles,0);
    assert.deepEqual(stats.owned,{geometries:0,materials:0,textures:0,geometryBytes:0});
    b.dispose();b.dispose();assert.ok([...all.values()].every(count=>count===1));assert.equal(foreignDisposals,0);
    for(let i=0;i<20;i++){const cart=createShopCart(view(),{tier:i%4});track(cart);cart.dispose();cart.dispose();}
    assert.ok([...all.values()].every(count=>count===1));assert.equal(JSON.stringify(STREET_KIT),sourceBefore);
  }finally{a.dispose();b.dispose();foreignGeometry.dispose();foreignMaterial.dispose();}
});

test('NX32a dormant import: fresh-process scene/DOM/listener/storage/timer spies and no game import edge',async()=>{
  const run=spawnSync(process.execPath,['tests/v2/fixtures/nx32a/import_spy.mjs'],{cwd:root,encoding:'utf8',timeout:30000});
  assert.equal(run.status,0,run.stdout+'\n'+run.stderr);assert.match(run.stdout,/NX32A_IMPORT_ACTIVITY=0/);
  const files=execFileSync('git',['ls-files','--','js'],{cwd:root,encoding:'utf8',timeout:10000}).trim().split('\n');
  for(const file of files.filter(f=>!/^js\/v2\/shop_cart_(?:meshes|materials|data)\.js$/.test(f))){
    assert.doesNotMatch(await read(file),/(?:import|export)[^;\n]*['"][^'"\n]*shop_cart_(?:meshes|materials|data)\.js['"]/,file+' has no installation edge');
  }
});
