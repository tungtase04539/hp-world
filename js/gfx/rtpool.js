import { Vector2 } from 'three';

/** Owns the allocation policy of SceneAOPass's three existing targets. Scale
 * changes edit rectangles/uniforms only. The composer remains at output size. */
export function createRTPool({ maxRenderMP=.9, onMaterials } = {}) {
  let pass=null,outputW=1,outputH=1,maxW=0,maxH=0,scale=1,revision=0;
  const targets=[];
  function attach(value, shaders={}) {
    pass=value;targets.push(pass.sceneRT,pass.aoRT,pass.blurRT);
    for(const [name,key] of [['aoMat','ao'],['blurMat','blur'],['compMat','comp'],['copyMat','copy']]) {
      const mat=pass[name];mat.name=`X0d.dynres.${key}`;
      if(shaders[key])mat.fragmentShader=shaders[key];
      Object.assign(mat.uniforms,{
        uUvScale:{value:new Vector2(1,1)},uAoUvScale:{value:new Vector2(1,1)},
        uPoolTexel:{value:new Vector2(1,1)},uAoPoolTexel:{value:new Vector2(1,1)},
      });
      onMaterials?.(mat,key);
    }
  }
  function resize(w,h) {
    outputW=Math.max(1,Math.floor(w));outputH=Math.max(1,Math.floor(h));
    const cap=Math.min(1,Math.sqrt(maxRenderMP*1e6/(outputW*outputH)));
    const nw=Math.max(1,Math.floor(outputW*cap)),nh=Math.max(1,Math.floor(outputH*cap));
    if(pass&&(nw!==maxW||nh!==maxH)) {
      maxW=nw;maxH=nh;
      pass.sceneRT.setSize(maxW,maxH);
      const hw=Math.max(1,Math.ceil(maxW/2)),hh=Math.max(1,Math.ceil(maxH/2));
      pass.aoRT.setSize(hw,hh);pass.blurRT.setSize(hw,hh);revision++;
    }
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
  function setScale(value) { scale=Math.min(1,Math.max(.01,value));apply();return scale; }
  function setCap(value) { if(value===maxRenderMP)return;maxRenderMP=value;resize(outputW,outputH); }
  function describe() { return {internalW:pass?.sceneRT.viewport.z??0,internalH:pass?.sceneRT.viewport.w??0,outputW,outputH,maxW,maxH,scale,revision}; }
  return {attach,resize,apply,setScale,setCap,describe,targets,get scale(){return scale;},get revision(){return revision;}};
}
