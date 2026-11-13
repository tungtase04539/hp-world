import { CompressedArrayTexture,DataArrayTexture,DataTexture,RGBAFormat,UnsignedByteType,FloatType,NearestFilter,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,SRGBColorSpace,NoColorSpace,Vector3 } from 'three';
import { chainBytes,levelBytes,predictFormat } from '../tex_formats.js';
import { textureBytes } from '../stats.js';
export const TABLE_ROWS=8;
/** Eight RGBA32F rows, documented in XB3_MATERIALS. One table per colour/pair. */
export function writeLayerTable(table,layer,p){
 const width=table.image.width,a=table.image.data;
 if(layer<0||layer>=width)throw Error('Layer table index out of range');
 const tile=Array.isArray(p.tileM)?p.tileM:[p.tileM,p.tileM],w=p.wet;
 const rows=[[tile[0],tile[1],p.roughTyp,p.metal],[p.envMul,p.lumDark,p.lumLight,p.normalStrength],[w.albedoWetMul,w.satWetMul,w.roughWet,+w.puddles],[w.dryTimeMul,w.porosity,p.tiling===true?2:p.tiling==='u'?1:0,+p.noTex],[+p.metalMask,+p.cutout,+p.detail,+p.tint],[...p.typ,+(w.darkPorosity??0)],[+(p.noNrao??false),0,0,0],[0,0,0,0]];
 rows.forEach((r,y)=>a.set(r,(y*width+layer)*4));table.needsUpdate=true;
}
export function createPool({key,capacity,profile,renderer,w=4,h=4,levels=1,target=predictFormat('albedo',{}),mapKind='albedo',fallback=false,cpuBacked,releaseCpuAfterUpload=false,flatSlots=0,withTable=true,anisotropy=1}={}){
 if(!key||!Number.isInteger(capacity)||capacity<1||capacity>256||!['T3','T2','T2M','T1','T0'].includes(profile))throw Error('Invalid pool '+key);
 if(fallback){w=h=4;levels=1;target=predictFormat('albedo',{});}
 const copySource=String(renderer?.copyTextureToTexture??''),arrayCopyMissing=!!renderer?.isWebGLRenderer&&!/const isDst3D[^;]*isCompressedArrayTexture/.test(copySource),colourCopyMissing=!!renderer?.isWebGLRenderer&&['albedo','albedoA','decal'].includes(mapKind)&&target.format!==RGBAFormat&&!/convert\(\s*dstTexture\.format\s*,\s*dstTexture\.colorSpace/.test(copySource);
 let uploadFallback=!fallback&&(arrayCopyMissing||colourCopyMissing)?'r186_array_copy_or_srgb_target':null;
 // A caller option cannot bypass the vendor's compressed-array/sRGB guard.
 cpuBacked=!!uploadFallback||!!cpuBacked;
 let texture,disposed=false,clock=0,retained=0;
 const mipmaps=Array.from({length:levels},(_,i)=>({width:Math.max(1,w>>i),height:Math.max(1,h>>i)}));
 if(fallback){texture=new DataArrayTexture(new Uint8Array(w*h*capacity*4),w,h,capacity);retained=texture.image.data.byteLength;}
 else{
  if(cpuBacked)for(const m of mipmaps){m.data=new Uint8Array(levelBytes(m.width,m.height,target)*capacity);retained+=m.data.byteLength;}
  texture=new CompressedArrayTexture(mipmaps,w,h,capacity,target.format,UnsignedByteType);texture.source.dataReady=cpuBacked;
 }
 function configureTexture(){
  texture.colorSpace=['albedo','albedoA','decal'].includes(mapKind)?SRGBColorSpace:NoColorSpace;
  texture.wrapS=texture.wrapT=RepeatWrapping;texture.generateMipmaps=false;texture.flipY=false;texture.premultiplyAlpha=false;
  texture.magFilter=LinearFilter;texture.minFilter=levels>1?LinearMipmapLinearFilter:LinearFilter;texture.anisotropy=anisotropy;texture.userData.gfx2=true;texture.needsUpdate=true;
 }
 configureTexture();
 const table=withTable?new DataTexture(new Float32Array((capacity+flatSlots)*TABLE_ROWS*4),capacity+flatSlots,TABLE_ROWS,RGBAFormat,FloatType):null;
 if(table){table.magFilter=table.minFilter=NearestFilter;table.generateMipmaps=false;table.userData.gfx2=true;table.needsUpdate=true;}
 const slots=Array.from({length:capacity},()=>({id:null,refs:0,last:0})),byId=new Map(),queue=[];
 function open(){if(disposed)throw Error('Disposed pool '+key);}
 function acquire(id,preferredLayer){open();if(preferredLayer!==undefined&&(!Number.isInteger(preferredLayer)||preferredLayer<0||preferredLayer>=capacity))throw Error('Invalid paired slot '+key);if(byId.has(id)){const i=byId.get(id);if(preferredLayer!==undefined&&preferredLayer!==i)throw Error('Paired slot mismatch '+key);slots[i].refs++;slots[i].last=++clock;return i;}
  let i=preferredLayer??slots.findIndex(s=>s.id===null);if(preferredLayer!==undefined&&(slots[i].refs||queue.some(q=>q.layer===i)))throw Error('Paired slot is busy '+key);if(i<0){let oldest=Infinity;slots.forEach((s,j)=>{if(!s.refs&&s.last<oldest&&!queue.some(q=>q.layer===j)){i=j;oldest=s.last;}});}
  if(i<0)throw Error('Texture pool overflow: '+key);if(slots[i].id!==null)byId.delete(slots[i].id);slots[i]={id,refs:1,last:++clock};byId.set(id,i);return i;
 }
 function release(id){open();const i=byId.get(id);if(i===undefined||slots[i].refs===0)throw Error('Unbalanced release '+key+':'+id);slots[i].refs--;slots[i].last=++clock;}
 function fill(layer,rgba){open();if(!fallback)throw Error('Only token pools accept fill');if(layer<0||layer>=capacity)throw Error('Layer out of range');const a=texture.image.data;for(let p=0;p<w*h;p++)a.set(rgba,(layer*w*h+p)*4);texture.addLayerUpdate(layer);texture.needsUpdate=true;}
 function validate(layer,src){open();if(layer<0||layer>=capacity)throw Error('Layer out of range');if(fallback)throw Error('Token fallback cannot accept compressed source');
  if(src.format!==texture.format||src.image.width!==w||src.image.height!==h||src.mipmaps?.length!==levels||src.image.depth>1)throw Error('Texture pool format/size/level mismatch: '+key);
  for(let i=0;i<levels;i++){const m=src.mipmaps[i];if(m.width!==mipmaps[i].width||m.height!==mipmaps[i].height||m.data.byteLength!==levelBytes(m.width,m.height,target))throw Error('Texture pool mip mismatch: '+key);}
 }
 function enqueue(layer,src){validate(layer,src);queue.push({layer,src});}
 function useTokens(){
  open();if(fallback)return;
  queue.splice(0).forEach(q=>q.src.dispose());texture.dispose();
  fallback=true;w=h=4;levels=1;target=predictFormat('albedo',{});uploadFallback=null;
  texture=new DataArrayTexture(new Uint8Array(w*h*capacity*4),w,h,capacity);retained=texture.image.data.byteLength;configureTexture();
 }
 function tick(n=1){open();let done=0;while(queue.length&&done<n){const {layer,src}=queue[0];
   if(cpuBacked){for(let i=0;i<levels;i++)texture.mipmaps[i].data.set(src.mipmaps[i].data,layer*src.mipmaps[i].data.byteLength);texture.addLayerUpdate(layer);texture.needsUpdate=true;renderer?.initTexture(texture);}
   else{
    if(!renderer?.copyTextureToTexture)throw Error('Renderer required for pool upload: '+key);renderer.initTexture(texture);
    for(let level=0;level<levels;level++){
     // r186 chooses compressed source mip by dstLevel. srcLevel MUST remain zero.
     // Its RGBA fallback needs the DataTexture CPU branch (no pixel-buffer copy).
     let source=src;
     if(target.format===RGBAFormat){const m=src.mipmaps[level];source=new DataTexture(m.data,m.width,m.height,RGBAFormat,UnsignedByteType);source.flipY=false;}
     try{renderer.copyTextureToTexture(source,texture,null,new Vector3(0,0,layer),0,level);}
     finally{if(source!==src)source.dispose();}
    }
   }
   queue.shift();src.dispose();
   // The source is owned by this upload. Keep destination bytes for layer
   // updates/token fills; those paths still require the complete CPU array.
   if(releaseCpuAfterUpload){src.mipmaps=[];if(src.image?.data)src.image.data=null;}
   done++;
  }return done;}
 function bytes(){const size=chainBytes(w,h,levels,target,capacity),tableBytes=table?textureBytes(table):0,hud=textureBytes(texture),cpuPendingBytes=[...new Set(queue.map(q=>q.src))].reduce((sum,src)=>sum+src.mipmaps.reduce((n,m)=>n+m.data.byteLength,0),0);return {key,mapKind,w,h,levels,target:target.name,capacity,used:slots.filter(s=>s.refs>0).length,cached:byId.size,pending:queue.length,textureBytes:size,tableBytes,allocated:size+tableBytes,cpuBytes:retained,cpuTableBytes:tableBytes,cpuPendingBytes,cpuRetainedBytes:retained+tableBytes+cpuPendingBytes,releaseCpuAfterUpload,hudBytes:hud+tableBytes,hudGap:size-hud,fallback,uploadFallback,uploadPath:fallback?'token_rgba8':cpuBacked?'cpu_layer_updates':'copyTextureToTexture'};}
 function dispose(){if(disposed)return;disposed=true;queue.splice(0).forEach(q=>q.src.dispose());texture.dispose();table?.dispose();byId.clear();}
 return {key,profile,capacity,get cpuBacked(){return fallback||cpuBacked;},get w(){return w;},get h(){return h;},get levels(){return levels;},get target(){return target;},get fallback(){return fallback;},get texture(){return texture;},table,slots,acquire,release,slot:id=>byId.get(id)??null,fill,validate,enqueue,useTokens,tick,bytes,dispose,setParams:(layer,p)=>{if(!table)throw Error('No table '+key);writeLayerTable(table,layer,p);}};
}
