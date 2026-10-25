import * as THREE from 'three';
import {withBuildRandom} from './spatial_cull.js';

// D13 opt-in probe, deliberately not enabled in the demo. Queries never block
// the CPU and never read results until QUERY_RESULT_AVAILABLE. No texture readback.
export function installOcclusionProbe(scene, renderer, groundHeight = () => 0) {
  const requested = new URLSearchParams(globalThis.location?.search || '').get('d13occ') === '1';
  const gl=renderer.getContext();
  const stats={requested,supported:!!renderer.capabilities.isWebGL2,enabled:false,candidates:0,queries:0,hidden:0,invalidations:0};
  if (!requested || !stats.supported) return {stats:()=>({...stats}),dispose(){}};
  return withBuildRandom(()=>{
  const queryScene=new THREE.Scene(),geo=new THREE.BoxGeometry(1,1,1);
  const mat=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:true,side:THREE.DoubleSide});
  const entries=[],v=new THREE.Vector3(),box=new THREE.Box3(),frustum=new THREE.Frustum(),pm=new THREE.Matrix4();
  scene.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||o.matrixAutoUpdate||!/^d13_cell_/.test(o.name))return;
    box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).expandByScalar(0.5);
    const proxy=new THREE.Mesh(geo,mat);proxy.position.copy(box.getCenter(v));proxy.scale.copy(box.getSize(v));proxy.updateMatrixWorld(true);proxy.frustumCulled=false;proxy.visible=false;queryScene.add(proxy);
    const e={o,proxy,box:box.clone(),q:null,key:'',hidden:false,zero:0,range:null};entries.push(e);
    const before=o.onBeforeRender,after=o.onAfterRender;
    e.before=before;e.after=after;
    o.onBeforeRender=function(...args){before.apply(this,args);if(e.hidden&&args[2]===activeCamera){e.range={...this.geometry.drawRange};this.geometry.setDrawRange(0,0);}};
    o.onAfterRender=function(...args){if(e.range){this.geometry.setDrawRange(e.range.start,e.range.count);e.range=null;}after.apply(this,args);};
    // Three's shadow renderer uses onBeforeShadow/onAfterShadow, not these
    // callbacks. Draw ranges are restored before the next shadow pass.
    proxy.onBeforeRender=()=>{gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE,e.q);};
    proxy.onAfterRender=()=>{gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);};
  });
  stats.candidates=entries.length;
  let activeCamera=null,lastKey='',disposed=false;
  const prevBefore=scene.onBeforeRender,prevAfter=scene.onAfterRender;
  const signature=c=>[...c.matrixWorld.elements,...c.projectionMatrix.elements,renderer.domElement.width,renderer.domElement.height].join(',');
  scene.onBeforeRender=function(r,s,c,...rest){
    prevBefore.call(this,r,s,c,...rest);activeCamera=c;
    stats.enabled=!c.isOrthographicCamera&&c.position.y-groundHeight(c.position.x,c.position.z)<80;
    // Motion invalidates pending visibility immediately, before this main pass.
    // A moving opaque object may have provided depth in the prior frame. Keep
    // everything if the scene has active dynamic roots; correctness takes priority.
    let moving=false;scene.traverse(o=>{if(o.visible&&(o.userData.dyn||o.isSkinnedMesh||o.isMesh&&o.matrixAutoUpdate||o.isInstancedMesh&&o.userData.noCull))moving=true;});
    if(moving)stats.enabled=false;
    const key=signature(c);if(key!==lastKey){lastKey=key;stats.invalidations++;for(const e of entries){e.hidden=false;e.zero=0;}}
    stats.hidden=0;
    for(const e of entries){
      if(e.q&&gl.getQueryParameter(e.q,gl.QUERY_RESULT_AVAILABLE)){
        const visible=!!gl.getQueryParameter(e.q,gl.QUERY_RESULT);gl.deleteQuery(e.q);e.q=null;
        if(stats.enabled&&e.key===key){e.zero=visible?0:e.zero+1;e.hidden=e.zero>=2;}else{e.zero=0;e.hidden=false;}
      }
      if(!stats.enabled){e.hidden=false;e.zero=0;}if(e.hidden)stats.hidden++;
    }
  };
  scene.onAfterRender=function(r,s,c){
    prevAfter.call(this,r,s,c);if(!stats.enabled||disposed)return;
    pm.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);frustum.setFromProjectionMatrix(pm);
    let n=0;
    for(const e of entries){
      e.proxy.visible=false;
      if(e.q||n>=64||e.box.containsPoint(c.position)||!frustum.intersectsBox(e.box))continue;
      // A box crossing the near plane is visible conservatively.
      const sphere=e.box.getBoundingSphere(new THREE.Sphere());
      if(c.position.distanceTo(sphere.center)<=sphere.radius+c.near)continue;
      e.q=gl.createQuery();if(!e.q)continue;e.key=lastKey;e.proxy.visible=true;n++;
    }
    if(!n)return;
    const clear=r.autoClear,shadows=r.shadowMap.enabled,reset=r.info.autoReset;
    try{r.autoClear=false;r.shadowMap.enabled=false;r.info.autoReset=false;r.render(queryScene,c);stats.queries+=n;}
    finally{r.autoClear=clear;r.shadowMap.enabled=shadows;r.info.autoReset=reset;}
  };
  const contextLost=()=>{for(const e of entries){e.q=null;e.hidden=false;e.zero=0;}lastKey='';};
  renderer.domElement.addEventListener('webglcontextlost',contextLost);
  return {stats:()=>({...stats}),dispose(){disposed=true;scene.onBeforeRender=prevBefore;scene.onAfterRender=prevAfter;for(const e of entries){if(e.q)gl.deleteQuery(e.q);e.o.onBeforeRender=e.before;e.o.onAfterRender=e.after;}renderer.domElement.removeEventListener('webglcontextlost',contextLost);geo.dispose();mat.dispose();}};
  });
}
