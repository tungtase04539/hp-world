await import('../../net/register.mjs');
const {default:assert}=await import('node:assert/strict');
const mode=process.argv[2]||'fallback';
location.search='?qa=1&lmproc='+(mode==='off'?'off':mode==='absent'?'only:missing':'only:svd_lachtray');
const T=await import('three');
const {groundHeightNoDeck}=await import('../../../js/terrain.js');
const {makeDeckIndex}=await import('../../../js/bridges.js');
const {openGeometryCache}=await import('../../../js/lm/idle_build.js');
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
 const {makeCtx}=await import('../../../js/lm/index.js');
 const mod=(await import('../../../js/lm/svd_lachtray.js')).default;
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
const {buildProcLandmarks}=await import('../../../js/lm/index.js');
const mod=(await import('../../../js/lm/svd_lachtray.js')).default;
const scene=new T.Scene(),colliders=mod.suppress.circles.slice(0,10).map(([x,z,r])=>({x,z,r})),solids=[];
for(const name of [...mod.suppress.names,'dl_svd_cong','stadium_fence','neighbor']){const g=new T.Group();g.name=name;scene.add(g);}
colliders.push({x:12,z:13,r:10});
const world={decks:makeDeckIndex([]),lmMasses:[],facadeMats:[],farHideList:[]};
const {footprintIndex}=await import('../../../js/footprints.js');
const fp=footprintIndex(world); // Before installPlan: registration must remain live.
const state=await buildProcLandmarks(scene,{world,LAND_H:2,groundHeightNoDeck,colliders,lmSolids:solids,addCollider:(x,z,r)=>colliders.push({x,z,r}),lmSolid:(ring,key)=>solids.push({ring,key})});
state.releaseIdle?.();await state.done;
assert.equal(!!scene.getObjectByName('dl_svd_cong'),mode==='off'||mode==='absent');assert.ok(scene.getObjectByName('stadium_fence'));assert.ok(scene.getObjectByName('neighbor'));
assert.deepEqual(colliders.at(-1),{x:12,z:13,r:10});
const p=state.planned.svd_lachtray;
if(mode==='off'||mode==='absent'){
 assert.equal(world.camSlabs,undefined);assert.equal(fp.slabBoom(0,0,0,0,1,0,13),13);assert.equal(fp.slabCap(0,0,0),Infinity);
 assert.equal(world.decks.terraces.length,0);assert.equal(state.seats?.svd_lachtray,undefined);assert.equal(p,undefined);
 assert.ok(mod.suppress.names.every(n=>scene.getObjectByName(n)));
}else{
 assert.deepEqual(world.camSlabs,mod.camSlabs);
 const slab=world.camSlabs[0],x=slab.ring.reduce((n,p)=>n+p[0]/4,0),z=slab.ring.reduce((n,p)=>n+p[1]/4,0);
 assert.ok(fp.slabBoom(x,slab.y0-1,z,0,1,0,13)<13);assert.equal(fp.slabCap(x,z,slab.y0-1),slab.y0-.35);
 assert.equal(world.decks.terraces.length,4);assert.equal(state.built.svd_lachtray.removed.objects,4);assert.equal(state.built.svd_lachtray.removed.colliders,10);
 assert.ok(mod.suppress.names.every(n=>!scene.getObjectByName(n)));
 assert.deepEqual(state.seats.svd_lachtray,p.seats);assert.deepEqual(world.decks.terraces,p.terraces);
 assert.equal(world.lmMasses.filter(m=>m.ring.length>4).length,4,'four ambient/camera stand masses');
 assert.equal(solids.length,12,'eight roof columns plus two gate piers and two parked leaves are lmSolid');
 assert.ok(solids.every(s=>s.ring.length===4));
 if(mode==='cache')assert.equal(cacheHits,1);
 if(mode==='reject'||mode==='fallback')assert.equal(state.fallback,true);
}
console.log('LTSTADBFU_PLAN '+JSON.stringify({mode,tier:+(process.env.HP_TIER||3),plan:p??null,slabs:world.camSlabs??[],cacheHits,order:state.order??[],standMasses:world.lmMasses.filter(m=>m.ring.length>4).length}));
