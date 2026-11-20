await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const THREE=await import('three');
const {iosTexCap}=await import('../js/tex_cap.js');
const {smoothRequested,createSharp,sharpPolicy}=await import('../js/sharp.js');
const {signRayTargets}=await import('../js/lm/place_signs.js');

test('LOWEND2 owner review accepts one smooth=1 on T0/1',()=>{
  for(const tier of [0,1,2,3]){
    for(const search of ['', '?smooth=0','?smooth=yes','?smooth=1&smooth=0','?smooth=textures','?smooth=pixels','?smooth=signs']){
      assert.equal(smoothRequested(tier,search),false);
    }
    assert.equal(smoothRequested(tier,'?smooth=1'),tier<=1);
  }
});

test('LOWEND1 texture budget reuses iOS caps, including on software; normal and high-tier budgets stay intact',()=>{
  const baseline=iosTexCap({ios:true,tier:1,search:''});
  assert.deepEqual(baseline,{hero:1024,other:512});
  for(const tier of [0,1]){
    assert.deepEqual(iosTexCap({ios:false,tier,search:'?smooth=1'}),baseline);
    assert.deepEqual(iosTexCap({ios:true,tier,search:'?smooth=0'}),baseline);
    assert.equal(iosTexCap({ios:false,tier,search:'?smooth=pixels'}),null);
  }
  assert.equal(iosTexCap({ios:false,tier:3,search:'?smooth=1'}),null);
});

test('LOWEND1 pixel budget covers bind, resize, battery and fixed sharp override without persisting an experiment',()=>{
  for(const tier of [0]){
    const options={tier,isMobile:true,dpr:3,cssW:932,cssH:430,params:new URLSearchParams('smooth=1')};
    const writes=[],calls=[],storage={setItem:(...args)=>writes.push(args),getItem:()=>null};
    const api=createSharp({...options,storage,session:null});
    const target=.625;
    assert.equal(api.pixelRatio,target);
    assert.equal(api.antialias,false);
    api.bind(pr=>calls.push(pr));api.resize(430,932);api.setBattery(true);api.setBattery(false);
    for(const ts of [0,1300,3000,5500,9000])api.frame(ts);
    assert.equal(api.current,target);assert.deepEqual(calls,[target]);assert.deepEqual(writes,[]);
    assert.equal(sharpPolicy({...options,params:new URLSearchParams('smooth=1&sharp=1.25')}).pixelRatio,1.25);
  }
  for(const tier of [1,2,3]){
    const options={tier,isMobile:true,dpr:3,cssW:932,cssH:430};
    assert.deepEqual(sharpPolicy({...options,params:new URLSearchParams('smooth=1')}),sharpPolicy(options));
    const before=createSharp(options),after=createSharp({...options,params:new URLSearchParams('smooth=1')});
    const a=[],b=[];before.bind(pr=>a.push(pr));after.bind(pr=>b.push(pr));
    for(const api of [before,after]){api.resize(430,932);api.setBattery(true);api.setBattery(false);}
    assert.deepEqual(a,b);
  }
});

test('LOWEND1 sign rays visit fewer positions and return native hits across groups, draw ranges and transforms',()=>{
  const geometry=new THREE.PlaneGeometry(200,80,160,80);
  geometry.rotateX(-Math.PI/2);
  const total=geometry.index.count;geometry.clearGroups();
  geometry.addGroup(0,total/2,0);geometry.addGroup(total/2,total/2,1);
  geometry.setDrawRange(6,total-12);
  const mesh=new THREE.Mesh(geometry,[new THREE.MeshBasicMaterial(),new THREE.MeshBasicMaterial({side:THREE.DoubleSide})]);
  mesh.position.set(-14,3,17);mesh.rotation.z=.04;mesh.scale.set(1.2,.8,.9);mesh.updateMatrixWorld(true);
  const targets=signRayTargets([mesh]);
  assert.ok(targets.length>1);
  const pos=geometry.attributes.position,get=pos.getX;let reads=0;
  pos.getX=function(i){reads++;return get.call(this,i);};
  const ray=new THREE.Raycaster(),digest=hits=>hits.map(h=>[h.distance,h.faceIndex,h.face.materialIndex,...h.point.toArray(),...h.face.normal.toArray()]);
  let original=0,indexed=0;
  for(const [x,z] of [[-14,17],[20,13],[4,-15],[-74,33],[-134,17],[500,75]]){
    ray.set(new THREE.Vector3(x,40,z),new THREE.Vector3(0,-1,0));ray.far=100;
    reads=0;const expected=digest(ray.intersectObject(mesh,false));original+=reads;
    reads=0;assert.deepEqual(digest(ray.intersectObjects(targets,false)),expected);indexed+=reads;
  }
  assert.ok(indexed<original/3);
  assert.deepEqual(geometry.drawRange,{start:6,count:total-12});
  const skin=new THREE.SkinnedMesh(geometry),custom=mesh.clone();custom.raycast=()=>{};
  assert.deepEqual(signRayTargets([skin,custom]),[skin,custom]);
});
