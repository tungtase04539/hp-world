import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { waterLevelAt } from '/js/terrain.js';

/** Read actual composer inputs/outputs, preserving targets and viewports. */
export async function fogRays(h){
  const pass=h.post?.composer?.passes.find(p=>p.uniforms?.gfx4d_sceneDepth);
  if(!pass)return {available:false,reason:'T1 uses the vertex patch; T0 has no height pass'};
  return new Promise((resolve,reject)=>{
    const original=pass.render,timer=setTimeout(()=>{pass.render=original;reject(Error('No completed fog draw in 10 seconds'));},10000);
    pass.render=function(renderer,write,read){
      const result=original.call(this,renderer,write,read);pass.render=original;clearTimeout(timer);
      const previous=renderer.getRenderTarget(),viewport=renderer.getViewport(new T.Vector4()),scissor=renderer.getScissor(new T.Vector4()),scissorTest=renderer.getScissorTest();
      const rt=new T.WebGLRenderTarget(1,1,{format:T.RGBAFormat,type:T.FloatType,depthBuffer:false}),u=pass.uniforms,uv={value:new T.Vector2()},uniforms={...u,gfx2fixb_sampleUv:uv};
      const vertexShader='uniform vec2 gfx2fixb_sampleUv;\n'+pass.material.vertexShader.replace('gfx4d_uv=uv;','gfx4d_uv=gfx2fixb_sampleUv;');
      const datum=pass.material.fragmentShader.includes('float gfx4d_waterLevelAt(')?'gfx4d_waterLevelAt(gfx4d_world.xz)':'gfx4d_waterLevel';
      const expressions=[
        'vec4(gfx4d_world,gfx4d_depth)',
        `vec4(gfx4d_integral(gfx4d_eye.y-${datum},gfx4d_world.y-${datum},length(gfx4d_world-gfx4d_eye),gfx4d_fogCore),gfx4d_integral(gfx4d_eye.y,gfx4d_world.y,length(gfx4d_world-gfx4d_eye),gfx4d_cityCore),0.5*(gfx4d_fogNoiseAt((gfx4d_world.xz-gfx4d_fogDrift.xy)/25.0+gfx4d_fogDrift.z)+gfx4d_fogNoiseAt((gfx4d_world.xz-gfx4d_fogDrift.xy)/70.0-gfx4d_fogDrift.z)),gfx4d_factor)`,
        'vec4(gfx4d_shoreAt(gfx4d_world.xz),gfx4d_world.y,length(gfx4d_world-gfx4d_eye))',
        'vec4(gfx4d_color,1.0)',
        `vec4(${datum},0.0,0.0,1.0)`,
      ];
      const materials=expressions.map(expression=>new T.ShaderMaterial({vertexShader,fragmentShader:pass.material.fragmentShader.replace(/gl_FragColor=gfx4d_debugFog>0\.5\?[^;]+;/,'gl_FragColor='+expression+';'),uniforms,defines:pass.material.defines,depthTest:false,depthWrite:false,toneMapped:false})),quad=new FullScreenQuad(materials[0]),rows=[];
      const sample=(buffer,x,y)=>{
        const type=buffer.texture.type,pixels=type===T.HalfFloatType?new Uint16Array(4):type===T.FloatType?new Float32Array(4):new Uint8Array(4);
        renderer.readRenderTargetPixels(buffer,x,y,1,1,pixels);
        return Array.from(pixels,v=>type===T.HalfFloatType?T.DataUtils.fromHalfFloat(v):type===T.FloatType?v:v/255);
      };
      try{
        renderer.setScissorTest(false);
        for(const [name,v]of [['near',.18],['mid',.38],['far',.49]]){
          const x=Math.floor(read.width*.5),y=Math.floor(read.height*v);uv.value.set((x+.5)/read.width,(y+.5)/read.height);
          const before=sample(read,x,y),after=sample(write,x,y),values=[];
          for(const material of materials){quad.material=material;renderer.setRenderTarget(rt);quad.render(renderer);const pixels=new Float32Array(4);renderer.readRenderTargetPixels(rt,0,0,1,1,pixels);values.push(Array.from(pixels));}
          rows.push({name,uv:uv.value.toArray(),world:values[0].slice(0,3),depth:values[0][3],riverIntegral:values[1][0],cityTau:values[1][1],noise:values[1][2],factor:values[1][3],shoreDistance:values[2][0],lake:values[2][1],distance:values[2][3],waterLevelWorld:waterLevelAt(values[0][0],values[0][2]),shaderWaterLevel:values[4][0],resolvedFogColor:values[3].slice(0,3),before,after});
        }
        resolve({available:true,rows,eye:u.gfx4d_eye.value.toArray(),sceneFog:{density:h.scene.fog?.density,color:h.scene.fog?.color.toArray()},exposure:renderer.toneMappingExposure,waterLevel:u.gfx4d_waterLevel.value,core:u.gfx4d_fogCore.value,coreTop:u.gfx4d_coreTop.value,fadeTop:u.gfx4d_fadeTop.value,amount:u.gfx4d_fogAmount.value,inlandZero:u.gfx4d_inlandZero.value,cityCore:u.gfx4d_cityCore.value,fogColor:u.gfx4d_fogColor.value.toArray(),depthScale:u.gfx4d_depthScale.value.toArray(),depthDimensions:[u.gfx4d_sceneDepth.value.image.width,u.gfx4d_sceneDepth.value.image.height],colorDimensions:[read.width,read.height],colorScale:u.gfx4d_colorScale.value.toArray(),camera:h.post.scenePass.camera.type});
      }catch(error){reject(error);}finally{for(const m of materials)m.dispose();quad.dispose();rt.dispose();renderer.setRenderTarget(previous);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);}
      return result;
    };
  });
}

export function skySampling(h){
 const mesh=h.scene.getObjectByName('gfx2_sky_dome');if(!mesh)return {available:false};
 const renderer=h.renderer,camera=h.post.scenePass.camera,original=mesh.material,uniforms=original.uniforms,array=uniforms.gfx4a_cloudArray.value,scene=new T.Scene(),debug=uniforms.gfx4a_cloudDebug.value;
 const size=renderer.getDrawingBufferSize(new T.Vector2()),rt=new T.WebGLRenderTarget(size.x,size.y,{format:T.RGBAFormat,type:T.FloatType,depthBuffer:false}),previous=renderer.getRenderTarget(),viewport=renderer.getViewport(new T.Vector4()),scissor=renderer.getScissor(new T.Vector4()),scissorTest=renderer.getScissorTest();
 const fragmentShader=original.fragmentShader.replace('gl_FragColor=vec4(vec3(gfx4a_density),1.0);return;','gl_FragColor=vec4(gfx4a_lod,gfx4a_density,gfx4a_world);return;'),material=new T.ShaderMaterial({vertexShader:original.vertexShader,fragmentShader,uniforms,defines:original.defines,side:T.BackSide,depthTest:false,depthWrite:false}),object=new T.Mesh(mesh.geometry,material);object.position.copy(camera.position);object.frustumCulled=false;scene.add(object);
 const rows=[],projection=uniforms.gfx4a_cloudProjection.value,res=array.image.width,viewLod=y=>Math.max(0,Math.min(Math.log2(res),Math.log2(1/Math.max(y,.05))*1.25));
 const ray=(x,y)=>new T.Vector3(x*2-1,y*2-1,.5).unproject(camera).sub(camera.position).normalize();
 const uvFor=v=>[v.x/Math.max(v.y,.03)*Math.max(0,projection.x-camera.position.y)/projection.y,v.z/Math.max(v.y,.03)*Math.max(0,projection.x-camera.position.y)/projection.y];
 try{
  uniforms.gfx4a_cloudDebug.value=1;renderer.setScissorTest(false);renderer.setRenderTarget(rt);renderer.render(scene,camera);
  for(const [x,y]of [[.25,.9],[.5,.75],[.75,.6]]){
   const px=Math.floor(x*size.x),py=Math.floor(y*size.y),sx=(px+.5)/size.x,sy=(py+.5)/size.y,direction=ray(sx,sy),uv=uvFor(direction),dx=uvFor(ray(sx+1/size.x,sy)),dy=uvFor(ray(sx,sy+1/size.y)),footprint=res*Math.max(Math.hypot(dx[0]-uv[0],dx[1]-uv[1]),Math.hypot(dy[0]-uv[0],dy[1]-uv[1])),pixels=new Float32Array(4);
   renderer.readRenderTargetPixels(rt,px,py,1,1,pixels);rows.push({pixel:[px,py],direction:direction.toArray(),oldAngularLod:viewLod(direction.y),footprintTexels:footprint,pixelLod:Math.log2(Math.max(1,footprint)),shaderLod:pixels[0],density:pixels[1],worldXZ:[pixels[2],pixels[3]]});
  }
  return {available:true,source:h.gfx.sky.info().clouds,requestedMaskUIDs:[],decodedMaskUID:null,format:array.format,type:array.type,colorSpace:array.colorSpace,arrayLayers:array.image.depth,indices:uniforms.gfx4a_cloudIndices.value.toArray(),uvScaleM:projection.toArray(),resolution:res,fallbackSignalGrid:Math.min(256,res),mipLevels:Math.floor(Math.log2(res))+1,minFilter:array.minFilter,magFilter:array.magFilter,sunNight:uniforms.uNight.value,sunUp:uniforms.uSunUp.value,cloudSunRGB:uniforms.uCloudSun.value.toArray(),skyUpRGB:uniforms.uSkyUp.value.toArray(),drawDimensions:size.toArray(),rows};
 }finally{uniforms.gfx4a_cloudDebug.value=debug;material.dispose();rt.dispose();renderer.setRenderTarget(previous);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);}
}

const sha=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
/** Buffer contents and actual linked GLSL; UUIDs never define an identity. */
export async function resources(h){
  const geometries=new Set(),textures=new Set(),rows=[],gl=h.renderer.getContext();
  const findTexture=value=>{if(value?.isTexture)textures.add(value);else if(Array.isArray(value))value.forEach(findTexture);};
  h.scene.traverse(o=>{
    if(o.geometry)geometries.add(o.geometry);
    for(const m of [o.material].flat())if(m){for(const value of Object.values(m))findTexture(value);for(const value of Object.values(m.uniforms??{}))findTexture(value?.value);}
  });
  findTexture(h.scene.environment);findTexture(h.scene.background);
  for(const g of geometries){const attributes=[];for(const [name,a]of Object.entries({...g.attributes,index:g.index})){if(!a)continue;const array=a.array??a.data?.array;if(array)attributes.push({name,itemSize:a.itemSize,normalized:a.normalized,bytes:array.byteLength,sha256:await sha(new Uint8Array(array.buffer,array.byteOffset,array.byteLength))});}rows.push({kind:'geometry',attributes:attributes.sort((a,b)=>a.name.localeCompare(b.name))});}
  for(const t of textures){const image=t.image,row={kind:'texture',format:t.format,type:t.type,colorSpace:t.colorSpace,minFilter:t.minFilter,magFilter:t.magFilter,wrapS:t.wrapS,wrapT:t.wrapT,width:image?.width,height:image?.height,layers:image?.depth??1,mips:[]};
    for(const mip of t.mipmaps??[]){const data=mip.data;if(data&&ArrayBuffer.isView(data))row.mips.push({width:mip.width,height:mip.height,sha256:await sha(new Uint8Array(data.buffer,data.byteOffset,data.byteLength))});}
    if(image?.data&&ArrayBuffer.isView(image.data))row.sha256=await sha(new Uint8Array(image.data.buffer,image.data.byteOffset,image.data.byteLength));
    else if(image?.getContext){try{row.sha256=await sha(image.getContext('2d').getImageData(0,0,image.width,image.height).data);}catch(error){row.unreadable=error.message;}}
    else if(image?.src)row.sourcePath=new URL(image.src,location.href).pathname;
    rows.push(row);
  }
  const shaderSources=(h.renderer.info.programs??[]).map(p=>({vertex:gl.getShaderSource(p.vertexShader),fragment:gl.getShaderSource(p.fragmentShader)}));
  const shaders=[];for(const p of shaderSources)shaders.push(await sha(new TextEncoder().encode(JSON.stringify(p))));
  const ordered=rows.map(r=>JSON.stringify(r)).sort();
  return {geometries:geometries.size,textures:textures.size,programs:shaders.length,shaderDigest:await sha(new TextEncoder().encode(shaders.sort().join('\n'))),resourceDigest:await sha(new TextEncoder().encode(ordered.join('\n'))),rows,shaderHashes:shaders,coverage:'Scene geometry CPU buffers, texture CPU data/mips/canvases and allocation/layout; linked GLSL. Render-target texel contents are covered by the image comparisons.'};
}

export async function timing(h,n=90){
  const frames=[],cpu=[],composer=h.post?.composer,original=composer?.render;
  if(composer)composer.render=function(...args){const start=performance.now();try{return original.apply(this,args);}finally{cpu.push(performance.now()-start);}};
  try{
    await new Promise((resolve,reject)=>{let off;const timer=setTimeout(()=>{off?.();reject(Error('Native timing deadline'));},15000);off=h.hooks.on('rendered',()=>{frames.push(performance.now());if(frames.length>=n+1){off();clearTimeout(timer);resolve();}});});
    const percentile=(values,q)=>{const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.floor((sorted.length-1)*q)]??null;},deltas=frames.slice(1).map((v,i)=>v-frames[i]);
    return {clock:'native performance.now; no image-clock override',samples:deltas.length,frameP50:percentile(deltas,.5),frameP95:percentile(deltas,.95),cpuSubmissionP50:percentile(cpu,.5),cpuSubmissionP95:percentile(cpu,.95),gpuP95:h.gfx?.stats?.window?.(5000)?.gpuP95??null,gpuTimerExtension:!!h.renderer.getContext().getExtension('EXT_disjoint_timer_query_webgl2'),profile:h.gfx?.profile,tier:h.tier,renderer:h.gpu,advisory:true};
  }finally{if(composer)composer.render=original;}
}
