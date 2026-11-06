import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';

// A same-state probe of the supplied Git snapshot's default post branch.
// This does not reconstruct an unavailable historical world/main.js checkout.
export function createOffPair(h,basePost,device) {
  if(h.gfx?.profile)throw Error('Off-pair probe requires a flag-off boot');
  const {renderer,scene}=h,gl=renderer.getContext();let composer,pass,final;
  if(device.TIER>=2) {
    Object.assign(basePost.AO,h.post.AO);
    composer=new EffectComposer(renderer);
    pass=new basePost.SceneAOPass(scene,h.camera,{samples:h.post.scenePass.sceneRT.samples,ao:device.GFX.ao,aoSamples:device.GFX.aoSamples});
    composer.addPass(pass);
    if(h.bloomPass)composer.addPass(h.bloomPass);
    final=new basePost.FinalPass();composer.addPass(final);
    composer.setSize(innerWidth,innerHeight);
  }
  function draw(base) {
    const used=new Set(),original=gl.useProgram;
    gl.useProgram=function(program){used.add(program);return original.call(this,program);};
    let bytes;
    try {
      renderer.resetState();
      const camera=h._aerialCam||h.camera;
      {
        if(base&&composer){pass.camera=camera;composer.render();}
        else if(!base&&h.post.composer){h.post.scenePass.camera=camera;h.post.composer.render();}
        else renderer.render(scene,camera);
        const w=renderer.domElement.width,height=renderer.domElement.height;
        bytes=new Uint8Array(w*height*4);gl.readPixels(0,0,w,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      }
    } finally { gl.useProgram=original; }
    let low=255,high=0;
    for(let i=0;i<bytes.length;i+=16){const v=(bytes[i]+bytes[i+1]+bytes[i+2])/3;low=Math.min(low,v);high=Math.max(high,v);}
    if(high-low<8)throw Error(`Blank paired framebuffer: ${low}..${high}`);
    const programs=renderer.info.programs.filter(p=>used.has(p.program)).map(p=>({name:p.name,cacheKey:p.cacheKey,
      sources:gl.getAttachedShaders(p.program).map(s=>({type:gl.getShaderParameter(s,gl.SHADER_TYPE),source:gl.getShaderSource(s)})).sort((a,b)=>b.type-a.type)}));
    return {bytes:Array.from(bytes),programs,range:[low,high]};
  }
  return {
    async capture(){
      const {waitForVisibleSigns}=await import('./x0dfu_state.mjs?residency=1');
      await waitForVisibleSigns(h);
      const before={camera:(h._aerialCam||h.camera).position.toArray(),quaternion:(h._aerialCam||h.camera).quaternion.toArray(),player:h.pState.pos.toArray(),
        reducedMotion:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false,
        atlas:{required:h.world.shopSignAtlas?.stats.required??0,resident:h.world.shopSignAtlas?.stats.resident??0,pending:h.world.shopSignAtlas?.stats.pending??0}};
      const a=draw(true),b=draw(false),aa=draw(true);
      before.imageRange={a:a.range,b:b.range,aa:aa.range};
      return {width:renderer.domElement.width,height:renderer.domElement.height,a,b,aa,pose:before};
    },
    dispose(){
      composer?.dispose();final?.material.dispose();final?.fsQuad.dispose();
      if(pass){for(const key of ['sceneRT','aoRT','blurRT','aoMat','blurMat','compMat','copyMat'])pass[key]?.dispose();pass.quad?.dispose();}
    },
  };
}
