// Keep the existing kits, instance transforms and seasonal shader. Only the
// submission changes: one multi-draw with conservative per-tree culling.
let generation=0;
export function createTreeBatch(options) {
  // Three's UUID allocation must not advance the world builder's seeded RNG.
  const random=Math.random;let state=(0x6d2b79f5+(++generation))>>>0;
  Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  try{return buildTreeBatch(options);}finally{Math.random=random;}
}
function buildTreeBatch({THREE:T,scene,groups,recs,material,depthMaterial,profile}) {
  const sources=groups.filter(g=>g.cast);
  if(!recs.length||!sources.length)return null;
  const vertices=sources.reduce((n,g)=>n+g.mesh.geometry.attributes.position.count,0);
  const indices=sources.reduce((n,g)=>n+(g.mesh.geometry.index?.count||0),0);
  const mesh=new T.BatchedMesh(recs.length,vertices,indices,material);
  mesh.name='trees_near_batch';mesh.castShadow=mesh.receiveShadow=true;
  mesh.customDepthMaterial=depthMaterial;mesh.frustumCulled=false;
  mesh.perObjectFrustumCulled=false;mesh.sortObjects=false;
  mesh.userData.noCull=mesh.userData.noMerge=true;mesh.userData.gfxSys='veg';
  const ids=new Int32Array(recs.length),active=new Uint8Array(recs.length),bounds=new Array(recs.length),kitBounds=new Map();
  const side=Math.ceil(Math.sqrt(recs.length*4)/4)*4,data=new Float32Array(side*side*4);
  const texture=new T.DataTexture(data,side,side,T.RGBAFormat,T.FloatType);
  texture.name='hp-tree-instance-data';texture.needsUpdate=true;
  const matrix=new T.Matrix4(),frustum=new T.Frustum(),projection=new T.Matrix4();
  for(const g of sources){
    const geo=g.mesh.geometry.clone();
    for(const [name,a]of Object.entries(geo.attributes))if(a.isInstancedBufferAttribute)geo.deleteAttribute(name);
    const kit=mesh.addGeometry(geo);geo.computeBoundingBox();
    let pivot=0,height=0,sway=0;
    const p=geo.attributes.aPiv,h=geo.attributes.aHt,s=geo.attributes.aSway;
    for(let i=0;i<geo.attributes.position.count;i++){
      pivot=Math.max(pivot,Math.hypot(p.getX(i),p.getZ(i)));
      height=Math.max(height,Math.abs(h.getX(i)-(h.getX(i)>=1.5?2:0)));
      sway=Math.max(sway,Math.abs(s.getX(i)));
    }
    const b=geo.boundingBox;
    kitBounds.set(g,{radius:Math.hypot(Math.max(Math.abs(b.min.x),Math.abs(b.max.x)),Math.max(Math.abs(b.min.z),Math.abs(b.max.z))),lo:b.min.y,hi:b.max.y,pivot,height,sway});
    for(let i=0;i<recs.length;i++)if(recs[i].kit===g.kitIndex){ids[i]=mesh.addInstance(kit);mesh.setVisibleAt(ids[i],false);}
    geo.dispose();
  }
  function patch(m){
    const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.onBeforeCompile=function(sh,r){
      previous.call(this,sh,r);sh.uniforms.uTreeInstances={value:texture};
      // Batched and legacy variants share the material. Detached kit bakes and
      // OFF shaders continue to use their original attributes and transforms.
      for(const name of ['aInst','aShape','aSeason'])sh.vertexShader=sh.vertexShader.replace('attribute vec4 '+name+';',`#ifdef USE_BATCHING\nvec4 ${name};\n#else\nattribute vec4 ${name};\n#endif`);
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n#ifdef USE_BATCHING\nuniform highp sampler2D uTreeInstances;\nvec3 treeColor;\n#endif');
      sh.vertexShader=sh.vertexShader.replace(/void main\(\)\s*\{/,'void main() {\n#ifdef USE_BATCHING\nint treeOffset=int(getIndirectIndex(gl_DrawID))*4;\nint treeWidth=textureSize(uTreeInstances,0).x;\nivec2 treeCell=ivec2(treeOffset % treeWidth,treeOffset / treeWidth);\naInst=texelFetch(uTreeInstances,treeCell,0);\naShape=texelFetch(uTreeInstances,treeCell+ivec2(1,0),0);\naSeason=texelFetch(uTreeInstances,treeCell+ivec2(2,0),0);\ntreeColor=texelFetch(uTreeInstances,treeCell+ivec2(3,0),0).rgb;\n#endif');
      sh.vertexShader=sh.vertexShader.replaceAll('defined( USE_INSTANCING )','(defined( USE_INSTANCING ) || defined( USE_BATCHING ))')
        .replaceAll('#ifdef USE_INSTANCING\n','#if defined( USE_INSTANCING ) || defined( USE_BATCHING )\n')
        .replaceAll('modelMatrix * instanceMatrix','modelMatrix * treeMatrix');
      sh.vertexShader='#ifdef USE_BATCHING\n#define treeMatrix batchingMatrix\n#else\n#define treeMatrix instanceMatrix\n#endif\n'+sh.vertexShader;
      sh.vertexShader=sh.vertexShader.replace('vColor.xyz *= mix( vec3( 1.0 ), instanceColor.xyz, step( 1.5, aKind ) );','vColor.xyz *= mix( vec3( 1.0 ), instanceColor.xyz, step( 1.5, aKind ) );\n#endif\n#ifdef USE_BATCHING\n  vColor.xyz *= mix( vec3( 1.0 ), treeColor, step( 1.5, aKind ) );');
    };
    m.customProgramCacheKey=()=>key+'|tree-multidraw-v1';m.needsUpdate=true;
  }
  patch(material);patch(depthMaterial);
  const versions=new Map(),valid=[],visible=new Uint8Array(recs.length);let disposed=false;
  function sync(){
    let changed=false;valid.length=0;
    for(const g of sources){
      const m=g.mesh,version=[m.count,m.instanceMatrix.version,g.aInst.version,g.aShape.version,g.aSeason.version,m.instanceColor.version].join(':');
      const update=versions.get(g)!==version;versions.set(g,version);
      // An emptied source group also removes casters from the cached maps.
      if(update)changed=true;
      for(let k=0;k<m.count;k++){
        const i=g.idx[k],id=ids[i];valid.push(i);active[i]=1;
        if(!update&&bounds[i])continue;
        matrix.fromArray(m.instanceMatrix.array,k*16);mesh.setMatrixAt(id,matrix);
        const offset=id*16;data.set(g.aInst.array.subarray(k*4,k*4+4),offset);
        data.set(g.aShape.array.subarray(k*4,k*4+4),offset+4);
        data.set(g.aSeason.array.subarray(k*4,k*4+4),offset+8);
        data.set(m.instanceColor.array.subarray(k*3,k*3+3),offset+12);
        // Enclose the actual shader's crown deformation, lift, squeeze, card
        // pivots and wind. Bounds are deliberately wider than the alpha cards.
        const b=kitBounds.get(g),shape=g.aShape.array.subarray(k*4,k*4+4),amp=Math.floor(g.aInst.array[k*4+1]*.5)/32;
        let radius=(b.radius+(b.radius+b.pivot)*amp*1.12)*Math.max(1,Math.abs(shape[1]));
        radius+=(shape[1]<=0?radius:b.height)*Math.hypot(shape[2],shape[3])+b.sway*4;
        const vertical=(b.radius+b.pivot)*amp*.32+b.sway*4,lift=shape[0]*b.height;
        const lo=b.lo-vertical+Math.min(0,lift),hi=b.hi+vertical+Math.max(0,lift);
        bounds[i]=new T.Sphere(new T.Vector3(0,(hi+lo)/2,0),Math.hypot(radius,(hi-lo)/2)).applyMatrix4(matrix);
        changed=true;
      }
      // These groups retain the owner's LOD/season copies; their exact kits
      // and instances are now submitted by the batch instead.
      m.visible=false;m.castShadow=false;
    }
    if(changed){texture.needsUpdate=true;mesh.userData.gfxShadowRevision=(mesh.userData.gfxShadowRevision||0)+1;}
  }
  function update(camera,renderer){
    if(disposed)return;
    // Preserve the existing instanced path on drivers without multi-draw;
    // emulating one draw per tree would exceed the original submission cost.
    if(renderer?.extensions&&!renderer.extensions.has('WEBGL_multi_draw')){
      mesh.visible=false;
      for(const g of sources){g.mesh.visible=g.mesh.count>0;g.mesh.castShadow=g.cast;}
      return;
    }
    active.fill(0);sync();projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(projection);
    let count=0;
    for(let i=0;i<recs.length;i++){
      const on=!!active[i]&&frustum.intersectsSphere(bounds[i]);
      if(+on!==visible[i]){mesh.setVisibleAt(ids[i],on);visible[i]=+on;}
      if(on)count++;
    }
    mesh.count=count;mesh.visible=valid.length>0;
  }
  const shadowLimit=({T3:48,T2:12,T2M:8})[profile]||0;
  const shadowRosters=new WeakMap(),shadowRanks=new Float64Array(recs.length);
  mesh.userData.gfxPackedDepth=({proxy,camera,viewCamera})=>{
    // The proxy owns visibility and draw commands. It must never change the
    // source batch's instance metadata or its main-camera canopy coverage.
    const source=mesh._instanceInfo;
    if(proxy._instanceInfo===source)proxy._instanceInfo=source.map(v=>({...v,visible:false}));
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(projection);
    const candidates=valid.filter(i=>frustum.intersectsSphere(bounds[i]));
    let rosters,retained;
    if(profile==='T3'){
      // Each cascade/proxy retains near ties until a newcomer is 12 m closer.
      // Keep that history separate from both other cascades and canopy culling.
      rosters=shadowRosters.get(camera);
      if(!rosters){rosters=new WeakMap();shadowRosters.set(camera,rosters);}
      retained=rosters.get(proxy);
    }
    for(const i of candidates){
      const distance=bounds[i].center.distanceToSquared(viewCamera.position);
      shadowRanks[i]=profile==='T3'?Math.sqrt(distance)-(retained?.has(i)?12:0):distance;
    }
    candidates.sort((a,b)=>shadowRanks[a]-shadowRanks[b]||a-b);
    const selected=candidates.slice(0,shadowLimit).sort((a,b)=>a-b);
    if(rosters)rosters.set(proxy,new Set(selected));
    for(const info of proxy._instanceInfo)info.visible=false;
    for(const i of selected)proxy._instanceInfo[ids[i]].visible=true;
    proxy._visibilityChanged=true;proxy.count=Math.min(shadowLimit,candidates.length);
  };
  scene.add(mesh);
  return {mesh,texture,update,stats:()=>({instances:mesh.count,assigned:valid.length,shadowLimit}),dispose(){
    if(disposed)return;disposed=true;mesh.removeFromParent();mesh.dispose();texture.dispose();
    for(const g of sources){g.mesh.visible=g.mesh.count>0;g.mesh.castShadow=g.cast;}
  }};
}
