// Borrow the single capture browser after its game context is closed.
const result={done:false,ok:false,profiles:[],bakes:[],errors:[]};window.__xb5b4=result;
let renderer;
try{
 const THREE=await import('three');
 const parked=await import('../../../js/gfx/street/parked.js');
 const {buildParkedRows}=await import('../../../js/gfx/street/parked_render.js');
 const {rawInput,stateFor}=await import('./input.mjs');
 const {finishDressingPlan}=await import('../../../js/gfx/street/context.js');
 const {warmAll,listWarm}=await import('../../../js/gfx/warmup.js');
 const state=stateFor(parked,rawInput({cells:1,length:60,wet:true}));parked.parkedPass.run(state);
 renderer=new THREE.WebGLRenderer({alpha:true,antialias:false});renderer.setSize(640,360);renderer.setPixelRatio(1);document.body.append(renderer.domElement);
 const {TIER,GPU_NAME}=await import('../../../js/device.js');result.device={tier:TIER,gpu:GPU_NAME};
 const render=renderer.render.bind(renderer);
 renderer.render=(scene,camera)=>{
  render(scene,camera);const target=renderer.getRenderTarget();
  if(target?.texture.name==='parked_rows'){
   const v=renderer.getViewport(new THREE.Vector4()),pixels=new Uint8Array(v.z*v.w*4);renderer.readRenderTargetPixels(target,v.x,v.y,v.z,v.w,pixels);
   let opaque=0;for(let i=3;i<pixels.length;i+=4)opaque+=pixels[i]>0;
   result.bakes.push({profile:result.currentProfile,pixels:v.z*v.w,opaque});if(!opaque)throw Error('Empty riderless row-card bake');
  }
 };
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x9e9a92);scene.add(new THREE.HemisphereLight(0xffffff,0x7d7a73,3));
 const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(3,6,4);scene.add(light);
 const camera=new THREE.PerspectiveCamera(55,640/360,.1,500),baselineWarm=listWarm().length;
 // r186 retains the renderer's DFG_LUT (16x16 RG16F) after the last Standard
 // material is disposed. Prime this shared resource before measuring ownership.
 const primeGeometry=new THREE.BoxGeometry(.1,.1,.1),primeMaterial=new THREE.MeshStandardMaterial(),prime=new THREE.Mesh(primeGeometry,primeMaterial);
 prime.position.z=-2;prime.frustumCulled=false;scene.add(prime);renderer.render(scene,camera);
 prime.removeFromParent();primeGeometry.dispose();primeMaterial.dispose();renderer.render(scene,camera);
 const baselineMemory={...renderer.info.memory};result.baselineMemory=baselineMemory;
 const first=state.bikes[0],focus={x:first.pose.x+25,y:first.pose.y,z:first.pose.z};
 for(const profile of ['T3','T2','T2M','T1','T0']){
  result.currentProfile=profile;
  const plan=finishDressingPlan(state,profile),adapter=buildParkedRows(plan,{renderer});
  try{
   await adapter.ready;for(const m of adapter.meshes)scene.add(m);
   camera.position.set(focus.x,focus.y+3,focus.z+9);camera.lookAt(focus.x,focus.y+.7,focus.z);camera.updateMatrixWorld(true);
   await warmAll(renderer,camera,{profile,lightingScene:scene});const programs=renderer.info.programs.length,programKeys=renderer.info.programs.map(p=>p.cacheKey),frames=[];
   for(const distance of [9,60,150,301]){
    camera.position.set(focus.x,focus.y+3,focus.z+distance);camera.lookAt(focus.x,focus.y+.7,focus.z);camera.updateMatrixWorld(true);adapter.update(camera);renderer.render(scene,camera);
    const s=adapter.frameStats(),actual={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
    if(actual.calls!==s.calls||actual.triangles!==s.submittedTriangles)throw Error('Submitted count mismatch '+profile);
    const newPrograms=renderer.info.programs.filter(p=>!programKeys.includes(p.cacheKey)).map(p=>p.cacheKey);
    if(newPrograms.length||renderer.info.programs.length!==programs)throw Error('New program after warm '+profile);
    if(!s.budget.ok)throw Error('Parked budget exceeded '+profile);
    if(profile==='T0'&&s.visible.near.length)throw Error('T0 near bikes');
    if(profile==='T1'&&distance>80&&s.calls)throw Error('T1 beyond 80m');
    const ids=[...s.visible.near,...s.visible.mid,...s.visible.far];if(new Set(ids).size!==ids.length)throw Error('LOD identity duplication');
    frames.push({distance,actual,frameStats:{calls:s.calls,submittedTriangles:s.submittedTriangles},active:s.activeTriangles,near:s.visible.near.length,mid:s.visible.mid.length,far:s.visible.far.length,newPrograms,resources:s.resources,budget:s.budget});
    if(profile==='T3'&&distance===9)result.capture=renderer.domElement.toDataURL('image/png');
   }
   result.profiles.push({profile,programs,programKeys,frames,geometry:adapter.frameStats().geometry,missingSourceVariants:adapter.frameStats().missingSourceVariants});
  }finally{adapter.dispose();}
  if(listWarm().length!==baselineWarm)throw Error('Warm ownership leak');
  const owned=adapter.frameStats().resources;result.profiles.at(-1).ownedAfterDispose=owned;
  for(const key of ['geometries','buffers','variantGeometries','textures','renderTargets','canvases','warmRegistrations','gpuBytes','cpuBytes','variantBytes'])if(owned[key]!==0)throw Error('Owned resource leak '+profile+' '+key);
  renderer.render(scene,camera);result.profiles.at(-1).afterDispose={...renderer.info.memory};if(renderer.info.memory.geometries!==baselineMemory.geometries||renderer.info.memory.textures!==baselineMemory.textures)throw Error('Owned GPU resource leak '+profile+' '+JSON.stringify(renderer.info.memory));
 }
 result.ok=true;
}catch(error){result.errors.push(String(error.stack??error));}
finally{renderer?.dispose();renderer?.forceContextLoss();result.done=true;}
