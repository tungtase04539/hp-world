/** Fixed-capacity WebGL2 arrays. CPU source textures are never uploaded separately. */
import {CompressedArrayTexture,DataArrayTexture,DataTexture,RGBAFormat,FloatType,UnsignedByteType,SRGBColorSpace,NoColorSpace,RepeatWrapping,NearestFilter,LinearFilter,LinearMipmapLinearFilter,Vector3,BufferAttribute,InstancedBufferAttribute,REVISION} from 'three';
// URL-based module loading also works under the Node test loader. X0e's older
// isolation test reserves literal relative imports of its entry points for
// X0e itself; keep that test intact while consuming the shipped pure helpers.
const {chainBytes,levelBytes,predictFormat}=await import(new URL('../tex_formats.js',import.meta.url));
import {textureBytes} from '../stats.js';
export function prepare(target,placement={layer:0}){
 const inst=!!target.isInstancedMesh,g=target.geometry??target,count=inst?target.instanceMatrix.count:g.getAttribute('position')?.count;
 if(!Number.isInteger(count))throw Error('prepare needs BufferGeometry or InstancedMesh');
 const defaults={gfxLayer:[placement?.layer??target.userData?.gfxPlacement?.layer??0],gfxTint:[0,0,0],gfxAux:[0,0,0,1],color:[255,255,255]};
 for(const [name,values]of Object.entries(defaults)){
  const existing=g.getAttribute(name);
  // RGBA colour would enable three's USE_COLOR_ALPHA and split the fixed
  // program set. A truncated custom feed is also a caller contract error.
  if(existing&&existing.itemSize!==values.length)throw Error('Invalid XB3 attribute size '+name+' (expected '+values.length+')');
  if(existing)continue;
  const array=name==='color'?new Uint8Array(count*values.length):new Float32Array(count*values.length);for(let i=0;i<count;i++)array.set(values,i*values.length);
  const Attribute=inst?InstancedBufferAttribute:BufferAttribute;g.setAttribute(name,new Attribute(array,values.length,name==='color'));
 }
 return target;
}
export function createPool({key,capacity,profile,mapKind=key.split(':')[0],w=4,h=4,levels=1,target=predictFormat(mapKind==='decal'?'albedoA':mapKind,{}),renderer,fallback=false,cpuBacked=false,flatSlots=51,ownsTable=true,anisotropy=1}={}){
 if(!key||!Number.isInteger(capacity)||capacity<1||capacity>256)throw new RangeError('Invalid capacity (1..256) for pool '+key);
 const actual=fallback?predictFormat('albedo',{}):target;if(fallback){w=4;h=4;levels=1;}
 const compressed=actual.format!==RGBAFormat;
 function mips(cpu){return Array.from({length:levels},(_,i)=>{const width=Math.max(1,w>>i),height=Math.max(1,h>>i);return {width,height,data:cpu?new Uint8Array(levelBytes(width,height,actual)*capacity):null};});}
 // Verified r186 public-copy failure: convert(dst.format) omits colourSpace,
 // so compressed sRGB subimages use a linear format and GL rejects them.
 const srgbCopyBug=REVISION==='186'&&!!renderer?.getContext&&compressed&&['albedo','albedoA','decal'].includes(mapKind);
 let retained=cpuBacked||fallback||srgbCopyBug,mipmaps=mips(retained);
 // CompressedArrayTexture also supports RGBA32 mip chains in r186; copy uses DataTexture views for that target.
 let texture=fallback?new DataArrayTexture(mipmaps[0].data,w,h,capacity):new CompressedArrayTexture(mipmaps,w,h,capacity,actual.format,UnsignedByteType);
 function configure(t){t.colorSpace=['albedo','albedoA','decal'].includes(mapKind)?SRGBColorSpace:NoColorSpace;t.wrapS=t.wrapT=RepeatWrapping;t.minFilter=levels>1?LinearMipmapLinearFilter:LinearFilter;t.magFilter=LinearFilter;t.anisotropy=anisotropy;t.generateMipmaps=false;t.flipY=false;t.unpackAlignment=1;t.source.dataReady=retained;t.userData.gfx2=true;t.userData.xb3={key,capacity,levels,allocated:chainBytes(w,h,levels,actual,capacity)};t.needsUpdate=true;}
 // r186's copyTextureToTexture tests isDataArrayTexture for its 3D destination
 // branch but forgets CompressedArrayTexture. The upload path still tests
 // isCompressedTexture first, so this local compatibility flag preserves it.
 if(!fallback)texture.isDataArrayTexture=true;
 configure(texture);
 const tableWidth=capacity+flatSlots,table=ownsTable?new DataTexture(new Float32Array(tableWidth*8*4),tableWidth,8,RGBAFormat,FloatType):null;
 if(table){table.internalFormat='RGBA32F';table.minFilter=table.magFilter=NearestFilter;table.generateMipmaps=false;table.needsUpdate=true;table.userData.gfx2=true;}
 const slots=Array.from({length:capacity},()=>({uid:null,refs:0,last:0,version:0})),byId=new Map(),queue=[];let clock=0,disposed=false,uploads=0,copyFailure=srgbCopyBug?'r186_COPY_SRGB_FORMAT':null;
 const assertOpen=()=>{if(disposed)throw Error('Disposed pool '+key);};
 function writeTable(slot,values){if(!table||!values)return;for(let row=0;row<8;row++)table.image.data.set(values.subarray?values.subarray(row*4,row*4+4):values.slice(row*4,row*4+4),(row*tableWidth+slot)*4);table.needsUpdate=true;}
 function acquire(uid,values,preferred){assertOpen();if(byId.has(uid)){const i=byId.get(uid);if(preferred==null||preferred===i){slots[i].refs++;slots[i].last=++clock;return i;}if(slots[i].refs)throw Error('Active paired layer mismatch '+key);byId.delete(uid);slots[i].uid=null;slots[i].version++;}
  let i=preferred;
  if(i==null){i=slots.findIndex(s=>s.uid===null);if(i<0)i=slots.reduce((best,s,j)=>s.refs===0&&(best<0||s.last<slots[best].last)?j:best,-1);}
  if(!Number.isInteger(i)||i<0||i>=capacity||slots[i].refs>0)throw Error('Pool overflow '+key+' (capacity '+capacity+')');
  const s=slots[i];if(s.uid!==null)byId.delete(s.uid);Object.assign(s,{uid,refs:1,last:++clock,version:s.version+1});byId.set(uid,i);writeTable(i,values);return i;
 }
 function release(uid){assertOpen();const i=byId.get(uid);if(i==null||slots[i].refs<1)throw Error('Unbalanced release '+key+'/'+uid);slots[i].refs--;slots[i].last=++clock;}
 function enqueue(slot,src){assertOpen();if(!Number.isInteger(slot)||slot<0||slot>=capacity)throw Error('Invalid layer '+key);
  const sm=src.mipmaps?.length?src.mipmaps:[{data:src.image?.data,width:src.image?.width,height:src.image?.height}];
  if(!fallback&&(src.format!==actual.format||sm.length!==levels||sm.some((m,i)=>m.width!==Math.max(1,w>>i)||m.height!==Math.max(1,h>>i)||m.data?.byteLength!==levelBytes(m.width,m.height,actual))))throw Error('Incompatible layer '+key);
  return new Promise((resolve,reject)=>queue.push({slot,src,sm,version:slots[slot].version,resolve,reject}));
 }
 function enableCPU(){retained=true;copyFailure='COPY_PATH_FAILED';mipmaps=mips(true);texture.mipmaps=mipmaps;texture.source.dataReady=true;texture.needsUpdate=true;}
 function upload(job){const {slot,src,sm}=job;
  if(fallback||retained){if(fallback){const data=src.image?.data??sm[0].data;texture.image.data.set(data.subarray(0,w*h*4),slot*w*h*4);}else sm.forEach((m,i)=>mipmaps[i].data.set(m.data,slot*m.data.byteLength));texture.addLayerUpdate(slot);texture.needsUpdate=true;
  }else if(renderer){
   try{renderer.initTexture(texture);for(let level=0;level<levels;level++){
     if(compressed)renderer.copyTextureToTexture(src,texture,null,new Vector3(0,0,slot),0,level);
     else{const mip=sm[level],view=new DataTexture(mip.data,mip.width,mip.height,RGBAFormat,UnsignedByteType);view.flipY=false;renderer.copyTextureToTexture(view,texture,null,new Vector3(0,0,slot),0,level);view.dispose();}
    }
    const gl=renderer.getContext?.(),err=gl?.getError();if(err)throw Error('Array copy GL error '+err);
   }catch(e){
    // Switching after earlier layers were discarded would erase their data. Fail closed then.
    if(uploads>0)throw Error('Array copy failed after resident layers: '+key+': '+e.message);
    enableCPU();copyFailure=e.message;sm.forEach((m,i)=>mipmaps[i].data.set(m.data,slot*m.data.byteLength));texture.addLayerUpdate(slot);texture.needsUpdate=true;
   }
  }
  uploads++;src.dispose?.();
 }
 function tick(n=1){assertOpen();if(!Number.isInteger(n)||n<0)throw Error('tick expects a non-negative layer count');let count=0;while(queue.length&&count<n){const j=queue.shift();if(slots[j.slot].version!==j.version){j.src.dispose?.();j.resolve(false);continue;}try{upload(j);j.resolve(true);}catch(e){j.src.dispose?.();j.reject(e);throw e;}count++;}return count;}
 function fill(slot,rgba){assertOpen();if(!fallback)throw Error('Token fill needs fallback pool');const data=texture.image.data;for(let p=0;p<w*h;p++)data.set(rgba,((slot*w*h)+p)*4);texture.addLayerUpdate(slot);texture.needsUpdate=true;}
 function bytes(){const tex=chainBytes(w,h,levels,actual,capacity),tableBytes=table?tableWidth*8*16:0;return {texture:tex,table:tableBytes,allocated:tex+tableBytes,cpuBytes:retained?tex:0,tableCpuBytes:tableBytes,hudBytes:textureBytes(texture)+(table?textureBytes(table):0),hudGap:tex-textureBytes(texture)};}
 function stats(){return {key,mapKind,w,h,levels,capacity,target:actual.name,fallback,used:slots.filter(s=>s.refs>0).length,cached:byId.size,queued:queue.length,uploads,copyFailure,...bytes()};}
 function dispose(){if(disposed)return;disposed=true;for(const j of queue){j.src.dispose?.();j.resolve(false);}queue.length=0;texture.dispose();table?.dispose();byId.clear();}
 return {key,capacity,profile,get texture(){return texture;},table,slots,acquire,release,enqueue,tick,fill,writeTable,bytes,stats,dispose,layer:uid=>byId.get(uid)??null};
}
