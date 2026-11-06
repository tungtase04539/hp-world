import {unavailable} from './so_http.js';

const qualities=Object.freeze([.82,.72,.62,.5]);
async function base64(blob){
 const bytes=new Uint8Array(await blob.arrayBuffer());
 let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(text);
}
async function browserDecode(blob){
 if(typeof createImageBitmap==='function')return createImageBitmap(blob);
 const url=URL.createObjectURL(blob),image=new Image();
 try{image.src=url;await image.decode();return {width:image.naturalWidth,height:image.naturalHeight,image,close(){image.src='';URL.revokeObjectURL(url);}};}
 catch(error){URL.revokeObjectURL(url);throw error;}
}
/** Encode bounded JPEGs from the frozen shot Blob; never recapture the camera. */
export async function makeSoThumbnails(blob,{rules,decode=browserDecode,canvas=()=>document.createElement('canvas'),isCurrent=()=>true}={}){
 let bitmap;
 try{
  const api=rules?.api;
  if(!api||!(blob instanceof Blob)||!isCurrent())return unavailable();
  bitmap=await decode(blob);if(!isCurrent()||![bitmap.width,bitmap.height].every(n=>Number.isFinite(n)&&n>0))return unavailable();
  const image=canvas(),tile=canvas(),scale=Math.min(1,api.imageLongEdge/Math.max(bitmap.width,bitmap.height));
  image.width=Math.max(1,Math.round(bitmap.width*scale));image.height=Math.max(1,Math.round(bitmap.height*scale));
  const source=bitmap.image??bitmap,ctx=image.getContext('2d');if(!ctx)return unavailable();
  ctx.fillStyle='#fff';ctx.fillRect(0,0,image.width,image.height);ctx.drawImage(source,0,0,image.width,image.height);
  tile.width=api.tileWidth;tile.height=api.tileHeight;
  const t=tile.getContext('2d');if(!t)return unavailable();t.fillStyle='#fff';t.fillRect(0,0,tile.width,tile.height);
  const edge=Math.min(bitmap.width,bitmap.height);t.drawImage(source,(bitmap.width-edge)/2,(bitmap.height-edge)/2,edge,edge,0,0,tile.width,tile.height);
  async function encode(c,cap){
   for(const quality of qualities){
    if(!isCurrent())return null;
    const result=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',quality));
    if(!result||result.type!=='image/jpeg')return null;
    if(result.size<=cap&&result.size>0)return base64(result);
   }
   return null;
  }
  const full=await encode(image,api.imageMaxBytes),small=full&&await encode(tile,api.tileMaxBytes);
  return full&&small&&isCurrent()?{ok:true,data:{image:full,tile:small}}:unavailable();
 }catch{return unavailable();}
 finally{try{bitmap?.close?.();}catch{}}
}
