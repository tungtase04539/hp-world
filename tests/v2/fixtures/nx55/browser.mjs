// QA only: observe the real phone context, controller, page library and renderer.
import {registerPhoneApp,openPhone,closePhone} from '../../../../js/phone/registry.js';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS,gameHourFloat} from '../../../../js/shared/v2/clock.js';

export async function install(){
  const hp=window.__hp;
  let game;
  const remove=registerPhoneApp({id:'nx55-probe',title:{vi:'Probe',en:'Probe'},solo:true,mount(_root,ctx){game=ctx.game;}});
  try{if(!openPhone('nx55-probe'))throw Error('real phone context unavailable');}finally{closePhone();remove();}
  await game.v2.whenV2Ready(game);
  const library=game.i1Materials?.library,events=[],leases=new Map(),prepared=new WeakSet();
  let serial=0,lastScene,lastCamera,sibling,siblingId;
  const seenScenes=new WeakSet(),firstDraws=[];
  if(library){
    const acquire=library.acquire,release=library.release,prepare=library.prepare,dispose=library.dispose;
    library.acquire=async ids=>{const lease=await acquire(ids);leases.set(lease,++serial);events.push({kind:'acquire',id:serial,rows:[...ids]});return lease;};
    library.release=lease=>{events.push({kind:'release',id:leases.get(lease)});return release(lease);};
    library.prepare=mesh=>{prepared.add(mesh);events.push({kind:'prepare',name:mesh.name});return prepare(mesh);};
    library.dispose=()=>{events.push({kind:'LIBRARY_DISPOSE'});return dispose();};
    siblingId=library.landmarkLease?.slots.find(s=>!s.flat)?.uid;
    if(!siblingId)siblingId=library.catalog.materials.find(r=>library.place(r.uid).layer!==null)?.uid;
    if(!siblingId){const fallback=new Set(library.info().pools.filter(p=>p.fallback&&p.capacity>0).map(p=>p.key));siblingId=library.catalog.materials.find(r=>fallback.has(library.place(r.uid).poolKey))?.uid;}
    if(!siblingId){
      const response=await fetch('/content/gfx/textures.json'),manifest=await response.json(),published=new Set(manifest.rows.map(r=>r.uid));
      const allocated=new Set(library.info().pools.filter(p=>p.capacity>0).map(p=>p.key));
      siblingId=library.catalog.materials.find(r=>!published.has(r.uid)&&allocated.has(library.place(r.uid).poolKey))?.uid;
    }
    if(!siblingId)throw Error('no live NON-flat sibling row');
    sibling=await library.acquire([siblingId]);
  }
  const originalRender=hp.renderer.render;
  hp.renderer.render=function(scene,camera){
    if(hp.home.active&&scene!==hp.scene){lastScene=scene;lastCamera=camera;
      if(!seenScenes.has(scene)){seenScenes.add(scene);const meshes=[];scene.traverse(m=>{if(m.material?.userData?.nx54?.route==='converted')meshes.push({name:m.name,preparedByPublishedLibrary:prepared.has(m)});});firstDraws.push({converted:meshes.length,meshes});}
    }
    return originalRender.call(this,scene,camera);
  };
  const gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=String(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));
  if(!/Apple|Metal/i.test(gpu)||/SwiftShader|llvmpipe|Software|D3D11/i.test(gpu))throw Error('real Apple Metal required: '+gpu);
  const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(s);};
  const read=()=>{const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,pixels=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);return {width:w,height:h,rgba:b64(pixels),png:hp.renderer.domElement.toDataURL('image/png').split(',')[1]};};
  function snapshot(){
    const meshes=[];
    lastScene?.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const m=mesh.material,source=library&&m.userData?.nx54?library.material(library.place('flat:metal').poolKey):null;
      const program=m.userData?.nx54?.route==='converted'?hp.renderer.properties.get(m).currentProgram:null;
      meshes.push({name:mesh.name,count:mesh.count??1,vertices:mesh.geometry?.attributes.position?.count,indices:mesh.geometry?.index?.count,
        matrix:mesh.instanceMatrix?Array.from(mesh.instanceMatrix.array.slice(0,mesh.count*16)):mesh.matrix.toArray(),
        converted:m.userData?.nx54?.route==='converted',preparedByPublishedLibrary:prepared.has(mesh),
        borrowedWet:source?source.userData.gfx.uniforms.gfxWet===m.userData.gfx.uniforms.gfxWet:null,
        sourceDistinct:source?source!==m:null,key:m.customProgramCacheKey(),program:hp.renderer.properties.get(m).currentProgram?.id??null,
        ...(program?{compiledFragment:gl.getShaderSource(program.fragmentShader),aux:Array.from(mesh.geometry.getAttribute('gfxAux').array)}:{}),
        instanceColor:!!mesh.instanceColor,transparent:m.transparent,opacity:m.opacity});
    });
    const errors=[];for(let i=0;i<8;i++){const error=gl.getError();if(error===gl.NO_ERROR)break;errors.push(error);}
    return {tier:hp.tier,gpu,profile:hp.gfx?.profile?.id??hp.gfx?.profile??null,availability:game.i1Materials?.availability??null,
      hour:gameHourFloat(Date.now()),seed:19937,camera:lastCamera?{position:lastCamera.position.toArray(),world:lastCamera.matrixWorld.toArray(),projection:lastCamera.projectionMatrix.toArray()}:null,firstDraws:[...firstDraws],
      materials:hp.home.materialStats?.()??null,active:hp.home.active,cell:hp.home.snapshot?.cell,meshes,
      memory:{...hp.renderer.info.memory},programs:(hp.renderer.info.programs??[]).map(p=>({id:p.id,usedTimes:p.usedTimes,cacheKey:p.cacheKey})),
      library:library?{stats:library.stats(),keys:library.programKeys(),place:library.place(siblingId),events:[...events],liveLeases:events.filter(e=>e.kind==='acquire').length-events.filter(e=>e.kind==='release').length}:null,
      xb4:hp.gfx?.xb4?.info()??null,glErrors:errors};
  }
  async function outside({hour,weather}){
    await hp.home.leave();
    // Owner review hours are separate from the 12/23/12 comparison matrix.
    // Suppress the onboarding presentation over the canvas for these stills.
    // This does not change origin state, gameplay, materials or graphics flags.
    if(hour===10||hour===21){
      const portrait=[...document.querySelectorAll('button')].find(b=>b.textContent==='Vẫn chơi màn hình dọc');portrait?.click();
      const overlay=document.querySelector('.v2-origin-layer');if(overlay)overlay.style.display='none';
    }
    window.__nx55Now=V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000*hour/24;
    hp.setTime(hour/24);hp.weather.force(weather,true);
    await window.__nx55Step(6);
    const camera=hp.post?.scenePass?.camera??hp.camera;
    return {image:read(),state:{tier:hp.tier,gpu,camera:{position:camera.position.toArray(),world:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray()}}};
  }
  async function phase({hour,weather,outdoor=false}){
    const world=await outside({hour,weather});
    const before=snapshot();await hp.home.enter();
    if(!hp.home.active)throw Error('real home entry failed');
    hp.home.render(hp.renderer);
    return {before,...capture(),...(outdoor?{outdoor:world}:{})};
  }
  function capture(){
    hp.home.render(hp.renderer);
    const image=read(),state=snapshot(),saved=[],black=new hp.THREE.MeshBasicMaterial({color:0,side:hp.THREE.DoubleSide,toneMapped:false}),white=new hp.THREE.MeshBasicMaterial({color:0xffffff,side:hp.THREE.DoubleSide,toneMapped:false});
    const background=lastScene.background;
    try{
      lastScene.background=new hp.THREE.Color(0);
      lastScene.traverse(mesh=>{if(!mesh.isMesh)return;const m=mesh.material,target=mesh.name.includes(':metal')&&!m.transparent&&!m.map;
        saved.push({mesh,material:m,instanceColor:mesh.instanceColor});mesh.material=target?white:black;mesh.instanceColor=null;});
      originalRender.call(hp.renderer,lastScene,lastCamera);
      return {state,image,mask:read()};
    }finally{lastScene.background=background;for(const s of saved){s.mesh.material=s.material;s.mesh.instanceColor=s.instanceColor;}black.dispose();white.dispose();hp.home.render(hp.renderer);}
  }
  async function actions(){
    const records=[];
    const click=async name=>{const b=[...document.querySelectorAll('.homeRoom button')].find(b=>b.getAttribute('aria-label')===name||b.textContent===name);if(!b||b.disabled)throw Error('unreachable real control '+name);await b.onclick();await Promise.resolve();records.push({action:name,cell:hp.home.snapshot?.cell,person:hp.home.snapshot?.people?.[0],stats:hp.home.materialStats?.()});};
    const before=hp.home.snapshot.people[0];await click('Đi phải');if(hp.home.snapshot.people[0].x!==before.x+1)throw Error('legal move did not advance');
    // Walk using the game's own movement buttons; follow its published stair point.
    await click('Đi trái');
    for(let i=0;i<4&&document.querySelector('.g7-room-light button')?.disabled;i++)await click('Đi xuống');
    const light=[...document.querySelectorAll('.g7-room-light button')][0];if(!light||light.disabled)throw Error('entry switch is not reachable');
    await light.onclick();records.push({action:'reachable_light_switch',pressed:document.querySelector('.g7-room-light button').getAttribute('aria-pressed')});
    while(hp.home.snapshot.people[0].z>0)await click('Đi lên');
    for(let i=0;i<10;i++)await click('Đi phải');
    await click('Lên tầng');if(hp.home.snapshot.cell!=='nhapho_t2')throw Error('townhouse level did not change');
    records.push({action:'level_capture',...capture()});
    for(let i=0;i<3;i++)await click('Đi xuống');
    const cutaway=capture();if(!cutaway.state.meshes.some(m=>m.name.includes(':cutaway:')&&m.opacity===.25))throw Error('real cutaway did not fade');records.push({action:'cutaway_capture',...cutaway});
    await hp.home.leave();const pending=hp.home.enter();await hp.home.leave();await pending;
    if(hp.home.active)throw Error('pending leave remounted');records.push({action:'pending_entry_leave',state:snapshot()});
    const cycles=[];
    // Prime exactly the tested entry/exit before assessing growth.
    await hp.home.enter();hp.home.render(hp.renderer);await hp.home.leave();
    for(let i=0;i<3;i++){const before=snapshot();await hp.home.enter();hp.home.render(hp.renderer);const inside=snapshot();await hp.home.leave();cycles.push({before,inside,after:snapshot()});}
    return {records,cycles};
  }
  window.__nx55={game,library,phase,outside,capture,actions,snapshot,async close(){await hp.home.leave();if(sibling)library.release(sibling);hp.renderer.render=originalRender;return snapshot();}};
  return snapshot();
}
