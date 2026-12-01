await import('./net/register.mjs');
// NQCAM3: replay unchanged tests against the pinned base via TEST_TARGET_ROOT.
const {default:test}=await import('node:test'),{default:assert}=await import('node:assert/strict');
const {pathToFileURL}=await import('node:url'),path=await import('node:path'),{createHash}=await import('node:crypto');
const A=await import('../tools/qa/nqcampus/cam_audit.mjs'),ctx=await A.setup();
const {CV,THREE:T}=ctx,url=p=>pathToFileURL(path.join(ctx.root,p)).href;
const terrace=id=>ctx.b.pend.terraces.find(t=>t.id===id);
const along=(t,f,g=.5)=>{const R=t.ring;return [R[0][0]+(R[1][0]-R[0][0])*f+(R[3][0]-R[0][0])*g,R[0][1]+(R[1][1]-R[0][1])*f+(R[3][1]-R[0][1])*g,t.rows[0].y];};

test('NQCAM3 yard-facing veranda walks: less than 3% opaque hidden frames, with the raw obstruction retained as a control',()=>{
 let frames=0,hidden=0,raw=0;const rows=[];
 for(const id of ['D7_veranda_0','D7_veranda_1','D8_veranda_0','D8_veranda_1'])for(const yaw of id.startsWith('D7')?[0,45,315]:[180,135,225])for(const speed of [3,7]){
  const t=terrace(id);let rawHere=0;
  const {S}=A.simulate(ctx,[along(t,.03),along(t,.97)],{yaw,pitch:.34,dist:13,speed},{onFrame:({x,y,z,camera})=>{
   const c=camera.position;rawHere+=Number(ctx.tri.seg(c.x,c.y,c.z,x,y+1.2,z,.3,.3,false,true)>=0&&ctx.tri.seg(c.x,c.y,c.z,x,y+1.7,z,.3,.3,false,true)>=0);
  }});
  frames+=S.frames;hidden+=S.hiddenF;raw+=rawHere;rows.push({id,yaw,speed,frames:S.frames,hidden:S.hiddenF,raw:rawHere});
  assert.equal(S.wallF,0,id+': physical wall safety is unchanged');
 }
 console.log('NQCAM3_PIERS '+JSON.stringify({frames,hidden,raw,share:hidden/frames,rows}));
 assert.ok(raw>frames*.09,'the control must actually put piers between camera and player'); // CAMKEYS2 task 1: early visibility rescue reduces raw overlap from 12.83% to 9.77%; retain the exercised control.
 assert.ok(hidden<frames*.03,`opaque hidden ${hidden}/${frames} exceeds 3%`);
});

test('NQCAM3 dither is restricted to pier vertices of the private campus material, with no added draw batch',async()=>{
 const b=await ctx.probe.buildLayout(ctx.root),B=b.pend.builders.find(B=>B.bufs.has('stucco|core'));
 const {material}=await import(url('js/lm/kit.js')),shared=material('stucco'),privateMat=B.custom.get('stucco')?.m;
 assert.ok(privateMat&&privateMat!==shared,'campus stucco must own a separate material');
 assert.equal(privateMat.map,shared.map,'texture is shared, never duplicated');
 // INTEG2: 6 -> 7 is NQFENCE1's private inward boundary material (nq_boundary_inner|core); NQCAM3 itself still adds no batch.
 assert.equal(b.buffers.size,8,'six campus batches plus the NQFENCE1 inward boundary batch and the NQWIN2 opening atlas batch');assert.ok(b.buffers.has('nq_opening_frames|core'));assert.ok(b.buffers.has('nq_boundary_inner|core'));
 const scene=new T.Scene(),other=new T.Mesh(new T.BoxGeometry(1,1,1),shared);scene.add(other);
 const camera=new T.PerspectiveCamera(),feet=new T.Vector3(-230,2.08,310);camera.position.set(-230,5,297);
 const beforeKey=shared.customProgramCacheKey(),beforeHook=shared.onBeforeCompile,result=B.flush(scene,'lmp_thptnq');
 const count=scene.children.length,fade=CV.createPierFade();fade(scene,camera,feet);
 const mesh=result.meshes.find(m=>m.name==='lmp_thptnq_stucco'),mask=mesh.geometry.attributes.nqPier;
 assert.ok(mask&&mask.array.some(v=>v===1)&&mask.array.some(v=>v===0));
 const expected=new Set();for(const [start,n]of privateMat.userData.nqCam3Piers)for(let i=start;i<start+n;i++)expected.add(mesh.geometry.index.array[i]);
 for(let i=0;i<mask.count;i++)assert.equal(mask.getX(i),Number(expected.has(i)),'non-pier vertex '+i);
 assert.equal(scene.children.length,count);assert.equal(other.material,shared);assert.equal(shared.onBeforeCompile,beforeHook);assert.equal(shared.customProgramCacheKey(),beforeKey);
 assert.equal(mesh.material.transparent,false);assert.equal(mesh.material.depthWrite,true);
 const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <alphatest_fragment>'};
 mesh.material.onBeforeCompile(shader,{});assert.equal(shader.uniforms.nqCamOn.value,1);assert.match(shader.fragmentShader,/vNqPier>0\.5/);assert.match(shader.fragmentShader,/discard/);
 for(const point of [new T.Vector3(-230,3.2,303),new T.Vector3(-228,3.2,303),new T.Vector3(-230,3.2,315)]){
  const d=point.clone().sub(shader.uniforms.nqCamEye.value),t=d.dot(shader.uniforms.nqCamAxis.value),r=Math.hypot(d.dot(shader.uniforms.nqCamRight.value)/t,d.dot(shader.uniforms.nqCamUp.value)/t),s=Math.max(0,Math.min(1,(r-.7)/.3));
  const gpu=t>0&&t<1?.06+.94*s*s*(3-2*s):1;assert.ok(Math.abs(gpu-CV.pierCoverage(camera.position,feet,point))<1e-12,'vertex projection agrees with independent world-ray oracle');
 }
 const renderWith=view=>mesh.material.onBeforeRender({},scene,view,mesh.geometry,mesh,null),photo=new T.PerspectiveCamera();photo.position.copy(camera.position);
 renderWith(photo);assert.equal(shader.uniforms.nqCamOn.value,0,'a photo/secondary camera cannot inherit the walking-camera hole');
 renderWith(camera);assert.equal(shader.uniforms.nqCamOn.value,1,'the main view restores its coverage in the same frame');
 camera.position.x+=1;renderWith(camera);assert.equal(shader.uniforms.nqCamOn.value,0,'a cinematic move without updateCamera disables stale projection');camera.position.x-=1;
 renderWith(camera);assert.equal(shader.uniforms.nqCamOn.value,1);
 fade(scene,camera,null);assert.equal(shader.uniforms.nqCamOn.value,0,'outside or mounted disables fading');
 for(let i=0;i<120;i++)fade(scene,camera,feet);assert.equal(scene.children.length,count,'no per-frame material or mesh growth');
 assert.equal(CV.pierCoverage({x:0,y:1,z:0},{x:0,y:.05,z:10},{x:0,y:1,z:5}),.06);
 assert.equal(CV.pierCoverage({x:0,y:1,z:0},{x:0,y:.05,z:10},{x:3,y:1,z:5}),1,'adjacent pier stays opaque');
 assert.equal(CV.pierCoverage({x:0,y:1,z:0},{x:0,y:.05,z:10},{x:0,y:1,z:11}),1,'behind player stays opaque');
 const patched=mesh.material;let released=0;patched.addEventListener('dispose',()=>released++);scene.remove(mesh);assert.equal(released,1);assert.equal(mesh.material,privateMat);
 scene.add(mesh);fade(scene,camera,feet);assert.notEqual(mesh.material,privateMat,'same child count after reload still rebinds');assert.notEqual(mesh.material,patched);
 scene.remove(mesh);
 // idle_build publishes through a temporary transparent copy, then restores lmOriginalMaterial.
 const temporary=privateMat.clone();temporary.transparent=true;temporary.opacity=.2;mesh.material=temporary;mesh.userData.lmOriginalMaterial=privateMat;scene.add(mesh);fade(scene,camera,feet);
 assert.equal(mesh.material,temporary,'the publication fade still owns its temporary copy');const published=mesh.userData.lmOriginalMaterial;
 assert.notEqual(published,privateMat);assert.equal(published.transparent,false);assert.equal(published.opacity,1,'fade completion cannot leave campus stucco transparent');
 mesh.material=published;delete mesh.userData.lmOriginalMaterial;temporary.dispose();scene.remove(mesh);
 for(const m of result.meshes){m.geometry.dispose();m.material.dispose();}other.geometry.dispose();
});

test('NQCAM3 outside-campus camera matches the pinned-base fixture bit for bit',async()=>{
 // The immutable source fixture runs on the same engine: arm64/x64 may differ by an ULP in Math.sin.
 const {execFileSync}=await import('node:child_process'),BASE='cebe77f81901141eff417876f2d059bac93a0ebd';
 const source=file=>execFileSync('git',['show',BASE+':'+file],{cwd:ctx.probe.ROOT,encoding:'utf8',timeout:30000,maxBuffer:1<<20});
 const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
 const cv=data(source('js/cam_volumes.js')),fpSource=source('js/footprints.js').replace("'./cam_volumes.js'",JSON.stringify(cv))
  .replace("'./buildings_data.js'",JSON.stringify(url('js/buildings_data.js'))).replace("'./landmark_polys.js'",JSON.stringify(url('js/landmark_polys.js')));
 const {footprintIndex}=await import(data(fpSource)),main=source('js/main.js'),start=main.indexOf('function updateCamera(dt) {'),body=main.slice(start,main.indexOf('\ncamera.position.set(SPAWN.x',start));
 const H=A.cameraHost(ctx),reference=A.cameraHost(ctx,body,footprintIndex(ctx.world)),hash=createHash('sha256'),baseHash=createHash('sha256');
 for(const [x,z]of [[-310,270],[-180,275],[-240,205],[-235,350],[0,0],[300,-600]])for(const yaw of [0,.7,2,4.5])for(const dist of [3,13,40,90]){
  for(const h of [H,reference]){h.pState.pos.set(x,2.08,z);Object.assign(h.cam,{yaw,pitch:.34,dist,snap:true});}
  for(let i=0;i<120;i++)for(const [h,digest]of [[H,hash],[reference,baseHash]]){
   h.pState.pos.x=x+Math.sin(i*.05)*.2;h.update(1/60);digest.update(Buffer.from(new Float64Array([...h.camera.position.toArray(),...h.camera.quaternion.toArray(),h.cam.cur]).buffer));
  }
 }
 const actual=hash.digest('hex'),expected=baseHash.digest('hex');console.log('NQCAM3_OUTSIDE '+JSON.stringify({actual,expected,poses:11520,base:BASE}));assert.equal(actual,expected);
});
