// Runs in the browser against the real tree builder and material-patch bridge.
export async function drawProbe({profile='T3', packed=true}={}) {
  const THREE=await import('three');
  const {plant,buildTrees}=await import('../../../js/trees.js');
  const {createShadowCache}=await import('../../../js/gfx/shadow/cache.js');
  const {installMaterialPatches}=await import('../../../js/gfx/xb4_install.js');
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1.5,.1,2000);
  camera.position.set(6080,10,6040);camera.lookAt(6080,8,6000);camera.updateMatrixWorld(true);
  const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(192,128);
  renderer.setClearColor(0x000000,1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  document.body.append(renderer.domElement);
  const gl=renderer.getContext(),extension=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=extension?gl.getParameter(extension.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(6090,100,6030);sun.target.position.set(6080,0,6000);sun.castShadow=true;sun.shadow.mapSize.set(128,128);
  scene.add(sun,sun.target,new THREE.HemisphereLight(0xffffff,0x555555,1));
  for(const [i,species] of ['xacu','bang','phuong'].entries())plant(species,6068+i*12,6000,{exact:1,pit:0,median:1});
  const trees=buildTrees(scene,{R:10000,ROADS_DT:[],groundHeight:()=>2,facade:false});trees.setDate(6,10);
  await trees.gfx2.ready;
  // Establish the actual visible roster before the packed cache snapshots it.
  renderer.render(scene,camera);
  const shadow=packed?createShadowCache({renderer,scene,sun,camera,profile}):null;
  const bridge=packed?installMaterialPatches(THREE,[shadow.patch]):null;
  bridge?.sweep(scene);
  if(packed){renderer.shadowMap.enabled=shadow.info().layout.samplers>0;renderer.shadowMap.autoUpdate=false;}
  const draws=[],programs=new Map(),original=renderer.renderBufferDirect;
  renderer.renderBufferDirect=function(cam,sc,geo,mat,obj,group){
    const value=original.apply(this,arguments);
    if(!obj.name.startsWith('trees_')&&!obj.name.startsWith('gfx4b_depth_trees_'))return value;
    const program=gl.getParameter(gl.CURRENT_PROGRAM),errors=[];let error;
    while((error=gl.getError())!==gl.NO_ERROR)errors.push(error);
    const samplers=[];
    for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
      const u=gl.getActiveUniform(program,i);
      if(![gl.SAMPLER_2D,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_CUBE,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_3D].includes(u.type))continue;
      const value=gl.getUniform(program,gl.getUniformLocation(program,u.name));
      const units=typeof value==='number'?[value]:Array.from(value),active=gl.getParameter(gl.ACTIVE_TEXTURE);
      const bindings=units.map(unit=>{
        gl.activeTexture(gl.TEXTURE0+unit);
        const target=u.type===gl.SAMPLER_CUBE?gl.TEXTURE_CUBE_MAP:u.type===gl.SAMPLER_2D_ARRAY?gl.TEXTURE_2D_ARRAY:u.type===gl.SAMPLER_3D?gl.TEXTURE_3D:gl.TEXTURE_2D;
        const binding=target===gl.TEXTURE_CUBE_MAP?gl.TEXTURE_BINDING_CUBE_MAP:target===gl.TEXTURE_2D_ARRAY?gl.TEXTURE_BINDING_2D_ARRAY:target===gl.TEXTURE_3D?gl.TEXTURE_BINDING_3D:gl.TEXTURE_BINDING_2D;
        return {unit,target,bound:!!gl.getParameter(binding),compareMode:gl.getTexParameter(target,gl.TEXTURE_COMPARE_MODE)};
      });
      gl.activeTexture(active);samplers.push({name:u.name,type:u.type,size:u.size,units,bindings});
    }
    if(!programs.has(program))programs.set(program,{link:gl.getProgramParameter(program,gl.LINK_STATUS),key:renderer.properties.get(mat).currentProgram?.cacheKey,attributes:Array.from({length:gl.getProgramParameter(program,gl.ACTIVE_ATTRIBUTES)},(_,i)=>{const a=gl.getActiveAttrib(program,i);return {name:a.name,type:a.type,size:a.size,location:gl.getAttribLocation(program,a.name)};}),sources:gl.getAttachedShaders(program).map(s=>gl.getShaderSource(s))});
    draws.push({name:obj.name,depth:mat.isMeshDepthMaterial,count:obj.count,key:mat.customProgramCacheKey(),errors,samplers});return value;
  };
  function render(){shadow?.update({camera,teleported:true});renderer.render(scene,camera);const pixels=new Uint8Array(192*128*4);gl.readPixels(0,0,192,128,gl.RGBA,gl.UNSIGNED_BYTE,pixels);return pixels;}
  try {
    // Clear pre-install errors without misattributing them to the measured draws.
    while(gl.getError()!==gl.NO_ERROR){}
    const colour=render(),colourDraws=draws.splice(0),colourPixels=colour.reduce((n,v,i)=>n+(i%4===0&&(v||colour[i+1]||colour[i+2])?1:0),0);
    // Report the failing real draw before trying further diagnostics on it.
    if(colourDraws.some(d=>d.errors.length))return {profile,packed,gpu,colourPixels,colourDraws,records:trees.recs.map(r=>({x:r.x,z:r.z,sp:r.sp})),programs:[...programs.values()]};
    const materials=new Set(),hooks=[];scene.traverse(o=>{if(o.name.startsWith('trees_'))materials.add(o.material);});
    for(const material of materials){
      const before=material.onBeforeCompile,key=material.customProgramCacheKey();
      const saved={material,before,key};hooks.push(saved);
      material.onBeforeCompile=function(shader,r){before.call(this,shader,r);shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','if(vVegLeaf<0.5)discard;outgoingLight=vec3(1.0,0.0,0.0);\n#include <opaque_fragment>');};
      material.customProgramCacheKey=()=>key+'|gfx2fixa-canopy-id';material.needsUpdate=true;
      saved.idHook=material.onBeforeCompile;saved.idKey=material.customProgramCacheKey();
    }
    const countCanopy=pixels=>pixels.reduce((n,v,i)=>n+(i%4===0&&v>20&&pixels[i+1]<5&&pixels[i+2]<5?1:0),0);
    const id=render(),canopyPixels=countCanopy(id),idDraws=draws.splice(0);
    const transitions=[];
    const near=profile==='T1'?110:180;
    for(const distance of [near-20,near-8,near-2,near+12]){
      camera.position.set(6080,10,6000+distance);camera.lookAt(6080,8,6000);camera.updateMatrixWorld(true);
      const pixels=render();transitions.push({distance,canopyPixels:countCanopy(pixels),near:trees.stats().near,far:trees.stats().far,errors:draws.splice(0).flatMap(d=>d.errors)});
    }
    camera.position.set(6080,10,6040);camera.lookAt(6080,8,6000);camera.updateMatrixWorld(true);
    for(const {material,before,key}of hooks){material.onBeforeCompile=before;material.customProgramCacheKey=()=>key;material.needsUpdate=true;}
    const restored=new Promise(resolve=>renderer.domElement.addEventListener('webglcontextrestored',resolve,{once:true}));
    const lose=gl.getExtension('WEBGL_lose_context');lose.loseContext();
    await new Promise(resolve=>setTimeout(resolve,100));lose.restoreContext();await restored;
    shadow?.invalidate();
    const restoredColour=render(),restoreColourDraws=draws.splice(0);
    const restoredColourPixels=restoredColour.reduce((n,v,i)=>n+(i%4===0&&(v||restoredColour[i+1]||restoredColour[i+2])?1:0),0);
    for(const {material,idHook,idKey}of hooks){material.onBeforeCompile=idHook;material.customProgramCacheKey=()=>idKey;material.needsUpdate=true;}
    const restoredCanopyPixels=countCanopy(render());
    return {profile,packed,gpu,colourPixels,canopyPixels,restoredCanopyPixels,restoredColourPixels,colourDraws,idDraws,transitions,restoreColourDraws,restoreDraws:draws,programs:[...programs.values()],caps:{fragment:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),vertex:gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS),combined:gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)},records:trees.recs.map(r=>({x:r.x,z:r.z,sp:r.sp})),season:trees.gfx2.state.stats()};
  } finally {renderer.renderBufferDirect=original;bridge?.dispose();shadow?.dispose();trees.gfx2.state.dispose();renderer.dispose();}
}
