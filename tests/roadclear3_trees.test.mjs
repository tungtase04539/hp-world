await import('./net/register.mjs');
// Optional base control: git show 'ff5fc93b148387af7e0b5af52a9be27516d7a7b7:js/roadnet.js' (bounded loader; E10 CENSUS_ALLOW).
if(process.env.ROADCLEAR3_BASE==='1')await import('../tools/qa/roadclear/roadclear3_base_register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createHash}=await import('node:crypto');
const {fullWorld}=await import('../tools/qa/centralstrip/world_fixture.mjs');
const {ROADCLEAR3_TREE_PINS,canonicalRoadclear3Trees}=await import('../tools/qa/roadclear/roadclear3_provenance.mjs');
const log=console.log;console.log=console.warn=console.info=()=>{};
const {world,scene,T}=await fullWorld(),tier=+(process.env.HP_TIER||3),pin=ROADCLEAR3_TREE_PINS[tier];
test('ROADCLEAR3: broad clipped refuges retain every tree record and its original order',()=>{
 assert.equal(world.trees.recs.length,pin.count);
 const hash=createHash('sha256').update(canonicalRoadclear3Trees(world.trees.recs)).digest('hex');assert.equal(hash,pin.sha256);
 log('ROADCLEAR3_TREES '+JSON.stringify({tier,count:pin.count,sha256:hash,quantisation:1e-5}));
});
test('ROADCLEAR3: broad median geometry, utility poles and collision remain intact',()=>{
 const points=[[1127.7640900737415,1056.1399139917996],[1056.0472265184678,1088.1287308294038]];
 scene.updateMatrixWorld(true);const matrix=new T.Matrix4(),v=new T.Vector3();
 for(const [x,z]of points){
  assert.equal(world.roadNet.surfaceAt(x,z),.25,'wide median is retained');
  assert.ok(world.colliders.some(c=>Math.hypot(c.x-x,c.z-z)<.003),'original pole collider remains');
  let found=false;scene.traverse(m=>{if(!m.isInstancedMesh||m.name!=='props_furniture')return;for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);matrix.premultiply(m.matrixWorld);v.set(0,0,0).applyMatrix4(matrix);if(Math.hypot(v.x-x,v.z-z)<.003)found=true;}});assert.ok(found,'original pole mesh remains');
 }
});
