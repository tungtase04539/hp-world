import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {initGfx2} from '/js/gfx/index.js';
import {installToneMapping,SceneAOPass,FinalPass} from '/js/post.js';

const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.setSize(320,180);installToneMapping(renderer);
document.body.append(renderer.domElement);
const gl=renderer.getContext();gl.getExtension('EXT_color_buffer_float');
const glChecks=[];
function check(at){const code=gl.getError();glChecks.push({at,code});}
const identity=()=>({renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),version:gl.getParameter(gl.VERSION),floatColor:!!gl.getExtension('EXT_color_buffer_float'),gpuTimer:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')});
const target=(w,h)=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false});
function read(rt){const a=new Uint16Array(rt.width*rt.height*4);renderer.readRenderTargetPixels(rt,0,0,rt.width,rt.height,a);return Float32Array.from(a,T.DataUtils.fromHalfFloat);}
// Equal-size controls need an exact texel copy: interpolated UVs can resample
// footprint edges on SwiftShader before either bloom implementation runs.
const copy=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms:{source:{value:null}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D source;void main(){gl_FragColor=texelFetch(source,ivec2(gl_FragCoord.xy),0);}'}),quad=new FullScreenQuad(copy);
function copyTo(texture,rt){copy.uniforms.source.value=texture;quad.material=copy;renderer.setRenderTarget(rt);quad.render(renderer);}
function stats(a){let max=0,finite=true;for(const v of a){finite&&=Number.isFinite(v);max=Math.max(max,v);}return {max,finite};}

// The XD6 recipe explicitly specifies r160 ACES/auto-exposure. This is its
// bloom COMPOSITION boundary, evaluated against the very same blurred inputs:
// RGB = strength * weighted mips; alpha = strength * sum(weights), then the
// original SrcAlpha/One additive blend. No historical blur implementation or
// reference screenshot is substituted for a production draw.
const legacy=new T.ShaderMaterial({name:'GFX2FIXc.r160-boundary-reference',depthTest:false,depthWrite:false,toneMapped:false,transparent:true,blending:T.AdditiveBlending,premultipliedAlpha:false,
 uniforms:{maps:{value:[]},strength:{value:0},radius:{value:.5}},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`uniform sampler2D maps[5];uniform float strength,radius;varying vec2 v;
 void main(){
 float a=mix(1.,.2,radius),b=mix(.8,.4,radius),c=.6,d=mix(.4,.8,radius),e=mix(.2,1.,radius);
 gl_FragColor=strength*(a*texture2D(maps[0],v)+b*texture2D(maps[1],v)+c*texture2D(maps[2],v)+d*texture2D(maps[3],v)+e*texture2D(maps[4],v));}`});

const core=initGfx2({params:new URLSearchParams('gfx2=core&qaProfile=T3&dynres=off'),device:{TIER:3,IS_MOBILE:false,SOFTWARE_GL:false,GFX:{ao:false}}});
const scene=new T.Scene(),camera=new T.Camera(),composer=new EffectComposer(renderer),scenePass=new SceneAOPass(scene,camera,core.sceneOpts());
const bloom=new UnrealBloomPass(new T.Vector2(320,180),.6,.5,.2),final=core.createFinalPass(),hp={gfx:{},scene,bloomPass:bloom};
composer.addPass(scenePass);composer.addPass(bloom);composer.addPass(final);
core.install({renderer,scene,camera,composer,scenePass,finalPass:final,hp});
const sourceMat=new T.RawShaderMaterial({depthTest:false,depthWrite:false,uniforms:{footprint:{value:new T.Vector4()},radiance:{value:new T.Vector3(.5,.4,.3)}},
 vertexShader:'precision highp float;attribute vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:'precision highp float;uniform vec4 footprint;uniform vec3 radiance;void main(){vec2 p=gl_FragCoord.xy;float on=step(footprint.x,p.x)*step(p.x,footprint.z)*step(footprint.y,p.y)*step(p.y,footprint.w);gl_FragColor=vec4(radiance*on,1.);}'});
scene.add(new T.Mesh(new T.PlaneGeometry(2,2),sourceMat));

function bloomCase(w,h,strength,radius,edge=false,dark=false){
 composer.setSize(w,h);renderer.setSize(w,h,false);bloom.strength=strength;bloom.radius=radius;bloom.threshold=.2;
 check('resize');
 sourceMat.uniforms.footprint.value.set(edge?w-7:Math.floor(w*.35),edge?h-7:Math.floor(h*.35),edge?w:Math.floor(w*.65),edge?h:Math.floor(h*.65));
 sourceMat.uniforms.radiance.value.setScalar(dark?0:.5);
 const actual=target(w,h),reference=target(w,h),source=target(w,h),before=[];
 try{
  scenePass.render(renderer,source);check('scene');copyTo(source.texture,actual);copyTo(source.texture,reference);const input=read(source);check('copy');
  bloom.render(renderer,null,actual,0,false);
  check('bloom render');
  legacy.uniforms.maps.value=bloom.renderTargetsVertical.map(rt=>rt.texture);legacy.uniforms.strength.value=strength;legacy.uniforms.radius.value=radius;
  renderer.setRenderTarget(reference);const auto=renderer.autoClear;renderer.autoClear=false;quad.material=legacy;try{quad.render(renderer);}finally{renderer.autoClear=auto;}
  const a=read(actual),b=read(reference);let maxDifference=0,meanDifference=0,added=0,expectedAdded=0;
  for(let i=0;i<a.length;i+=4)for(let c=0;c<3;c++){maxDifference=Math.max(maxDifference,Math.abs(a[i+c]-b[i+c]));meanDifference+=Math.abs(a[i+c]-b[i+c]);added+=a[i+c]-input[i+c];expectedAdded+=b[i+c]-input[i+c];}
 const inputRgb=Array.from(input).filter((_,i)=>i%4!==3);
 const result={w,h,strength,radius,edge,dark,maxDifference,meanDifference:meanDifference/(w*h*3),added,expectedAdded,ratio:expectedAdded>0?added/expectedAdded:null,input:{...stats(inputRgb),nonzero:inputRgb.filter(v=>v>0).length,footprint:sourceMat.uniforms.footprint.value.toArray()},scale:hp.gfx.dynres.scale,actual:stats(a),reference:stats(b),opacity:bloom.copyUniforms.opacity.value,threshold:bloom.threshold,
   targets:[bloom.renderTargetBright,...bloom.renderTargetsHorizontal,...bloom.renderTargetsVertical].map(rt=>({width:rt.width,height:rt.height,viewport:rt.viewport.toArray(),colorSpace:rt.texture.colorSpace,type:rt.texture.type})),inverseSizes:bloom.separableBlurMaterials.map(m=>m.uniforms.invSize.value.toArray())};
  if(w===137&&h===83&&strength===.6&&radius===.5&&!edge&&!dark&&!globalThis.gfx2fixc.witness){
   const png={};for(const [name,rt]of [['actual',actual],['reference',reference],['input',source]]){final.renderToScreen=true;final.render(renderer,null,rt);png[name]=renderer.domElement.toDataURL('image/png').split(',')[1];}final.renderToScreen=false;
   globalThis.gfx2fixc.witness={width:w,height:h,exposure:renderer.toneMappingExposure,png,actual:Array.from(a),reference:Array.from(b),input:Array.from(input)};
  }
  check('bloom '+w+'x'+h+' '+strength+' '+radius);
  return result;
 }finally{actual.dispose();reference.dispose();source.dispose();renderer.setRenderTarget(null);}
}
function finalCase(exposure){
 const w=37,h=19,source=target(w,h),a=target(w,h),b=target(w,h),old=new FinalPass();sourceMat.uniforms.footprint.value.set(0,0,w,h);sourceMat.uniforms.radiance.value.set(.03,.18,.65);renderer.toneMappingExposure=exposure;
 try{composer.setSize(w,h);scenePass.render(renderer,source);final.renderToScreen=false;final.render(renderer,a,source);old.render(renderer,b,source);const aa=read(a),bb=read(b);let difference=0;for(let i=0;i<aa.length;i++)difference=Math.max(difference,Math.abs(aa[i]-bb[i]));return {exposure,maxDifference:difference,actual:stats(aa)};}
 finally{old.material.dispose();source.dispose();a.dispose();b.dispose();}
}
async function restore(){await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('context restore deadline')),15000);renderer.domElement.addEventListener('webglcontextrestored',()=>{clearTimeout(timer);resolve();},{once:true});renderer.forceContextLoss();setTimeout(()=>renderer.forceContextRestore(),100);});gl.getExtension('EXT_color_buffer_float');}
globalThis.gfx2fixc={identity,renderer,run:async()=>{
 const rows=[];for(const [w,h]of [[137,83],[83,137],[202,111]])for(const strength of [.15,.35,.6])for(const radius of [0,.5,1])rows.push(bloomCase(w,h,strength,radius));
 rows.push(bloomCase(137,83,.6,.5,true),bloomCase(137,83,.6,.5,false,true),bloomCase(137,83,0,.5));
 rows.push(bloomCase(137,83,1,.5));
 for(const scale of [.5,.75,1]){hp.gfx.dynres.pin(scale);rows.push({...bloomCase(137,83,.6,.5),requestedScale:scale});}
 const finals=[.5,1,4].map(finalCase);check('final');
 core.install({renderer,scene,camera,composer,scenePass,finalPass:final,hp});
 const reinstalled=bloomCase(137,83,.6,.5),savedOpacity=bloom.copyUniforms.opacity.value;
 let rejected=false;try{bloom.render({});}catch{rejected=true;}
 const failure={rejected,before:savedOpacity,after:bloom.copyUniforms.opacity.value};
 await restore();check('restored event');const restored=bloomCase(137,83,.6,.5);check('restored cleanup');
 return {rows,finals,reinstalled,failure,restored,glChecks,glError:glChecks.find(x=>x.code)?.code??gl.getError()};
}};
