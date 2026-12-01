import { Vector2 } from 'three';

const materials=[['aoMat','ao'],['blurMat','blur'],['compMat','comp'],['copyMat','copy']];
const poolUniforms=['uUvScale','uAoUvScale','uPoolTexel','uAoPoolTexel'];
const texels={aoMat:['uFullTexel'],blurMat:['uTexel'],compMat:['uHalfTexel','uFullTexel'],copyMat:[]};
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
function writable(value,key) {
  let owner=value;
  while(owner&&!Object.hasOwn(owner,key))owner=Object.getPrototypeOf(owner);
  const descriptor=owner&&Object.getOwnPropertyDescriptor(owner,key);
  return descriptor?!!descriptor.writable&&(owner===value||Object.isExtensible(value)):Object.isExtensible(value);
}
function mutableVector(value,keys) {
  return object(value)&&typeof value.set==='function'&&keys.every(key=>Number.isFinite(value[key])&&writable(value,key));
}
function validatePass(value,shaders) {
  if(!object(value)||!object(shaders))throw new TypeError('Expected a scene pass and shader overrides');
  const targets=[value.sceneRT,value.aoRT,value.blurRT];
  if(new Set(targets).size!==3)throw new TypeError('Expected three distinct render targets');
  for(const rt of targets) {
    if(!object(rt)||typeof rt.setSize!=='function'||!Number.isFinite(rt.width)||rt.width<=0||!Number.isFinite(rt.height)||rt.height<=0||
      !['width','height','scissorTest'].every(key=>writable(rt,key)))
      throw new TypeError('Invalid render target');
    for(const rect of [rt.viewport,rt.scissor])if(!mutableVector(rect,['x','y','z','w']))
      throw new TypeError('Invalid render target rectangle');
  }
  const rows=materials.map(([name,key])=>({mat:value[name],name,key,shader:shaders[key]}));
  if(new Set(rows.map(row=>row.mat)).size!==4)throw new TypeError('Expected four distinct materials');
  for(const {mat,name,shader} of rows) {
    if(!object(mat)||!object(mat.uniforms)||typeof mat.fragmentShader!=='string'||!writable(mat,'name')||!writable(mat,'fragmentShader')||
      !poolUniforms.every(key=>writable(mat.uniforms,key)))throw new TypeError('Invalid pool material');
    for(const key of texels[name]) {
      const vector=mat.uniforms[key]?.value;
      if(!mutableVector(vector,['x','y']))throw new TypeError('Invalid texel uniform');
    }
    if(shader!==undefined&&(typeof shader!=='string'||!shader.trim()))throw new TypeError('Invalid shader override');
  }
  return rows;
}
function validateCap(value) {
  if(!Number.isFinite(value)||value<=0)throw new RangeError('Render cap must be finite and positive');
}
function release(registrations) { for(const {remove} of registrations)remove(); }
function restoreProperty(value,key,descriptor) {
  if(descriptor)Object.defineProperty(value,key,descriptor);else delete value[key];
}

/** Owns the allocation policy of SceneAOPass's three existing targets. Scale
 * changes edit rectangles/uniforms only. The composer remains at output size.
 * Targets and materials stay caller-owned; dispose releases registrations only. */
export function createRTPool({ maxRenderMP=.9, onMaterials } = {}) {
  validateCap(maxRenderMP);
  if(onMaterials!==undefined&&typeof onMaterials!=='function')throw new TypeError('onMaterials must be a function');
  // Revision counts completed sets of three physical setSize calls, including
  // initialization of a new pass. Scale and same-pass attachment never advance it.
  let pass=null,outputW=1,outputH=1,maxW=0,maxH=0,scale=1,revision=0;
  let registrations=[];
  const targets=[];
  function attach(value, shaders={}) {
    const rows=validatePass(value,shaders);
    if(value===pass)return;
    const previous=registrations,next=[];
    const saved=rows.map(({mat})=>({mat,name:Object.getOwnPropertyDescriptor(mat,'name'),shader:Object.getOwnPropertyDescriptor(mat,'fragmentShader'),
      uniforms:poolUniforms.map(key=>[key,Object.getOwnPropertyDescriptor(mat.uniforms,key)])}));
    registrations=[];
    release(previous);
    try {
      for(const {mat,key,shader} of rows) {
        mat.name=`X0d.dynres.${key}`;
        if(shader!==undefined)mat.fragmentShader=shader;
        Object.assign(mat.uniforms,{
          uUvScale:{value:new Vector2(1,1)},uAoUvScale:{value:new Vector2(1,1)},
          uPoolTexel:{value:new Vector2(1,1)},uAoPoolTexel:{value:new Vector2(1,1)},
        });
        const remove=onMaterials?.(mat,key);
        if(typeof remove==='function')next.push({mat,key,remove});
      }
    } catch(error) {
      release(next);
      for(const {mat,name,shader,uniforms} of saved) {
        restoreProperty(mat,'name',name);restoreProperty(mat,'fragmentShader',shader);
        for(const [key,descriptor] of uniforms)restoreProperty(mat.uniforms,key,descriptor);
      }
      // Old IDs had to be released first (registerWarm rejects duplicates).
      // Re-register their original materials if the replacement did not complete.
      for(const {mat,key} of previous) {
        const remove=onMaterials(mat,key);
        if(typeof remove==='function')registrations.push({mat,key,remove});
      }
      throw error;
    }
    registrations=next;pass=value;
    targets.splice(0,targets.length,pass.sceneRT,pass.aoRT,pass.blurRT);
    [maxW,maxH]=dimensions(outputW,outputH);
    allocate();apply();
  }
  function dimensions(w,h) {
    const cap=Math.min(1,Math.sqrt(maxRenderMP*1e6/(w*h)));
    return [Math.max(1,Math.floor(w*cap)),Math.max(1,Math.floor(h*cap))];
  }
  function allocate() {
    pass.sceneRT.setSize(maxW,maxH);
    const hw=Math.max(1,Math.ceil(maxW/2)),hh=Math.max(1,Math.ceil(maxH/2));
    pass.aoRT.setSize(hw,hh);pass.blurRT.setSize(hw,hh);revision++;
  }
  function resize(w,h) {
    if(!Number.isFinite(w)||w<0||!Number.isFinite(h)||h<0)throw new RangeError('Output dimensions must be finite and nonnegative');
    const ow=Math.max(1,Math.floor(w)),oh=Math.max(1,Math.floor(h)),[nw,nh]=dimensions(ow,oh);
    const changed=nw!==maxW||nh!==maxH;
    if(ow===outputW&&oh===outputH&&!changed)return;
    outputW=ow;outputH=oh;maxW=nw;maxH=nh;
    if(pass&&changed)allocate();
    apply();
  }
  function apply() {
    if(!pass||!maxW)return;
    const w=Math.max(1,Math.floor(maxW*scale)),h=Math.max(1,Math.floor(maxH*scale));
    const hw=Math.max(1,Math.ceil(w/2)),hh=Math.max(1,Math.ceil(h/2)),aw=pass.aoRT.width,ah=pass.aoRT.height;
    for(const [rt,rw,rh] of [[pass.sceneRT,w,h],[pass.aoRT,hw,hh],[pass.blurRT,hw,hh]]) {
      rt.viewport.set(0,0,rw,rh);rt.scissor.set(0,0,rw,rh);rt.scissorTest=true;
    }
    for(const name of ['aoMat','blurMat','compMat','copyMat']) {
      const u=pass[name].uniforms;
      u.uUvScale.value.set(w/maxW,h/maxH);u.uAoUvScale.value.set(hw/aw,hh/ah);
      u.uPoolTexel.value.set(1/maxW,1/maxH);u.uAoPoolTexel.value.set(1/aw,1/ah);
    }
    pass.aoMat.uniforms.uFullTexel.value.set(1/w,1/h);
    pass.blurMat.uniforms.uTexel.value.set(1/hw,1/hh);
    pass.compMat.uniforms.uHalfTexel.value.set(1/hw,1/hh);
    pass.compMat.uniforms.uFullTexel.value.set(1/w,1/h);
  }
  function setScale(value) {
    if(!Number.isFinite(value))throw new RangeError('Scale must be finite');
    scale=Math.min(1,Math.max(.01,value));apply();return scale;
  }
  function setCap(value) { validateCap(value);if(value===maxRenderMP)return;maxRenderMP=value;resize(outputW,outputH); }
  function dispose() {
    const previous=registrations;registrations=[];pass=null;targets.length=0;
    release(previous);
  }
  function describe() { return {internalW:pass?.sceneRT.viewport.z??0,internalH:pass?.sceneRT.viewport.w??0,outputW,outputH,maxW,maxH,scale,revision}; }
  return {attach,resize,apply,setScale,setCap,describe,dispose,targets,get scale(){return scale;},get revision(){return revision;}};
}
