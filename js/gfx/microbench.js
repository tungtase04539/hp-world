import * as THREE from 'three';

export const BENCH_VERSION = 1;
export const BENCH_KEY = 'hp3d.gfx.mbench.v1';
export function readBenchCache(storage, { gpu, v=BENCH_VERSION } = {}) {
  try {
    const row=JSON.parse(storage.getItem(BENCH_KEY));
    return row?.v===v && row.gpu===gpu && Number.isFinite(row.score) && row.score>=0 && Number.isFinite(row.at) ? row : null;
  } catch { return null; }
}
export function writeBenchCache(storage, row) {
  try { storage.setItem(BENCH_KEY,JSON.stringify(row)); return true; } catch { return false; }
}
export function benchCounts(renderer) {
  return { programs:renderer.info.programs?.length ?? 0, textures:renderer.info.memory.textures, geometries:renderer.info.memory.geometries };
}
export function microbenchMaterials() {
  return {
    fill:new THREE.ShaderMaterial({name:'X0d.microbench.fill',depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 p; void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 p; void main(){vec3 v=vec3(p,.37);
        for(int i=0;i<24;i++){v=sin(v.yzx*1.13+vec3(.21,.37,.53))+cos(v.zxy*.73);}
        gl_FragColor=vec4(v*.2+.5,1.);}`}),
    city:new THREE.MeshLambertMaterial({name:'X0d.microbench.city',color:0xb8a789}),
  };
}

/** Synchronous GL work has a deadline at every submission/readback boundary.
 * Software is deliberately aborted before submission: it cannot calibrate a phone.
 * A driver-stalled synchronous call cannot be preempted by JavaScript; elapsed
 * wall time is recorded rather than relabelled as a successful bounded result.
 */
export function runMicrobench({ renderer, gpu='', screen='', storage, now=()=>performance.now(), at=Date.now,
  software=false, maxMs=400 } = {}) {
  const cached=readBenchCache(storage,{gpu});
  if(cached) {
    const before=benchCounts(renderer),after=benchCounts(renderer);
    return { ...cached, cached:true, elapsedMs:0, before, after,
      clean:Object.keys(before).every(k=>before[k]===after[k]) };
  }
  const start=now(), before=benchCounts(renderer);
  let reps=0, aborted=null, target, geometry, fillGeometry, mats, previous, fillScene, cityScene, boxes;
  const expired=()=>now()-start>=maxMs;
  try {
    if(software) { aborted='time'; }
    else {
      previous=renderer.getRenderTarget();
      target=new THREE.WebGLRenderTarget(512,512,{depthBuffer:true});
      mats=microbenchMaterials();fillGeometry=new THREE.PlaneGeometry(2,2);geometry=new THREE.BoxGeometry(.6,1,.6);
      fillScene=new THREE.Scene();fillScene.add(new THREE.Mesh(fillGeometry,mats.fill));
      cityScene=new THREE.Scene();boxes=new THREE.InstancedMesh(geometry,mats.city,1536);const matrix=new THREE.Matrix4();
      for(let i=0;i<1536;i++){
        const h=.3+(i*17%29)/12;
        matrix.makeScale(1,h,1);matrix.setPosition((i%48)-24,h*.5,Math.floor(i/48)-16);boxes.setMatrixAt(i,matrix);
      }
      boxes.instanceMatrix.needsUpdate=true;cityScene.add(boxes,new THREE.HemisphereLight(0xe1edff,0x51483c,1));
      const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(10,20,7);cityScene.add(sun);
      const camera=new THREE.PerspectiveCamera(60,1,.1,150);camera.position.set(24,30,32);camera.lookAt(0,0,0);
      const flat=new THREE.Camera(), px=new Uint8Array(4);
      const sync=()=>renderer.readRenderTargetPixels(target,0,0,1,1,px);
      while(reps<8 && !expired()) {
        renderer.setRenderTarget(target);renderer.render(fillScene,flat);sync();
        if(expired()){aborted='time';break;}
        renderer.render(cityScene,camera);sync();reps++;
      }
      // A result reaching the cap is an abort, never evidence for promotion.
      if(expired())aborted='time';
    }
  } catch(error) { aborted='error'; }
  finally {
    if(previous!==undefined)renderer.setRenderTarget(previous);
    boxes?.dispose();
    target?.dispose();geometry?.dispose();fillGeometry?.dispose();mats?.fill.dispose();mats?.city.dispose();
  }
  const elapsedMs=Math.max(0,now()-start), score=aborted ? 0 : reps*1000/Math.max(1,elapsedMs)/100;
  const row={v:BENCH_VERSION,gpu,screen,score,at:at(),...(aborted?{aborted}:{})};
  const saved=writeBenchCache(storage,row),after=benchCounts(renderer);
  return {...row,elapsedMs,repetitions:reps,cached:false,saved,before,after,clean:Object.keys(before).every(k=>before[k]===after[k])};
}
