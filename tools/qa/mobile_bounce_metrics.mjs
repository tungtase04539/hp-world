// Installed before any renderer. Allocation estimates, not vendor VRAM telemetry.
export function installMemoryProbe() {
  const state=window.__mb={textureBytes:0,bufferBytes:0,renderbufferBytes:0,peakGpuBytes:0,peakHeapBytes:0,
    contexts:0,images:{},events:[],errors:[],unhandled:[],peakDom:0};
  const peak=()=>state.peakGpuBytes=Math.max(state.peakGpuBytes,state.textureBytes+state.bufferBytes+state.renderbufferBytes);
  const imageLoad=e=>{const n=e.target;if(n instanceof HTMLImageElement&&n.naturalWidth)state.images[n.currentSrc||n.src]={width:n.naturalWidth,height:n.naturalHeight,bytes:n.naturalWidth*n.naturalHeight*4};};
  document.addEventListener('load',imageLoad,true);
  window.addEventListener('unhandledrejection',e=>state.unhandled.push(String(e.reason?.message||e.reason)));
  window.addEventListener('error',e=>{if(e.message)state.errors.push(e.message);});
  for(const type of ['hp3d:boot-ready','hp3d:world-started','phocang:entered']){
    (type==='phocang:entered'?document:window).addEventListener(type,()=>state.events.push({type,at:performance.now()}));
  }
  setInterval(()=>{state.peakHeapBytes=Math.max(state.peakHeapBytes,performance.memory?.usedJSHeapSize||0);},100);
  const original=HTMLCanvasElement.prototype.getContext,wrapped=new WeakSet();
  HTMLCanvasElement.prototype.getContext=function(...args){
    const gl=original.apply(this,args);
    if(!gl||!/^webgl/.test(args[0])||wrapped.has(gl))return gl;
    wrapped.add(gl);state.contexts++;
    let unit=0,boundRb=null;const boundTex=new Map(),textures=new Map(),boundBuffers=new Map(),buffers=new Map(),renderbuffers=new Map();
    const hook=(name,fn)=>{if(!gl[name])return;const native=gl[name];gl[name]=function(...a){const r=native.apply(this,a);fn(a,r);return r;};};
    const binding=t=>unit+':'+(t>=34069&&t<=34074?34067:t);
    const bytesPerPixel=(format,type,internal)=>{
      if([32854,32855,36194,33189].includes(internal)||[33635,32819,32820].includes(type))return 2;
      if([33190,33191,35056,36012,32856,35907].includes(internal)||[34042,33640,35899].includes(type))return 4;
      if(internal===34842)return 8;if(internal===34836)return 16;
      const channels=({6403:1,6406:1,6407:3,6408:4,6409:1,6410:2,33319:2,6402:1,6401:1})[format]||4;
      const size=({5121:1,5120:1,5122:2,5123:2,5131:2,36193:2,5124:4,5125:4,5126:4})[type]||1;
      return channels*size;
    };
    const put=(target,level,width,height,depth,bpp,exact)=>{
      const texture=boundTex.get(binding(target));if(!texture)return;
      let entry=textures.get(texture);if(!entry){entry=new Map();textures.set(texture,entry);}
      const key=target+':'+level,old=entry.get(key)?.bytes||0,bytes=exact??Math.max(1,width)*Math.max(1,height)*Math.max(1,depth)*bpp;
      entry.set(key,{width,height,depth,bpp,bytes,target,level});state.textureBytes+=bytes-old;peak();
    };
    hook('activeTexture',a=>unit=a[0]-33984);
    hook('bindTexture',a=>boundTex.set(binding(a[0]),a[1]));
    hook('texImage2D',a=>{
      const source=a[5];
      if(a.length>=9)put(a[0],a[1],a[3],a[4],1,bytesPerPixel(a[6],a[7],a[2]));
      else put(a[0],a[1],source?.videoWidth||source?.naturalWidth||source?.width||1,source?.videoHeight||source?.naturalHeight||source?.height||1,1,bytesPerPixel(a[3],a[4],a[2]));
    });
    hook('texImage3D',a=>put(a[0],a[1],a[3],a[4],a[5],bytesPerPixel(a[7],a[8],a[2])));
    hook('texStorage2D',a=>{for(let l=0;l<a[1];l++)for(let f=0;f<(a[0]===34067?6:1);f++)put(a[0]===34067?34069+f:a[0],l,Math.max(1,a[3]>>l),Math.max(1,a[4]>>l),1,bytesPerPixel(6408,5121,a[2]));});
    hook('texStorage3D',a=>{for(let l=0;l<a[1];l++)put(a[0],l,Math.max(1,a[3]>>l),Math.max(1,a[4]>>l),a[0]===35866?a[5]:Math.max(1,a[5]>>l),bytesPerPixel(6408,5121,a[2]));});
    hook('compressedTexImage2D',a=>put(a[0],a[1],a[3],a[4],1,0,typeof a[6]==='number'?a[6]:(a[6]?.byteLength||0)));
    hook('generateMipmap',a=>{
      const entry=textures.get(boundTex.get(binding(a[0])));if(!entry)return;
      for(const image of [...entry.values()].filter(v=>v.level===0)){
        for(let l=1;l<=Math.floor(Math.log2(Math.max(image.width,image.height)));l++)put(image.target,l,Math.max(1,image.width>>l),Math.max(1,image.height>>l),image.depth,image.bpp);
      }
    });
    hook('deleteTexture',a=>{const entry=textures.get(a[0]);if(entry)for(const v of entry.values())state.textureBytes-=v.bytes;textures.delete(a[0]);});
    hook('bindBuffer',a=>boundBuffers.set(a[0],a[1]));
    hook('bufferData',a=>{const b=boundBuffers.get(a[0]);if(!b)return;const bytes=typeof a[1]==='number'?a[1]:(a[3]!==undefined?(a[4]||a[1].length-a[3])*a[1].BYTES_PER_ELEMENT:a[1]?.byteLength||0);state.bufferBytes+=bytes-(buffers.get(b)||0);buffers.set(b,bytes);peak();});
    hook('deleteBuffer',a=>{state.bufferBytes-=buffers.get(a[0])||0;buffers.delete(a[0]);});
    hook('bindRenderbuffer',a=>boundRb=a[1]);
    const rb=(samples,internal,w,h)=>{if(!boundRb)return;const bytes=w*h*samples*bytesPerPixel(6408,5121,internal);state.renderbufferBytes+=bytes-(renderbuffers.get(boundRb)||0);renderbuffers.set(boundRb,bytes);peak();};
    hook('renderbufferStorage',a=>rb(1,a[1],a[2],a[3]));
    hook('renderbufferStorageMultisample',a=>rb(a[1],a[2],a[3],a[4]));
    hook('deleteRenderbuffer',a=>{state.renderbufferBytes-=renderbuffers.get(a[0])||0;renderbuffers.delete(a[0]);});
    this.addEventListener('webglcontextlost',()=>{
      for(const entry of textures.values())for(const v of entry.values())state.textureBytes-=v.bytes;
      for(const bytes of buffers.values())state.bufferBytes-=bytes;
      for(const bytes of renderbuffers.values())state.renderbufferBytes-=bytes;
      textures.clear();buffers.clear();renderbuffers.clear();state.contexts--;
    });
    this.addEventListener('webglcontextrestored',()=>state.contexts++);
    return gl;
  };
}

export function sampleMemory() {
  const hp=window.__hp,probe=window.__mb,images=[...document.images].map(n=>({src:n.currentSrc||n.getAttribute('src')||'',width:n.naturalWidth,height:n.naturalHeight,hidden:!!n.closest('[hidden],.hidden,[inert]'),bytes:n.naturalWidth*n.naturalHeight*4}));
  const cssImages=[];
  for(const node of document.querySelectorAll('*')){const bg=getComputedStyle(node).backgroundImage;if(bg.includes('url('))cssImages.push({tag:node.tagName,id:node.id,background:bg});}
  const arrays=new Set(),geometries=new Set();
  hp?.scene.traverse(o=>{const g=o.geometry;if(!g||geometries.has(g))return;geometries.add(g);for(const a of Object.values(g.attributes))if(a.array)arrays.add(a.array.buffer);if(g.index?.array)arrays.add(g.index.array.buffer);});
  const session={};for(let i=0;i<sessionStorage.length;i++){const key=sessionStorage.key(i);if(/^hp3d\.(boot|navIntent)/.test(key))session[key]=sessionStorage.getItem(key);}
  return {at:performance.now(),tier:hp?.tier,gpu:hp?.gpu,heapBytes:performance.memory?.usedJSHeapSize||null,domNodes:document.getElementsByTagName('*').length,
    renderer:hp?{...hp.renderer.info.memory}:null,geometryArrayBytes:[...arrays].reduce((s,b)=>s+b.byteLength,0),sceneGeometries:geometries.size,
    allocation:probe?{textureBytes:probe.textureBytes,bufferBytes:probe.bufferBytes,renderbufferBytes:probe.renderbufferBytes,peakGpuBytes:probe.peakGpuBytes,peakHeapBytes:probe.peakHeapBytes,liveWebglContexts:probe.contexts}:null,
    images,uniqueDomImageBytes:[...new Map(images.filter(i=>i.width).map(i=>[i.src,i.bytes])).values()].reduce((a,b)=>a+b,0),
    decodedCacheUpperBound:probe?Object.values(probe.images).reduce((n,i)=>n+i.bytes,0):null,decodedResources:probe?.images,cssImages,
    canvases:[...document.querySelectorAll('canvas')].map(n=>({id:n.id,width:n.width,height:n.height})),session};
}
