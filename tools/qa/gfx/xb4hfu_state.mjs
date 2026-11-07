/** Browser-side fingerprints for locating parity differences, never runtime. */
export function sceneState(h) {
  const digest=array=>{
    if(!array)return null;
    const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);let hash=2166136261;
    for(const byte of bytes)hash=Math.imul(hash^byte,16777619)>>>0;
    return {bytes:bytes.length,fnv32:hash.toString(16).padStart(8,'0')};
  };
  const geometries=new Map(),textures=new Map(),rows=[],lights=[];
  const texture=(t,rt)=>{
    if(!t?.isTexture)return null;
    if(!textures.has(t)){
      const image=t.image;let pixels=null,error=null;
      try{
        if(image?.getContext)pixels=digest(image.getContext('2d').getImageData(0,0,image.width,image.height).data);
        else if(ArrayBuffer.isView(image?.data))pixels=digest(image.data);
        else if(rt?.texture===t&&t.type===1009){const bytes=new Uint8Array(rt.width*rt.height*4);h.renderer.readRenderTargetPixels(rt,0,0,rt.width,rt.height,bytes);pixels=digest(bytes);}
      }catch(e){error=e.message;}
      textures.set(t,{name:t.name,width:image?.width,height:image?.height,pixels,error});
    }
    return textures.get(t);
  };
  h.scene.updateMatrixWorld(true);
  h.scene.traverse(o=>{
    if(o.isLight)lights.push({name:o.name,type:o.type,color:o.color.toArray(),intensity:o.intensity,position:o.position.toArray(),target:o.target?.position.toArray(),shadow:o.shadow?{bias:o.shadow.bias,normalBias:o.shadow.normalBias,matrix:o.shadow.matrix.toArray()}:null});
    if(!o.isMesh)return;
    const g=o.geometry;
    if(!geometries.has(g))geometries.set(g,{type:g.type,index:digest(g.index?.array),attributes:Object.fromEntries(Object.entries(g.attributes).map(([k,a])=>[k,digest(a.array??a.data?.array)]))});
    let tag=o.name;for(let p=o.parent;p&&p!==h.scene;p=p.parent)tag=(p.name||p.type)+'/'+tag;
    const materials=[o.material].flat().map(m=>({name:m.name,type:m.type,key:m.customProgramCacheKey(),color:m.color?.toArray(),maps:Object.fromEntries(['map','alphaMap','normalMap','bumpMap','emissiveMap'].map(k=>[k,texture(m[k],m.userData?.rt)]))}));
    rows.push({tag,world:o.matrixWorld.toArray(),visible:o.visible,geometry:geometries.get(g),instances:o.isInstancedMesh?{count:o.count,matrix:digest(o.instanceMatrix.array)}:null,materials});
  });
  return {rows,lights,treeUniforms:Object.fromEntries(Object.entries(h.world.trees?.uniforms??{}).filter(([,u])=>typeof u.value==='number').map(([k,u])=>[k,u.value])),rng:globalThis.__xb4hRng};
}
