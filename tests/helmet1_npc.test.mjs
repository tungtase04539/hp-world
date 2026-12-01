await import('./net/register.mjs');
const {register} = await import('node:module');
register('./net/stubs/npc4_assets_loader.mjs',import.meta.url);
const {default:test} = await import('node:test');
const {default:assert} = await import('node:assert/strict');
const THREE = await import('three');
const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
const {createNpc4} = await import('../js/npc4.js');
const {shippedActor} = await import('./net/helmet_relb_fixture.mjs');
const {autoRegisterInstances,updateInstanceCull} = await import('../js/instcull.js');

for(const tier of [3,1])test(`HELMET1 actual NPC traffic builder tier ${tier}: 8 riders and 8 passengers keep helmets through culling and retirement`,async t=>{
  const fetch=globalThis.fetch,load=GLTFLoader.prototype.loadAsync,perf=globalThis.performance;
  let now=10000;globalThis.performance={now:()=>now};
  globalThis.fetch=async()=>({ok:true,json:async()=>({roles:[],presets:[],assets:{}})});
  GLTFLoader.prototype.loadAsync=async()=>({scene:(await shippedActor()).actor,animations:[]});
  t.after(()=>{globalThis.fetch=fetch;GLTFLoader.prototype.loadAsync=load;globalThis.performance=perf;});
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.1,300);camera.position.set(900,4,8);camera.lookAt(900,2,0);camera.updateMatrixWorld();
  const npc=await createNpc4({scene,world:{groundHeight:()=>2,footSurfaceY:()=>2,resolveCollisions(){}},footprints:{blocked:()=>false},points:{},named:[],tier,radius:1588});t.after(()=>npc.dispose());
  const agents=Array.from({length:8},(_,i)=>({type:'bike',kind:['scooter','underbone','bigscooter'][i%3],x:900+(i%4)*2,z:Math.floor(i/4)*3,y:2,h:0,v:2,opt:1,audioId:i+1,audioRole:i%2?'V14':'V12'}));
  for(let frame=0;frame<35;frame++){
    now+=200;npc.prepareRiders(agents,camera);npc.updateRiders(agents,camera,.016,{x:900,z:0});await new Promise(r=>setImmediate(r));
  }
  const helmets=[];scene.traverse(o=>{if(o.name==='traffic-helmet')helmets.push(o);});
  assert.equal(npc.stats().riderModels,16);assert.equal(helmets.length,16);
  autoRegisterInstances(scene);now+=1000;updateInstanceCull(900,0);scene.updateMatrixWorld(true);scene.onBeforeRender(null,scene,camera,null);
  assert.ok(helmets.every(o=>o.parent.visible&&o.visible&&o.count===1),'all actual rider helmets survive origin-distance culling');
  const batches=scene.children.filter(o=>o.name==='rider-gear-batch');assert.equal(batches.length,1);assert.equal(batches[0].count,16);
  assert.ok(batches[0].geometry.index.count/3<=(tier===3?180:80));
  now+=1000;npc.prepareRiders([],camera);npc.updateRiders([],camera,.016,{x:900,z:0});
  assert.equal(scene.getObjectByName('traffic-helmet'),undefined);assert.equal(scene.getObjectByName('rider-gear-batch'),undefined);
});
