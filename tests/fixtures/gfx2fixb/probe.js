import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { FOG_GLSL, createFog2Pass } from '/js/gfx/weather/fog2.js';
import { createClouds } from '/js/gfx/sky/clouds.js';
import { createSky2 } from '/js/gfx/sky/sky2.js';
import { inventory } from './inventory.js';

const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
renderer.setSize(1280,720);renderer.outputColorSpace=T.LinearSRGBColorSpace;
document.body.append(renderer.domElement);
const gl=renderer.getContext();
const identity=()=>({renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),version:gl.getParameter(gl.VERSION),floatColor:!!gl.getExtension('EXT_color_buffer_float'),gpuTimer:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')});
const target=(w,h)=>new T.WebGLRenderTarget(w,h,{type:T.FloatType,format:T.RGBAFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false});
const read=(rt)=>{const pixels=new Float32Array(rt.width*rt.height*4);renderer.readRenderTargetPixels(rt,0,0,rt.width,rt.height,pixels);return pixels;};
const common={gfx4d_coreTop:{value:4},gfx4d_fadeTop:{value:11}};

function integralProbe(){
  const rows=[],rt=target(1,1),uniforms={...common,ray:{value:new T.Vector4()}};
  const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,vertexShader:'void main(){gl_Position=vec4(position.xy,0.0,1.0);}',fragmentShader:FOG_GLSL+'\nuniform vec4 ray;void main(){gl_FragColor=vec4(gfx4d_integral(ray.x,ray.y,ray.z,ray.w),0.0,0.0,1.0);}'}),quad=new FullScreenQuad(mat);
  for(const [h0,h1,distance,core] of [[2,2.000001,30,.06],[5,5.00001,120,.06],[9,9.00001,120,.06],[11.2,11.200001,1000,.06],[-2,14,80,.035],[65,0,500,.06],[1.6,1.6,30,.035]]){
    uniforms.ray.value.set(h0,h1,distance,core);renderer.setRenderTarget(rt);quad.render(renderer);rows.push({h0:Math.fround(h0),h1:Math.fround(h1),distance,core:Math.fround(core),tau:read(rt)[0]});
  }
  rt.dispose();mat.dispose();quad.dispose();renderer.setRenderTarget(null);return rows;
}

function fogProbe(){
  const rows=[],rt=target(1,1),source=new T.DataTexture(new Float32Array([.08,.18,.31,.75]),1,1,T.RGBAFormat,T.FloatType),depthWidth=139,depthHeight=83,depthData=new Float32Array(depthWidth*depthHeight*4),depth=new T.DataTexture(depthData,depthWidth,depthHeight,T.RGBAFormat,T.FloatType);
  source.needsUpdate=depth.needsUpdate=true;
  const pass=createFog2Pass({profile:'T3'});
  const u=pass.uniforms;u.gfx4d_fogAmount.value=0;u.gfx4d_cityCore.value=.032;u.gfx4d_fogNoise.value=0;u.gfx4d_fogColor.value.set(.4,.5,.6);
  for(const kind of ['perspective','orthographic'])for(const scale of [1,.67,.5])for(const [height,length,dy] of [[2,20,0],[5,80,.00001],[15,200,-12],[65,500,-65],[-2,30,0]]){
    const camera=kind==='perspective'?new T.PerspectiveCamera(62,1,.1,16000):new T.OrthographicCamera(-10,10,10,-10,.1,16000);
    camera.position.set(120,height,-30);camera.lookAt(120,height,-130);camera.updateMatrixWorld(true);
    const end=new T.Vector3(120,height+dy,-30-length),projected=end.clone().project(camera),ray=projected.clone().setZ(projected.z).unproject(camera);
    // The probe is a centre-pixel ray; the angled endpoint sets its own camera.
    camera.lookAt(end);camera.updateMatrixWorld(true);const ndc=end.clone().project(camera);
    const decodedDepth=Math.fround((ndc.z+1)/2),validWidth=Math.floor(depthWidth*scale),validHeight=Math.floor(depthHeight*scale);
    depthData.fill(0);for(let y=0;y<validHeight;y++)for(let x=0;x<validWidth;x++)depthData[(y*depthWidth+x)*4]=decodedDepth;depth.needsUpdate=true;
    pass.setSceneInputs({depthTexture:depth,camera});u.gfx4d_depthScale.value.set(scale,scale);
    pass.render(renderer,rt,{texture:source});
    rows.push({kind,scale,depthDimensions:[depthWidth,depthHeight],depthViewport:[validWidth,validHeight],eye:camera.position.toArray(),end:end.toArray(),depth:decodedDepth,source:[.08,.18,.31,.75],fogColor:[.4,.5,.6],core:.032,output:Array.from(read(rt))});
  }
  pass.dispose();source.dispose();depth.dispose();rt.dispose();renderer.setRenderTarget(null);return rows;
}

function orthographicProbe(){
  const camera=new T.OrthographicCamera(-90,90,30,-30,.1,16000);camera.position.set(0,5,0);camera.lookAt(0,5,-1);camera.updateMatrixWorld(true);
  const z=(new T.Vector3(0,5,-40).project(camera).z+1)/2;
  const source=new T.DataTexture(new Float32Array([.08,.18,.31,.75]),1,1,T.RGBAFormat,T.FloatType),depth=new T.DataTexture(new Float32Array([z,0,0,1]),1,1,T.RGBAFormat,T.FloatType);source.needsUpdate=depth.needsUpdate=true;
  const pass=createFog2Pass({profile:'T3'}),u=pass.uniforms,rt=target(3,1);u.gfx4d_fogAmount.value=0;u.gfx4d_cityCore.value=.032;u.gfx4d_fogColor.value.set(.4,.5,.6);pass.setSceneInputs({depthTexture:depth,camera});pass.render(renderer,rt,{texture:source});
  const pixels=read(rt),rows=[-60,0,60].map((x,i)=>({kind:'orthographic-offset',eye:[0,5,0],origin:[x,5,0],end:[x,5,-40],source:[.08,.18,.31,.75],fogColor:[.4,.5,.6],core:.032,output:Array.from(pixels.slice(i*4,i*4+4))}));
  pass.dispose();source.dispose();depth.dispose();rt.dispose();renderer.setRenderTarget(null);return rows;
}

function vertexFogProbe(){
  const camera=new T.PerspectiveCamera(62,1,.1,16000);camera.position.set(0,5,0);camera.lookAt(0,5,-1);camera.updateMatrixWorld(true);
  const pass=createFog2Pass({profile:'T1'}),scene=new T.Scene(),material=new T.MeshLambertMaterial({color:new T.Color().setRGB(.08,.18,.31)}),mesh=new T.Mesh(new T.PlaneGeometry(20,10,4,4),material),rt=target(16,16);
  mesh.position.set(0,5,-40);scene.add(mesh,new T.AmbientLight(0xffffff,Math.PI));
  material.onBeforeCompile=shader=>pass.riverFogVertexPatch.transform(shader);
  pass.uniforms.gfx4d_fogAmount.value=0;pass.uniforms.gfx4d_cityCore.value=.032;pass.uniforms.gfx4d_fogColor.value.set(.4,.5,.6);
  renderer.setRenderTarget(rt);renderer.render(scene,camera);const pixels=read(rt),center=Array.from(pixels.slice((8*16+8)*4,(8*16+8)*4+4));
  material.dispose();mesh.geometry.dispose();pass.dispose();rt.dispose();renderer.setRenderTarget(null);return center;
}

function stats(pixels){let mean=0,square=0,min=Infinity,max=-Infinity;for(let i=0;i<pixels.length;i+=4){const v=pixels[i];mean+=v;square+=v*v;min=Math.min(min,v);max=Math.max(max,v);}const n=pixels.length/4;mean/=n;return {mean,variance:square/n-mean*mean,min,max};}
function cloudProbe(){
  const rows=[];
  for(const profile of ['T3','T1']){
    const clouds=createClouds({profile,seed:314159}),sky=createSky2({profile,clouds,registerWarm:()=>()=>{}}),scene=new T.Scene();scene.add(sky.mesh);
    const n=clouds.settings.resolution,layer=Uint8Array.from({length:n*n},(_,i)=>i%2?255:0);
    clouds.setDecodedLayers(clouds.states.map(()=>layer),n,n);
    clouds.update({weather:{state:'clear'}});clouds.uniforms.gfx4a_cloudCoverage.value.set(.5,.2,.5,.2);sky.uniforms.gfx4a_cloudDebug.value=1;
    for(const [size,fov,height] of [[32,100,0],[64,100,0],[256,10,0],[16,100,800]]){
      const rt=target(size,size),camera=new T.PerspectiveCamera(fov,1,.1,16000);camera.position.set(0,height,0);camera.lookAt(0,height+10,-1);camera.updateMatrixWorld(true);
      renderer.setRenderTarget(rt);renderer.render(scene,camera);const pixels=read(rt);let previous=pixels,motionMeanAbsMax=0;
      for(let step=1;step<=8;step++){
        camera.position.x=step*.1;camera.lookAt(step*.1,height+10,-1);camera.updateMatrixWorld(true);renderer.render(scene,camera);const current=read(rt);let delta=0;for(let i=0;i<current.length;i+=4)delta+=Math.abs(current[i]-previous[i]);motionMeanAbsMax=Math.max(motionMeanAbsMax,delta/(size*size));previous=current;
      }
      rows.push({profile,size,fov,height,...stats(pixels),motionMeanAbsMax,motionSteps:8,motionStepMetres:.1,center:Array.from(pixels.slice(((size>>1)*size+(size>>1))*4,((size>>1)*size+(size>>1))*4+4))});rt.dispose();
    }
    sky.dispose();clouds.dispose();
  }
  renderer.setRenderTarget(null);return rows;
}

async function decodedReload(){
  const states=['clear','cloudy','overcast','drizzle','showers','thunderstorm','fog','cold','humid'],rows=states.map(state=>({uid:'XD6/cloud_'+state,maps:{mask:{full:'numeric-fixture',lite:'numeric-fixture'}}})),records=[];
  for(let generation=0;generation<2;generation++){
    const n=256,data=new Uint8Array(n*n*9);for(let layer=0;layer<9;layer++)data.fill(30+20*layer,layer*n*n,(layer+1)*n*n);
    const texture=new T.DataArrayTexture(data,n,n,9);texture.format=T.RedFormat;texture.colorSpace=T.NoColorSpace;texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;
    const clouds=createClouds({profile:'T1',texManifest:{rows},textures:{loadArray:async()=>texture}}),sky=createSky2({profile:'T1',clouds,registerWarm:()=>()=>{}});
    await sky.prepare(renderer);records.push({generation,source:'injected decoded numeric fixture; not published authored art',fallback:clouds.info().fallback,cpuReady:clouds.info().cpuReady,values:states.map((_,i)=>clouds.raw(.371,.721,i))});
    sky.dispose();clouds.dispose();texture.dispose();
  }
  return records;
}
async function restoreContext(){
  const canvas=renderer.domElement;
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Context restore deadline')),10000);canvas.addEventListener('webglcontextrestored',()=>{clearTimeout(timer);resolve();},{once:true});renderer.forceContextLoss();setTimeout(()=>renderer.forceContextRestore(),100);});
  gl.getExtension('EXT_color_buffer_float');
  return cloudProbe();
}
globalThis.gfx2fixb={renderer,identity,run:async()=>{
  const result={integrals:integralProbe(),fog:[...fogProbe(),...orthographicProbe()],vertexFog:vertexFogProbe(),clouds:cloudProbe(),decodedReload:await decodedReload()};
  result.restoredClouds=await restoreContext();result.inventory=inventory(renderer);result.glError=gl.getError();return result;
}};
