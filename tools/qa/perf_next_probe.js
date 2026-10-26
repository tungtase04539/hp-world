import {updateActorBatch} from '../../js/npc4_batch.js';

// Synchronous A/B on one scene: no population/AI/rAF update between images.
// Render hooks also read performance.now (tree wind, fades), so pin it for pixels.
export function probeActorBatches(h) {
  const r=h.renderer,gl=r.getContext(),nativeNow=performance.now.bind(performance);
  const descriptor=Object.getOwnPropertyDescriptor(performance,'now'),stamp=nativeNow();
  const render=()=>{if(h.post.composer)h.post.composer.render();else r.render(h.scene,h.camera);};
  const read=()=>{const bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes);return bytes;};
  const diff=(a,b)=>{let changedChannels=0,maxDelta=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);if(d)changedChannels++;maxDelta=Math.max(maxDelta,d);}return {changedChannels,maxDelta};};
  const empty=[],batches=[];
  h.scene.traverse(o=>{
    if(!o.isInstancedMesh)return;
    if(o.count===0&&o.visible&&/^(traffic_|npc4_)/.test(o.name))empty.push(o);
    if(/^npc4_(mid|impostor|riders_far|traffic_walk_mid|traffic_walk_far)$/.test(o.name)){
      const attributes={};for(const [key,value]of Object.entries(o.geometry.attributes))if(/^a(Shirt|Opt|Phase|Walk|Npc)/.test(key))attributes[key]=value;
      batches.push({mesh:o,attributes,visible:o.visible});
    }
  });
  const bufferSubData=gl.bufferSubData,bufferData=gl.bufferData;
  let bytes=0,calls=0;
  gl.bufferSubData=function(...args){const array=args[2];bytes+=args[4]!==undefined?args[4]*(array.BYTES_PER_ELEMENT||1):array.byteLength;calls++;return bufferSubData.apply(this,args);};
  gl.bufferData=function(...args){bytes+=typeof args[1]==='number'?args[1]:args[1].byteLength;calls++;return bufferData.apply(this,args);};
  const allAttributes=({mesh,attributes})=>[mesh.instanceMatrix,mesh.instanceColor,...Object.values(attributes)].filter(Boolean);
  try{
    Object.defineProperty(performance,'now',{configurable:true,value:()=>stamp});
    // Warm the render hooks and both composer targets before comparison.
    render();render();
    for(const batch of batches)for(const at of allAttributes(batch)){at.clearUpdateRanges();at.needsUpdate=true;}
    bytes=0;calls=0;render();const fullBytes=bytes,fullCalls=calls,before=read(),pngBefore=r.domElement.toDataURL('image/png');
    render();const control=read(),controlDiff=diff(before,control);
    for(const batch of batches)updateActorBatch(batch.mesh,batch.mesh.count,batch.attributes);
    bytes=0;calls=0;render();const prefixBytes=bytes,prefixCalls=calls,prefixImage=read(),prefixOnly=diff(before,prefixImage),pngPrefix=r.domElement.toDataURL('image/png');
    for(const mesh of empty)mesh.visible=false;
    render();const after=read(),pngAfter=r.domElement.toDataURL('image/png');
    const emptyVisibilityDiff=diff(before,after),a=[],b=[];
    for(const mesh of empty)mesh.visible=true;
    for(let i=0;i<20;i++)for(const optimized of (i%2?[true,false]:[false,true])){
      for(const batch of batches){
        batch.mesh.visible=batch.visible;
        if(optimized)updateActorBatch(batch.mesh,batch.mesh.count,batch.attributes);
        else{batch.mesh.visible=batch.visible;for(const at of allAttributes(batch)){at.clearUpdateRanges();at.needsUpdate=true;}}
      }
      const t=nativeNow();render();(optimized?b:a).push(nativeNow()-t);
    }
    a.sort((x,y)=>x-y);b.sort((x,y)=>x-y);
    return {...prefixOnly,controlDiff,prefixOnly,emptyVisibilityDiff,fullBytes,prefixBytes,fullCalls,prefixCalls,beforeCpuMs:a[10],afterCpuMs:b[10],
      empty:empty.map(o=>o.name),batches:batches.map(({mesh})=>({name:mesh.name,count:mesh.count,capacity:mesh.instanceMatrix.count})),pngBefore,pngAfter:pngPrefix};
  }finally{
    gl.bufferSubData=bufferSubData;gl.bufferData=bufferData;
    for(const mesh of empty)mesh.visible=true;
    for(const batch of batches)batch.mesh.visible=batch.visible;
    if(descriptor)Object.defineProperty(performance,'now',descriptor);else delete performance.now;
  }
}
