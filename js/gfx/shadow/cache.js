import { Scene, Mesh, InstancedMesh, BatchedMesh, SkinnedMesh, MeshDepthMaterial, RGBADepthPacking, DoubleSide,
  WebGLRenderTarget, NearestFilter, NoColorSpace, OrthographicCamera, Matrix4, Vector3, Vector4, Color,
  Frustum, Sphere, ShaderChunk } from 'three';
import { subsystemOf } from '../subsys.js';
import { budgetFor } from '../budget.js';
import { cascadeLayout, fitCascade, refreshPolicy, softKernel } from './csm.js';

export function isDynamicCaster(object,marked) {
  for(let o=object;o;o=o.parent)if(marked?.has(o))return true;
  return ['traffic','npc','actors'].includes(subsystemOf(object));
}

function replaceOne(source,target,code) {
  const at=source.indexOf(target);
  if(at<0||source.indexOf(target,at+target.length)>=0)throw Error('xb4b: missing unique '+target);
  return source.slice(0,at)+code+source.slice(at+target.length);
}
function lightOrder(scene,camera) {
  const lights=[];
  scene.traverseVisible(o=>{if(o.isLight&&o.layers.test(camera.layers))lights.push(o);});
  // WebGLLights r186: stable sort, shadows first, then projected maps.
  lights.sort((a,b)=>(b.castShadow?2:0)-(a.castShadow?2:0)+(b.map?1:0)-(a.map?1:0));
  return lights.filter(o=>o.isDirectionalLight);
}
function makePatch(layout,sunIndex,uniforms) {
  const n=layout.live.length+(layout.far?1:0),dynamic=layout.dynamicPass;
  const marker='// gfx4b_cascades_v1';
  const cacheKey=`gfx4b:v1:${layout.profile}:${sunIndex}:${n}:${dynamic?1:0}`;
  const original='getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )';
  // The single permitted chunk expansion changes ONLY this shadow expression.
  const chunk=n?replaceOne(ShaderChunk.lights_fragment_begin,original,`( UNROLLED_LOOP_INDEX == gfx4b_SUN_INDEX ? gfx4b_shadow() : ${original} )`):null;
  // PROVISIONAL (XB10/XH1): stratified golden-angle disk / fixed spatial hash.
  const taps=({T3:12,T2:8,T2M:4})[layout.profile]??0;
  const pars=n?/* glsl */`
#define gfx4b_SUN_INDEX ${sunIndex}
#define gfx4b_TAPS ${taps}
varying vec3 gfx4b_world;
varying vec3 gfx4b_normal;
varying float gfx4b_viewDepth;
uniform mat4 gfx4b_matrix[${n}];
uniform vec4 gfx4b_params[${n}];
uniform vec2 gfx4b_bias;
uniform float gfx4b_intensity;
uniform float gfx4b_blend;
uniform float gfx4b_aerial;
uniform float gfx4b_debug;
${Array.from({length:n},(_,i)=>`uniform sampler2D gfx4b_map${i};`).join('\n')}
${dynamic?'uniform sampler2D gfx4b_dynamic;':''}
float gfx4b_noise() {
  return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
}
float gfx4b_compare(sampler2D gfx4b_tex,vec2 gfx4b_uv,float gfx4b_z) {
  vec4 gfx4b_rgba=texture2D(gfx4b_tex,gfx4b_uv);
  float gfx4b_depth=dot(gfx4b_rgba,vec4(0.99609375,0.0038909912109375,0.000015199184417724609,0.000000059604644775390625));
  return step(gfx4b_z,gfx4b_depth);
}
float gfx4b_filter(sampler2D gfx4b_tex,vec3 gfx4b_q,vec4 gfx4b_param,vec2 gfx4b_scale,vec2 gfx4b_offset) {
  if(any(lessThan(gfx4b_q,vec3(0.0)))||any(greaterThan(gfx4b_q,vec3(1.0))))return 1.0;
  float gfx4b_phi=gfx4b_noise()*6.283185307179586;
  float gfx4b_sum=0.0;
  for(int gfx4b_t=0;gfx4b_t<gfx4b_TAPS;gfx4b_t++){
    float gfx4b_r=sqrt((float(gfx4b_t)+0.5)/float(gfx4b_TAPS));
    float gfx4b_theta=float(gfx4b_t)*2.399963229728653+gfx4b_phi;
    vec2 gfx4b_disk=vec2(cos(gfx4b_theta),sin(gfx4b_theta))*gfx4b_r*gfx4b_param.z/gfx4b_param.y;
    vec2 gfx4b_uv=clamp(gfx4b_q.xy+gfx4b_disk,vec2(0.5/gfx4b_param.y),vec2(1.0-0.5/gfx4b_param.y));
    gfx4b_sum+=gfx4b_compare(gfx4b_tex,gfx4b_uv*gfx4b_scale+gfx4b_offset,gfx4b_q.z+gfx4b_bias.x);
  }
  return gfx4b_sum/float(gfx4b_TAPS);
}
${Array.from({length:n},(_,i)=>/* glsl */`
float gfx4b_cascade${i}(){
  vec4 gfx4b_p=gfx4b_matrix[${i}]*vec4(gfx4b_world+normalize(gfx4b_normal)*gfx4b_bias.y,1.0);
  vec3 gfx4b_q=gfx4b_p.xyz/gfx4b_p.w;
  float gfx4b_s=gfx4b_filter(gfx4b_map${i},gfx4b_q,gfx4b_params[${i}],vec2(1.0),vec2(0.0));
  ${dynamic&&i<layout.live.length?`gfx4b_s=min(gfx4b_s,gfx4b_filter(gfx4b_dynamic,gfx4b_q,gfx4b_params[${i}],vec2(${1/layout.live.length},1.0),vec2(${i/layout.live.length},0.0)));`:''}
  return mix(1.0,gfx4b_s,gfx4b_intensity);
}`).join('\n')}
float gfx4b_shadow(){
  float gfx4b_d=gfx4b_aerial>0.5?0.0:gfx4b_viewDepth;
  float gfx4b_j=gfx4b_noise();
  ${Array.from({length:n},(_,i)=>`if(gfx4b_d<gfx4b_params[${i}].x-gfx4b_blend*gfx4b_j)return gfx4b_cascade${i}();`).join('\n')}
  return 1.0;
}
`:'';
  return {id:'xb4b-cascades',appliesTo:m=>!!(m?.isMeshLambertMaterial||m?.isMeshPhongMaterial||m?.isMeshStandardMaterial||m?.isMeshPhysicalMaterial),
    cacheKey,uniforms,xb3Chunks:null,
    transform(shader,_renderer){
      for(const stage of ['vertexShader','fragmentShader'])if(typeof shader[stage]!=='string')throw Error('xb4b: missing '+stage);
      if(shader.fragmentShader.includes(marker)&&shader.vertexShader.includes(marker)){Object.assign(shader.uniforms,uniforms);return;}
      // Validate every target before mutating either stage.
      for(const [stage,targets]of [['vertexShader',['#include <common>','#include <worldpos_vertex>']],['fragmentShader',['#include <common>','#include <lights_fragment_begin>','#include <opaque_fragment>']]])
        for(const target of targets)if(!shader[stage]?.includes(target))throw Error('xb4b: missing '+stage+' '+target);
      if(n){
        shader.vertexShader=replaceOne(shader.vertexShader,'#include <common>',`#include <common>\n${marker}\nvarying vec3 gfx4b_world;\nvarying vec3 gfx4b_normal;\nvarying float gfx4b_viewDepth;`);
        shader.vertexShader=replaceOne(shader.vertexShader,'#include <worldpos_vertex>',`#include <worldpos_vertex>
vec4 gfx4b_p=vec4(transformed,1.0);
#ifdef USE_BATCHING
gfx4b_p=batchingMatrix*gfx4b_p;
#endif
#ifdef USE_INSTANCING
gfx4b_p=instanceMatrix*gfx4b_p;
#endif
gfx4b_world=(modelMatrix*gfx4b_p).xyz;
gfx4b_normal=transformNormalByInverseViewMatrix(transformedNormal,viewMatrix);
gfx4b_viewDepth=-mvPosition.z;`);
        shader.fragmentShader=replaceOne(shader.fragmentShader,'#include <common>','#include <common>\n'+marker+'\n'+pars);
        shader.fragmentShader=replaceOne(shader.fragmentShader,'#include <lights_fragment_begin>',chunk);
        shader.fragmentShader=replaceOne(shader.fragmentShader,'#include <opaque_fragment>','if(gfx4b_debug>0.5)outgoingLight=vec3(gfx4b_shadow());\n#include <opaque_fragment>');
      }else{shader.vertexShader=marker+'\n'+shader.vertexShader;shader.fragmentShader=marker+'\n'+shader.fragmentShader;}
      Object.assign(shader.uniforms,uniforms);
    }};
}

function target(size,name,width=size) {
  const rt=new WebGLRenderTarget(width,size,{minFilter:NearestFilter,magFilter:NearestFilter,depthBuffer:true,stencilBuffer:false,generateMipmaps:false});
  rt.texture.name=name;rt.texture.colorSpace=NoColorSpace;return rt;
}
function depthFor(material,custom) {
  const depth=custom?.clone?.()??new MeshDepthMaterial();
  if(custom){depth.onBeforeCompile=custom.onBeforeCompile;const key=custom.customProgramCacheKey();depth.customProgramCacheKey=()=>key+'|gfx4b:packed';}
  depth.depthPacking=RGBADepthPacking;depth.side=material.shadowSide??DoubleSide;
  // PROVISIONAL (XB10/XH1): two-sided depth unless the owner supplies shadowSide.
  depth.visible=material.visible;
  depth.map=material.map;depth.alphaMap=material.alphaMap;depth.alphaTest=material.alphaTest;
  depth.displacementMap=material.displacementMap;depth.displacementScale=material.displacementScale;depth.displacementBias=material.displacementBias;
  depth.toneMapped=false;depth.blending=0;return depth;
}
function proxyFor(source,depth) {
  let p;
  if(source.isBatchedMesh){
    p=new BatchedMesh(source.maxInstanceCount,source._maxVertexCount,source._maxIndexCount,depth);
    // r186's copy mutates shared Texture.source image data; never clone a
    // prepared XB3 batch. Borrow source geometry/matrices/instance metadata,
    // retaining a separate per-view indirect draw table and command arrays.
    p.geometry.dispose();p._matricesTexture.dispose();p._matricesTexture=source._matricesTexture;
    p._geometryInfo=source._geometryInfo;p._instanceInfo=source._instanceInfo;
    p._geometryInitialized=source._geometryInitialized;p._geometryCount=source._geometryCount;
    p._multiDrawBytesPerElement=source._multiDrawBytesPerElement;
    p.perObjectFrustumCulled=source.perObjectFrustumCulled;p.sortObjects=source.sortObjects;
    p.boundingBox=source.boundingBox;p.boundingSphere=source.boundingSphere;
  }
  else if(source.isInstancedMesh){p=new InstancedMesh(source.geometry,depth,0);p.instanceMatrix=source.instanceMatrix;p.instanceColor=null;}
  else if(source.isSkinnedMesh){p=new SkinnedMesh(source.geometry,depth);p.skeleton=source.skeleton;p.bindMode=source.bindMode;p.bindMatrix.copy(source.bindMatrix);p.bindMatrixInverse.copy(source.bindMatrixInverse);}
  else p=new Mesh(source.geometry,depth);
  p.geometry=source.geometry;p.material=depth;p.matrixAutoUpdate=false;p.matrixWorldAutoUpdate=false;p.matrixWorld=source.matrixWorld;p.frustumCulled=source.frustumCulled;p.name='gfx4b_depth_'+source.name;
  p.morphTargetInfluences=source.morphTargetInfluences;p.morphTargetDictionary=source.morphTargetDictionary;
  return p;
}
function releaseRecord(rec){
  rec.proxy.removeFromParent();for(const m of [rec.depths].flat())m.dispose();
  // Do not call BatchedMesh.dispose(): it would dispose borrowed geometry and
  // the source matrix texture. The indirect draw table alone belongs to us.
  if(rec.proxy.isBatchedMesh){rec.proxy._indirectTexture.dispose();rec.proxy._colorsTexture?.dispose();}
}

/** Own packed-depth targets: the vendored shadow pass clears the entire map
 * before every render, so a carrier light cannot append movers to cached
 * statics. One dynamic atlas preserves the fixed sampler cap. No game hooks. */
export function createShadowCache({renderer,scene,sun,camera,profile,layout=cascadeLayout(profile)}={}) {
  const id=layout.profile,n=layout.live.length+(layout.far?1:0),marked=new WeakSet(),records=new Map();
  const statics=new Scene(),dynamics=new Scene(),dynamicRecords=[],fits=Array.from({length:n},()=>({})),policy={};
  const rows=Array.from({length:n},(_,i)=>({static:0,dynamic:0,far:i>=layout.live.length}));
  const maps=Array.from({length:n},(_,i)=>target((layout.live[i]??layout.far).mapSize,'gfx4b.static.'+i));
  const cameras=Array.from({length:n},()=>new OrthographicCamera()),matrices=Array.from({length:n},()=>new Matrix4());
  const frusta=Array.from({length:n},()=>new Frustum()),volumeCenters=Array.from({length:n},()=>new Vector3()),volumeRadii=new Float64Array(n),projectionView=new Matrix4();
  const params=Array.from({length:n},()=>new Vector4()),kernel={};
  const uniforms=n?{gfx4b_matrix:{value:matrices},gfx4b_params:{value:params},gfx4b_bias:{value:new Vector4(sun?.shadow?.bias??-.0002,sun?.shadow?.normalBias??.03,0,0)},
    gfx4b_intensity:{value:sun?.shadow?.intensity??1},gfx4b_blend:{value:layout.blendM},gfx4b_aerial:{value:0},gfx4b_debug:{value:0}}:{};
  for(let i=0;i<n;i++)uniforms['gfx4b_map'+i]={value:maps[i].texture};
  // One atlas, one sampler; live cascades use disjoint horizontal viewports.
  const dynamicTarget=layout.dynamicPass?target(layout.live[0].mapSize,'gfx4b.dynamic',layout.live[0].mapSize*layout.live.length):null;
  if(dynamicTarget)uniforms.gfx4b_dynamic={value:dynamicTarget.texture};
  let previousShadow=null,sunIndex=-1;
  if(n){
    if(!sun?.isDirectionalLight||!sun.shadow)throw Error('xb4b: missing DirectionalLight sun');
    const order=lightOrder(scene,camera);sunIndex=order.indexOf(sun);
    if(sunIndex<0||order.lastIndexOf(sun)!==sunIndex||!sun.castShadow)throw Error('xb4b: missing visible shadow-casting sun');
    let foreignShadow=false;scene.traverseVisible(o=>{if(o.isLight&&o!==sun&&o.castShadow&&o.layers.test(camera.layers))foreignShadow=true;});
    if(foreignShadow)throw Error('xb4b: other shadow maps exceed the session sampler allocation');
    previousShadow={map:sun.shadow.map,autoUpdate:sun.shadow.autoUpdate,needsUpdate:sun.shadow.needsUpdate,matrix:sun.shadow.matrix.clone()};
    sun.shadow.map=maps[0];sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=false;
  }
  const patch=makePatch(layout,sunIndex,uniforms),biasMatrix=new Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
  const clearColor=new Color(),viewport=new Vector4(),scissor=new Vector4(),look=new Vector3(),position=new Vector3(),sunDirection=new Vector3();
  let invalidated=true,disposed=false,lastCalls=0,frames=0,dynamicCasters=0;
  function discover(){
    let dynamicCount=0;
    scene.traverse(o=>{
      if(!o.isMesh||!o.castShadow||!o.geometry)return;
      const dyn=isDynamicCaster(o,marked);
      let rec=records.get(o);
      if(!rec){
        const depths=Array.isArray(o.material)?o.material.map(m=>depthFor(m,o.customDepthMaterial)):depthFor(o.material,o.customDepthMaterial);
        rec={source:o,proxy:proxyFor(o,depths),dynamic:dyn,depths,bounds:null};records.set(o,rec);(dyn?dynamics:statics).add(rec.proxy);if(!dyn)invalidated=true;
      }else if(rec.dynamic!==dyn){rec.dynamic=dyn;(dyn?dynamics:statics).add(rec.proxy);invalidated=true;}
      if(dyn)dynamicRecords[dynamicCount++]=rec;
      let visible=o.layers.test(camera.layers);for(let a=o;a&&visible;a=a.parent)visible=a.visible!==false;
      if(!rec.dynamic&&rec.visible!==undefined&&rec.visible!==visible)invalidated=true;
      rec.visible=visible;rec.proxy.visible=visible;rec.proxy.count=o.count;rec.proxy.layers.mask=o.layers.mask;
      // Dynamic proxies are culled explicitly against each retained light
      // camera below, never against stale owner/main-view instance bounds.
      rec.proxy.frustumCulled=rec.dynamic?false:o.frustumCulled;
      if(o.isInstancedMesh){rec.proxy.instanceMatrix=o.instanceMatrix;if(!dyn)rec.proxy.boundingSphere=o.boundingSphere;rec.proxy.boundingBox=o.boundingBox;}
      if(o.isSkinnedMesh){rec.proxy.bindMatrix.copy(o.bindMatrix);rec.proxy.bindMatrixInverse.copy(o.bindMatrixInverse);}
      if(o.isBatchedMesh){rec.proxy._matricesTexture=o._matricesTexture;rec.proxy._instanceInfo=o._instanceInfo;rec.proxy._geometryInfo=o._geometryInfo;rec.proxy._visibilityChanged=true;}
      if(dynamicTarget&&dyn&&visible&&o.frustumCulled)updateBounds(o,rec);
    });
    for(const [o,rec]of records){
      let root=o;while(root.parent)root=root.parent;
      if(root!==scene||!o.castShadow){if(!rec.dynamic)invalidated=true;releaseRecord(rec);records.delete(o);}
    }
    dynamicRecords.length=dynamicCount;dynamicCasters=dynamicCount;
  }
  function updateBounds(source,rec){
    const p=rec.proxy;rec.bounds??=new Sphere();
    if(source.isInstancedMesh||source.isBatchedMesh||source.isSkinnedMesh){
      // Own this bound: computing it must never mutate the caller's stale
      // sphere. Uploaded instance matrices/counts invalidate the local bound;
      // animated skins need a current-pose bound on every update (Three r186).
      if(!rec.ownsBounds||p.boundingSphere===source.boundingSphere){p.boundingSphere=new Sphere();rec.ownsBounds=true;rec.boundsBuffer=null;}
      const buffer=source.isInstancedMesh?source.instanceMatrix:source._matricesTexture;
      if(source.isSkinnedMesh||rec.boundsBuffer!==buffer||rec.boundsVersion!==buffer.version||rec.boundsCount!==source.count){
        p.computeBoundingSphere();rec.boundsBuffer=buffer;rec.boundsVersion=buffer?.version;rec.boundsCount=source.count;
      }
      rec.bounds.copy(p.boundingSphere);
    }else{
      if(!source.geometry.boundingSphere)source.geometry.computeBoundingSphere();rec.bounds.copy(source.geometry.boundingSphere);
    }
    rec.bounds.applyMatrix4(source.matrixWorld);
  }
  function applyFit(i){
    const f=fits[i],c=cameras[i];c.left=f.left;c.right=f.right;c.top=f.top;c.bottom=f.bottom;c.near=f.near;c.far=f.far;
    c.position.set(f.eye.x,f.eye.y,f.eye.z);c.up.set(f.up.x,f.up.y,f.up.z);look.set(f.center.x,f.center.y,f.center.z);c.lookAt(look);c.updateProjectionMatrix();c.updateMatrixWorld();c.layers.mask=camera.layers.mask;
    matrices[i].copy(biasMatrix).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    projectionView.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);frusta[i].setFromProjectionMatrix(projectionView,c.coordinateSystem,c.reversedDepth);
    volumeCenters[i].set(0,0,-(c.near+c.far)/2).applyMatrix4(c.matrixWorld);
    volumeRadii[i]=Math.hypot((c.right-c.left)/2,(c.top-c.bottom)/2,(c.far-c.near)/2);
  }
  function cullDynamics(i){
    // Receiver far + conservative margin. The margin encloses the actual
    // retained light box (caster-height/depth reserve, travel and aerial), so
    // upstream off-camera casters cannot be cut by a small arbitrary radius.
    const far=layout.live[i].far,margin=Math.max(0,volumeRadii[i]+volumeCenters[i].distanceTo(position)-far);
    for(const rec of dynamicRecords){
      const source=rec.source;
      const b=rec.bounds,limit=far+margin+(b?.radius??0);
      rec.proxy.visible=rec.visible&&(!source.frustumCulled||!!b&&!b.isEmpty()&&b.center.distanceToSquared(position)<=limit*limit&&frusta[i].intersectsSphere(b));
    }
  }
  function draw(i,group,rt){
    renderer.setRenderTarget(rt);renderer.setScissorTest(false);renderer.clear(true,true,true);
    const before=renderer.info.render.calls;renderer.render(group,cameras[i]);lastCalls+=renderer.info.render.calls-before;
  }
  function update(frame={}){
    if(disposed||!n)return;
    camera=frame.camera??camera;camera.updateMatrixWorld?.();scene.updateMatrixWorld?.();
    position.setFromMatrixPosition(camera.matrixWorld);
    if(frame.sunDir)sunDirection.set(frame.sunDir.x,frame.sunDir.y,frame.sunDir.z).normalize();
    else sunDirection.setFromMatrixPosition(sun.matrixWorld).sub(look.setFromMatrixPosition(sun.target.matrixWorld)).normalize();
    discover();for(let i=0;i<n;i++)fitCascade(i,camera,sunDirection,layout,fits[i]);
    const refresh=refreshPolicy(policy,{layout,fits,sunDir:sunDirection,position,teleported:frame.teleported,invalidated});
    const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.()??0,mip=renderer.getActiveMipmapLevel?.()??0,auto=renderer.autoClear,reset=renderer.info.autoReset;
    const alpha=renderer.getClearAlpha();renderer.getClearColor(clearColor);renderer.getViewport(viewport);renderer.getScissor(scissor);const scissorTest=renderer.getScissorTest();
    lastCalls=0;renderer.autoClear=false;renderer.info.autoReset=false;renderer.setClearColor(0xffffff,1);
    try{
      for(let i=0;i<n;i++){
        if(refresh.static[i]){applyFit(i);draw(i,statics,maps[i]);rows[i].static++;}
        softKernel(frame.softDeg??0,fits[i],id,kernel);params[i].set(fits[i].rangeFar,fits[i].mapSize,kernel.radiusTexels,0);
      }
      if(dynamicTarget){
        renderer.setRenderTarget(dynamicTarget);renderer.setScissorTest(false);renderer.clear(true,true,true);
        const size=layout.live[0].mapSize;
        for(let i=0;i<layout.live.length;i++){
          cullDynamics(i);
          renderer.setViewport(i*size,0,size,size);renderer.setScissor(i*size,0,size,size);renderer.setScissorTest(true);
          const before=renderer.info.render.calls;renderer.render(dynamics,cameras[i]);lastCalls+=renderer.info.render.calls-before;rows[i].dynamic++;
        }
      }
      // Movers never enter the cached maps, including on contact-only profiles.
      uniforms.gfx4b_bias.value.set(sun.shadow.bias,sun.shadow.normalBias,0,0);uniforms.gfx4b_intensity.value=sun.shadow.intensity;
      sun.shadow.matrix.copy(matrices[0]);invalidated=false;frames++;
    }finally{
      renderer.setRenderTarget(previous,face,mip);renderer.setClearColor(clearColor,alpha);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);renderer.autoClear=auto;renderer.info.autoReset=reset;
    }
  }
  function stats(){return {cascades:rows.map(r=>({...r})),frames,shadowDrawCalls:lastCalls,samplers:layout.samplers,mapBytes:maps.reduce((b,m)=>b+m.width*m.height*8,0)+(dynamicTarget?dynamicTarget.width*dynamicTarget.height*8:0)};}
  function info(){return {profile:id,sunIndex,mechanism:'owned-packed-depth',dynamicCasters,staticCasters:records.size-dynamicCasters,layout,callsTotal:budgetFor(id).callsTotal,targets:maps.map(m=>({width:m.width,height:m.height})),dynamicPass:!!dynamicTarget};}
  const api={patch,update,markDynamic(object){if(disposed||!n)return;marked.add(object);if(records.get(object)?.dynamic===false)invalidated=true;discover();},invalidate(){invalidated=true;},
    setAerial(a){
      if(a&&typeof a==='object'&&'half' in a){
        // Preserve daynight.setAerial's ground-box contract and 30 m margin.
        layout.aerial={halfSize:Math.hypot(a.half*(a.asp||1),a.half)+30,center:{x:a.cx,y:a.cy??0,z:a.cz}};
      }else layout.aerial=typeof a==='number'?{halfSize:a}:a||null;
      if(n)uniforms.gfx4b_aerial.value=a?1:0;invalidated=true;
    },stats,info,
    dispose(){if(disposed)return;disposed=true;for(const rt of maps)rt.dispose();dynamicTarget?.dispose();for(const r of records.values())releaseRecord(r);records.clear();dynamicRecords.length=0;if(previousShadow){sun.shadow.matrix.copy(previousShadow.matrix);sun.shadow.map=previousShadow.map;sun.shadow.autoUpdate=previousShadow.autoUpdate;sun.shadow.needsUpdate=previousShadow.needsUpdate;}}};
  if(globalThis.window?.__hp?.gfx)globalThis.window.__hp.gfx.shadow={info,stats};
  return api;
}
