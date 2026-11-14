await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const T=await import('three');
const {createTreeBatch}=await import('../js/gfx/veg/tree_batch.js');
const {createDepthProxy}=await import('../js/gfx/shadow/cache.js');

test('GFX2FIXaFUFU T3 shadow selection keeps near ties stable per cascade and replaces distant casters',()=>{
  const scene=new T.Scene(),material=new T.MeshLambertMaterial(),depthMaterial=new T.MeshDepthMaterial();
  const geometry=new T.BoxGeometry(2,5,2),n=geometry.attributes.position.count,capacity=60;
  for(const [name,size]of [['aPiv',3],['aHt',1],['aSway',1]])geometry.setAttribute(name,new T.Float32BufferAttribute(new Float32Array(n*size),size));
  const source=new T.InstancedMesh(geometry,material,capacity),group={mesh:source,cap:capacity,kitIndex:0,cast:true,idx:Int32Array.from({length:capacity},(_,i)=>i)};
  source.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3).fill(.5),3);
  for(const name of ['aInst','aShape','aSeason']){group[name]=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);geometry.setAttribute(name,group[name]);}
  // Equal-distance ranks cross when the camera moves just five centimetres.
  for(let i=0;i<capacity;i++){source.setMatrixAt(i,new T.Matrix4().makeTranslation(i<30?-20:20,0,-30));group.aShape.array[i*4+1]=1;}
  const camera=new T.PerspectiveCamera(100,2,.1,400);camera.updateMatrixWorld();
  const batch=createTreeBatch({THREE:T,scene,groups:[group],recs:Array.from({length:capacity},()=>({kit:0})),material,depthMaterial,profile:'T3'});
  let depth;
  try{
    batch.update(camera);depth=createDepthProxy(batch.mesh);
    const shadow=new T.OrthographicCamera(-200,200,200,-200,.1,400);shadow.updateMatrixWorld();
    const select=cam=>{batch.mesh.userData.gfxPackedDepth({proxy:depth.proxy,camera:cam,viewCamera:camera});return depth.proxy._instanceInfo.flatMap((v,i)=>v.visible?[i]:[]);};
    const initial=select(shadow),main=batch.mesh._instanceInfo.map(v=>v.visible);
    assert.equal(initial.length,48,'T3 admits the looser roster without changing the main batch');
    assert.equal(batch.mesh.count,capacity);
    camera.position.x=.05;camera.updateMatrixWorld();
    assert.deepEqual(select(shadow),initial,'near-tied candidates cannot pop after a small camera movement');
    // A second cascade must have its own history, even with the same proxy.
    const other=shadow.clone();other.updateMatrixWorld();
    const independent=select(other);
    assert.equal(independent.filter(i=>i>=30).length,30,'a new cascade ranks its own nearest candidates');
    assert.deepEqual(select(shadow),initial,'another cascade cannot overwrite retained IDs');
    camera.position.x=120;camera.updateMatrixWorld();
    const moved=select(shadow);
    assert.equal(moved.filter(i=>i>=30).length,30,'a clearly nearer newcomer replaces a distant retained tree');
    assert.deepEqual(batch.mesh._instanceInfo.map(v=>v.visible),main,'shadow selection never edits canopy visibility');
    source.count=10;batch.update(camera);
    assert.deepEqual(select(shadow),Array.from({length:10},(_,i)=>i),'retired source instances leave every shadow roster');
    assert.equal(depth.proxy.count,10);
  }finally{depth?.dispose();batch.dispose();geometry.dispose();material.dispose();depthMaterial.dispose();}
});
