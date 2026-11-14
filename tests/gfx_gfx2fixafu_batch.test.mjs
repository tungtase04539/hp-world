await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const T=await import('three');
const {createTreeBatch}=await import('../js/gfx/veg/tree_batch.js');
const {createDepthProxy}=await import('../js/gfx/shadow/cache.js');

test('GFX2FIXaFU batches every assigned kit and caps only the independent packed-depth roster',()=>{
  const scene=new T.Scene(),material=new T.MeshLambertMaterial(),depthMaterial=new T.MeshDepthMaterial(),recs=[],groups=[];
  for(let kit=0;kit<2;kit++){
    const cap=20,geo=new T.BoxGeometry(2+kit,5,2),n=geo.attributes.position.count;
    geo.setAttribute('aPiv',new T.Float32BufferAttribute(new Float32Array(n*3),3));
    geo.setAttribute('aHt',new T.Float32BufferAttribute(new Float32Array(n).fill(1),1));
    geo.setAttribute('aSway',new T.Float32BufferAttribute(new Float32Array(n).fill(.2),1));
    const mesh=new T.InstancedMesh(geo,material,cap),g={mesh,cap,kitIndex:kit,cast:true,idx:new Int32Array(cap)};
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(cap*3).fill(.5),3);
    for(const name of ['aInst','aShape','aSeason']){g[name]=new T.InstancedBufferAttribute(new Float32Array(cap*4).fill(name==='aShape'?0:.3),4);geo.setAttribute(name,g[name]);}
    for(let k=0;k<cap;k++){
      g.idx[k]=recs.length;recs.push({kit});g.aShape.array[k*4+1]=1;
      mesh.setMatrixAt(k,new T.Matrix4().makeTranslation((k%5-2)*3,0,-20-Math.floor(k/5)*5-kit));
    }
    groups.push(g);scene.add(mesh);
  }
  const camera=new T.PerspectiveCamera(75,2,.1,200);camera.updateMatrixWorld();
  const random=Math.random;let randomCalls=0,batch;
  Math.random=()=>{randomCalls++;return random();};
  try{batch=createTreeBatch({THREE:T,scene,groups,recs,material,depthMaterial,profile:'T2M'});}finally{Math.random=random;}
  assert.equal(randomCalls,0,'submission bookkeeping must preserve the world builder RNG');
  let proxy;
  try{
    batch.update(camera);assert.equal(batch.stats().assigned,40);assert.equal(batch.mesh.count,40);
    assert.equal(batch.mesh._geometryCount,2,'all original kit geometries are retained');
    const before=batch.mesh._instanceInfo.map(v=>v.visible),matrix=new T.Matrix4();
    for(let id=0;id<40;id++){
      batch.mesh.getMatrixAt(id,matrix);
      assert.deepEqual(matrix.elements,Array.from(groups[Math.floor(id/20)].mesh.instanceMatrix.array.slice(id%20*16,id%20*16+16)));
    }
    proxy=createDepthProxy(batch.mesh);
    const shadowCamera=new T.OrthographicCamera(-100,100,100,-100,.1,300);shadowCamera.updateMatrixWorld();
    batch.mesh.userData.gfxPackedDepth({proxy:proxy.proxy,camera:shadowCamera,viewCamera:camera});
    assert.equal(proxy.proxy._instanceInfo.filter(v=>v.visible).length,8);
    assert.notEqual(proxy.proxy._instanceInfo,batch.mesh._instanceInfo);
    assert.deepEqual(batch.mesh._instanceInfo.map(v=>v.visible),before,'shadow capping must preserve every main canopy');
    camera.rotation.y=Math.PI;camera.updateMatrixWorld();batch.update(camera);
    assert.equal(batch.mesh.count,0,'only trees outside the camera frustum are omitted');
    camera.rotation.y=0;camera.updateMatrixWorld();batch.update(camera);
    assert.equal(batch.mesh.count,40,'re-entry restores all trees at the same LOD distance');
    assert.ok(batch.texture.image.data instanceof Float32Array,'instance data remains CPU-backed for context restore');
    const revision=batch.mesh.userData.gfxShadowRevision;
    groups[0].mesh.count=0;batch.update(camera);
    assert.equal(batch.stats().assigned,20);
    assert.ok(batch.mesh.userData.gfxShadowRevision>revision,'emptying a source group invalidates cached shadows');
    groups[0].mesh.count=20;batch.update(camera);
    batch.update(camera,{extensions:{has:()=>false}});
    assert.equal(batch.mesh.visible,false);
    assert.ok(groups.every(g=>g.mesh.visible&&g.mesh.castShadow),'drivers without multi-draw retain ordinary instanced submissions');
    let releases=0;batch.texture.addEventListener('dispose',()=>releases++);
    batch.dispose();batch.dispose();assert.equal(releases,1);
    batch.update(camera);assert.ok(groups.every(g=>g.mesh.visible),'disposed submission hooks cannot hide the retained source groups');
  }finally{proxy?.dispose();batch.dispose();for(const g of groups)g.mesh.geometry.dispose();material.dispose();depthMaterial.dispose();}
});
