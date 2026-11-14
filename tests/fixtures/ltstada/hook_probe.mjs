await import('../../net/register.mjs');
const {default:assert}=await import('node:assert/strict');
const mode=process.argv[2]||'fallback';
const {fileURLToPath,pathToFileURL}=await import('node:url');
const root=process.env.LTSTADEXT_ROOT||fileURLToPath(new URL('../../../',import.meta.url));
const load=file=>import(pathToFileURL(root+'/'+file));
location.search=mode==='default'?'?qa=1':'?qa=1&lmproc='+(mode==='off'?'off':'only:svd_lachtray');
const T=await import('three');
const {groundHeightNoDeck}=await load('js/terrain.js');
const {makeDeckIndex}=await load('js/bridges.js');
const {openGeometryCache}=await load('js/lm/idle_build.js');
function memoryIDB(){
 const stores=new Map();let opened=false;
 return {open(){const r={};queueMicrotask(()=>{
  const db={get objectStoreNames(){return [...stores.keys()];},deleteObjectStore:n=>stores.delete(n),createObjectStore:n=>stores.set(n,new Map()),close(){},transaction(){
   const tx={objectStore(name){const store=stores.get(name);return {get(key){const q={};queueMicrotask(()=>{q.result=structuredClone(store.get(key));q.onsuccess?.();setImmediate(()=>tx.oncomplete?.());});return q;},put(v,k){store.set(k,structuredClone(v));setImmediate(()=>tx.oncomplete?.());},clear(){store.clear();}};}};return tx;
  }};r.result=db;if(!opened){opened=true;r.onupgradeneeded?.();}r.onsuccess?.();
 });return r;}};
}
const idb=memoryIDB();let cacheHits=0;
async function packet(data){
 const {makeCtx}=await load('js/lm/index.js');
 const mod=(await load('js/lm/svd_lachtray.js')).default;
 const world={lmMasses:[],facadeMats:[]};
 const {k,pend}=makeCtx(data.name,data.target,{world,LAND_H:2,groundHeightNoDeck},null);
 const info=await mod.build(k),buffers=[];
 for(const B of pend.builders)for(const b of B.bufs.values())if(b.i.length){
  const p=new Float32Array(b.p),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.computeBoundingSphere();
  buffers.push({p,n:new Float32Array(b.n),c:new Float32Array(b.c),u:new Float32Array(b.u),i:new Uint32Array(b.i),mk:b.mk,bk:b.bk,frame:B.f,nearR:B.nearR,material:0,sphere:[...g.boundingSphere.center.toArray(),g.boundingSphere.radius]});g.dispose();
 }
 return {name:data.name,tris:buffers.reduce((n,b)=>n+b.i.length/3,0),buffers,
  plan:{solids:pend.solids,colliders:pend.colliders,plants:pend.plants,terraces:pend.terraces,seats:mod.seats,frame:k.F,info},
  materials:[{id:0,key:'fixture',json:new T.MeshLambertMaterial().toJSON(),textures:{}}]};
}
if(mode==='worker'||mode==='cache'||mode==='reject'){
 globalThis.OffscreenCanvas=class {};
 globalThis.Worker=class {
  async run(m){
   if(m.type==='init'){
    if(mode==='reject')throw Error('expected test worker unavailable');
    this.cache=await openGeometryCache('ltstada-source-'+process.env.HP_TIER,idb);return {signature:'ltstada-transport',fonts:0};
   }
   if(m.type==='plan'){
    const key='stadium';
    if(mode==='cache')await this.cache.put(key,await packet(m.data));
    let p=await this.cache.get(key);this.hit=!!p;if(this.hit)cacheHits++;
    if(!p){p=await packet(m.data);await this.cache.put(key,p);}
    this.p=p;return {plan:structuredClone(p.plan),cacheHit:this.hit};
   }
   return {...structuredClone(this.p),cacheHit:this.hit,cache:{hits:cacheHits,misses:1,errors:0}};
  }
  postMessage(m){queueMicrotask(async()=>{try{this.onmessage({data:{id:m.id,result:await this.run(m)}});}catch(e){this.onmessage({data:{id:m.id,error:e.message}});}});}
  terminate(){}
 };
}
const {buildProcLandmarks}=await load('js/lm/index.js');
const mod=(await load('js/lm/svd_lachtray.js')).default;
const LT=(t,o)=>[478+.7586*t+.6518*o,624+.6518*t-.7586*o],th=Math.atan2(-.6518,.7586);
const legacyCircles=[150,240].flatMap(t=>{const[x,z]=LT(t+27,26);return [-18,0,18].map(d=>[x+d*Math.cos(th),z-d*Math.sin(th),10]);});
const[gx,gz]=LT(188,9);legacyCircles.push(...[-13,13,-19,19].map(d=>[gx+d*Math.cos(th),gz-d*Math.sin(th),Math.abs(d)===13?1.6:1.1]));
if(mode==='reconciled')for(const [index,circle]of [
 [0,[613.4450447926481,705.7931399725228,10]],
 [6,[620.2316626346521,727.0392640294792,1.6]],
 [7,[639.9521352156855,743.9833769062488,1.6]],
 [8,[615.6807843467215,723.12908413484,1.1]],
 [9,[644.5030135036162,747.8935568008881,1.1]],
])legacyCircles[index]=circle;
const scene=new T.Scene(),colliders=legacyCircles.map(([x,z,r])=>({x,z,r})),solids=[];
for(const name of ['dl_svd_khandai150','dl_svd_khandai240','dl_svd_cong','stadium_fence','neighbor']){const g=new T.Group();g.name=name;scene.add(g);}
const neighborCollider={x:12,z:13,r:10};colliders.push(neighborCollider);
const nearMisses=mode==='reconciled'?legacyCircles.map(([x,z,r])=>({x:x+.1,z,r})):[];colliders.push(...nearMisses);const nearMissSnapshot=structuredClone(nearMisses);
const world={decks:makeDeckIndex([]),lmMasses:[],facadeMats:[],farHideList:[]};
const state=await buildProcLandmarks(scene,{world,LAND_H:2,groundHeightNoDeck,colliders,lmSolids:solids,addCollider:(x,z,r)=>colliders.push({x,z,r}),lmSolid:(ring,key)=>solids.push({ring,key})});
state.releaseIdle?.();await state.done;
assert.equal(!!scene.getObjectByName('dl_svd_cong'),mode==='off','K1 legacy gate replacement follows lmproc mode');assert.ok(scene.getObjectByName('stadium_fence'));assert.ok(scene.getObjectByName('neighbor'));
assert.ok(colliders.includes(neighborCollider));assert.deepEqual(neighborCollider,{x:12,z:13,r:10});
assert.deepEqual(nearMisses,nearMissSnapshot,'exact relocated matches must preserve nearby unrelated colliders');
const p=state.planned.svd_lachtray,stadiumSolids=solids.filter(s=>s.key==='svd_lachtray'),stadiumMasses=world.lmMasses.filter(m=>m.key==='svd_lachtray');
if(mode==='off'){
 assert.equal(world.decks.terraces.length,0);assert.equal(state.seats?.svd_lachtray,undefined);assert.equal(p,undefined);
 assert.ok(mod.suppress.names.every(n=>scene.getObjectByName(n)));
 assert.equal(colliders.filter(c=>c.x===1e7||c.z===1e7).length,0,'off removes no legacy colliders');
}else{
 const stadiumTerraces=world.decks.terraces.filter(t=>['W','E','NW','SE'].includes(t.id));
 assert.equal(stadiumTerraces.length,4);assert.equal(state.built.svd_lachtray.removed.objects,3);assert.equal(state.built.svd_lachtray.removed.colliders,10);
 assert.ok(mod.suppress.names.every(n=>!scene.getObjectByName(n)));
 assert.equal(colliders.filter(c=>c.x===1e7&&c.z===1e7).length,10,'exactly ten legacy collider records removed');
 assert.deepEqual(state.seats.svd_lachtray,p.seats);assert.deepEqual(stadiumTerraces,p.terraces);
 assert.deepEqual(world.decks.terraces,Object.values(state.planned).flatMap(p=>p.terraces||[]),'all landmark terraces are installed without loss or duplication');
 assert.equal(stadiumMasses.filter(m=>m.ring.length>4).length,4,'four ambient/camera stand masses');
 assert.equal(stadiumSolids.length,12,'eight roof columns, two piers and two parked leaves are lmSolid');
 assert.equal(state.built.svd_lachtray.solids,12);
 assert.equal(Object.keys(state.built).filter(name=>name==='svd_lachtray').length,1,'one published stadium');
 assert.equal(new Set(scene.children.filter(o=>o.name.startsWith('lmp_svd_lachtray_')).map(o=>o.name)).size,5,'five unique stadium buckets');
 assert.ok(stadiumSolids.every(s=>s.ring.length===4));
 if(mode==='cache')assert.equal(cacheHits,1);
 if(mode==='reject'||mode==='fallback')assert.equal(state.fallback,true);
}
console.log('LTSTADA_PLAN '+JSON.stringify({mode,tier:+(process.env.HP_TIER||3),plan:p??null,cacheHits,order:state.order??[],standMasses:stadiumMasses.filter(m=>m.ring.length>4).length}));
