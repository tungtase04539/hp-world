await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {fullWorld}=await import('../tools/qa/centralstrip/world_fixture.mjs');
const {production}=await import('../tools/qa/centralstrip/fixture.mjs');
const {BRIDGE_WAYS}=await production('js/mapdata.js');
const log=console.log;console.log=()=>{};console.warn=()=>{};
const {T,scene,world}=await fullWorld();scene.updateMatrixWorld(true);
const onRoad=(x,z)=>{const s=world.roadNet.surfaceAt(x,z);return s>.05&&s<.2;};
test('ROADCLEAR1: every physical night-park post and strip clears the actual carriageway across its full footprint',()=>{
 const bad=[];let instances=0,samples=0;
 const im=new T.Matrix4(),m=new T.Matrix4(),p=new T.Vector3();
 scene.traverse(mesh=>{
  if(!/^night_parks_(posts|edges)_/.test(mesh.name))return;
  mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox;
  for(let i=0;i<mesh.count;i++){
   instances++;mesh.getMatrixAt(i,im);m.multiplyMatrices(mesh.matrixWorld,im);
   const nx=Math.max(1,Math.ceil((b.max.x-b.min.x)*Math.abs(im.elements[0])/.1)),nz=Math.max(1,Math.ceil((b.max.z-b.min.z)*Math.abs(im.elements[10])/.1));
   let hit=null;
   for(let u=0;u<=nx;u++)for(let v=0;v<=nz;v++){
    p.set(b.min.x+(b.max.x-b.min.x)*u/nx,0,b.min.z+(b.max.z-b.min.z)*v/nz).applyMatrix4(m);samples++;
    if(onRoad(p.x,p.z))hit ||= [p.x,p.z];
   }
   if(hit)bad.push({mesh:mesh.name,instance:i,hit});
  }
 });
 log('ROADCLEAR1_DECORATION '+JSON.stringify({tier:+(process.env.HP_TIER||3),instances,samples,offenders:bad.length,first:bad.slice(0,4)}));
 assert.ok(instances>200&&samples>10000,'actual city population was tested');
 assert.deepEqual(bad,[]);
});
test('ROADCLEAR1: roadnet sidewalk paving has zero visible overlaps with every bridge approach, rasterised at 15 cm',()=>{
 const ways=BRIDGE_WAYS.filter(w=>w.kind==='ramp'),bad=[];let probes=0,triangles=0;
 const segs=ways.flatMap(w=>w.pts.slice(1).map((b,i)=>({a:w.pts[i],b,half:w.w/2,way:w.id})));
 scene.traverse(mesh=>{
  if(!/^sidewalk_/.test(mesh.name))return;
  const g=mesh.geometry,at=g.attributes.position,idx=g.index;
  for(let i=0;i<(idx?.count??at.count);i+=3){
   const vs=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(at,idx?idx.getX(i+k):i+k).applyMatrix4(mesh.matrixWorld));
   if(new T.Vector3().subVectors(vs[1],vs[0]).cross(new T.Vector3().subVectors(vs[2],vs[0])).y<1e-8)continue;
   const minX=Math.min(...vs.map(v=>v.x)),maxX=Math.max(...vs.map(v=>v.x)),minZ=Math.min(...vs.map(v=>v.z)),maxZ=Math.max(...vs.map(v=>v.z));
   const near=segs.filter(s=>Math.max(s.a[0],s.b[0])+s.half>=minX&&Math.min(s.a[0],s.b[0])-s.half<=maxX&&Math.max(s.a[1],s.b[1])+s.half>=minZ&&Math.min(s.a[1],s.b[1])-s.half<=maxZ);
   if(!near.length)continue;triangles++;
   const n=Math.max(1,Math.ceil(Math.max(vs[0].distanceTo(vs[1]),vs[1].distanceTo(vs[2]),vs[2].distanceTo(vs[0]))/.15));let hit=null;
   for(let u=0;u<=n;u++)for(let v=0;v<=n-u;v++){
    const p=vs[0].clone().multiplyScalar(1-(u+v)/n).addScaledVector(vs[1],u/n).addScaledVector(vs[2],v/n);probes++;
    for(const s of near){
     const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],l2=dx*dx+dz*dz,t=((p.x-s.a[0])*dx+(p.z-s.a[1])*dz)/l2;
     if(t<0||t>1)continue;
     const d=Math.abs((p.x-s.a[0])*dz-(p.z-s.a[1])*dx)/Math.sqrt(l2),h=s.a[2]+(s.b[2]-s.a[2])*t;
     if(d<s.half-.15&&p.y>=h-.039&&p.y<=h+.499)hit ||= {way:s.way,x:p.x,z:p.z,y:p.y};
    }
   }
   if(hit)bad.push({mesh:mesh.name,triangle:i/3,...hit});
  }
 });
 log('ROADCLEAR1_PAVING '+JSON.stringify({tier:+(process.env.HP_TIER||3),triangles,probes,offenders:bad.length,first:bad.slice(0,4)}));
 assert.ok(probes>50000&&triangles>100,'every ramp near the emitted paving was exercised');
 assert.deepEqual(bad,[]);
});
test('ROADCLEAR1: valid tree lighting is byte-identical; only pools belonging to removed posts disappear',async()=>{
 const {execFileSync}=await import('node:child_process');
 const {registerHooks}=await import('node:module');
 const source=execFileSync('git',['show','32ef7417e4f04e4e05337fb98557b674cb937056:js/night_parks.js'],{cwd:new URL('../',import.meta.url),encoding:'utf8',timeout:10000});
 const url=new URL('../js/night_parks.js?roadclear-original-lighting',import.meta.url).href;
 registerHooks({load(u,ctx,next){return u===url?{format:'module',source,shortCircuit:true}:next(u,ctx);}});
 const {createNightParks}=await import(url),wm=await import(new URL('../js/world.js?centralstrip-world',import.meta.url));
 const original=new T.Scene();createNightParks(original,world.trees,wm.groundHeight);
 const rows=mesh=>mesh?Array.from({length:mesh.count},(_,i)=>({matrix:Array.from(mesh.instanceMatrix.array.subarray(i*16,i*16+16)),color:mesh.instanceColor?Array.from(mesh.instanceColor.array.subarray(i*3,i*3+3)):null})):[];
 const key=r=>r.matrix[12].toFixed(3)+','+r.matrix[14].toFixed(3);
 for(const zone of [0,1]){
  const oldPosts=rows(original.getObjectByName('night_parks_posts_'+zone)),nowPosts=new Set(rows(scene.getObjectByName('night_parks_posts_'+zone)).map(key));
  const removed=new Set(oldPosts.filter(r=>!nowPosts.has(key(r))).map(key));
  const expected=rows(original.getObjectByName('night_parks_wash_'+zone)).filter(r=>!removed.has(key(r)));
  assert.deepEqual(rows(scene.getObjectByName('night_parks_wash_'+zone)),expected,'preserve every non-orphan light pool');
  assert.deepEqual(rows(scene.getObjectByName('night_parks_dots_'+zone)),rows(original.getObjectByName('night_parks_dots_'+zone)),'preserve all tree lights');
 }
});
