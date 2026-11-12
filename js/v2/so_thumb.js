import {unavailable} from './so_http.js';

export const SO_THUMB_TIMEOUT_MS=15000;
const qualities=Object.freeze([.82,.72,.62,.5]);
async function base64(blob,within){
 const bytes=new Uint8Array(await within(blob.arrayBuffer()));
 let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(text);
}
async function browserDecode(blob,{signal}){
 if(typeof createImageBitmap==='function')return createImageBitmap(blob);
 const image=new Image(),url=URL.createObjectURL(blob);let released=false;
 function release(){
  if(released)return;released=true;signal.removeEventListener('abort',abort);
  try{image.src='';}catch{}
  try{URL.revokeObjectURL(url);}catch{}
 }
 let abort;
 try{
  await new Promise((resolve,reject)=>{
   abort=()=>{try{release();}finally{reject(signal.reason);}};
   signal.addEventListener('abort',abort,{once:true});
   if(signal.aborted){abort();return;}
   image.src=url;Promise.resolve(image.decode()).then(resolve,reject);
  });
  return {width:image.naturalWidth,height:image.naturalHeight,image,close:release};
 }catch(error){release();throw error;}
}
/** Encode bounded JPEGs from the frozen shot Blob; never recapture the camera. */
export async function makeSoThumbnails(blob,{rules,decode=browserDecode,canvas=()=>document.createElement('canvas'),isCurrent=()=>true,timeoutMs=SO_THUMB_TIMEOUT_MS}={}){
 const timeout=Symbol('thumbnail deadline'),controller=new AbortController(),closed=new WeakSet();
 let bitmap,timer,expired=false,settled=false;
 const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(timeout);},Number.isFinite(timeoutMs)&&timeoutMs>0?Math.min(timeoutMs,120000):SO_THUMB_TIMEOUT_MS);});
 function closeOnce(value){
  if(!value||typeof value!=='object'||closed.has(value))return;closed.add(value);
  try{value.close?.();}catch{}
 }
 function current(){if(expired)throw timeout;return isCurrent();}
 async function within(p){
  const value=await Promise.race([p,deadline]);if(!current())throw timeout;return value;
 }
 try{
  const api=rules?.api;
  if(!api||!(blob instanceof Blob)||!current())return unavailable();
  const decodeP=Promise.resolve(decode(blob,{signal:controller.signal}));
  // Retain arrivals during race settlement too, so finally owns their cleanup.
  decodeP.then(value=>{if(settled)closeOnce(value);else bitmap=value;},()=>{});
  bitmap=await within(decodeP);if(![bitmap.width,bitmap.height].every(n=>Number.isFinite(n)&&n>0))return unavailable();
  const image=canvas(),tile=canvas(),scale=Math.min(1,api.imageLongEdge/Math.max(bitmap.width,bitmap.height));
  image.width=Math.max(1,Math.round(bitmap.width*scale));image.height=Math.max(1,Math.round(bitmap.height*scale));
  const source=bitmap.image??bitmap,ctx=image.getContext('2d');if(!ctx)return unavailable();
  ctx.fillStyle='#fff';ctx.fillRect(0,0,image.width,image.height);ctx.drawImage(source,0,0,image.width,image.height);
  tile.width=api.tileWidth;tile.height=api.tileHeight;
  const t=tile.getContext('2d');if(!t)return unavailable();t.fillStyle='#fff';t.fillRect(0,0,tile.width,tile.height);
  const edge=Math.min(bitmap.width,bitmap.height);t.drawImage(source,(bitmap.width-edge)/2,(bitmap.height-edge)/2,edge,edge,0,0,tile.width,tile.height);
  async function encode(c,cap){
   for(const quality of qualities){
    if(!current())return null;
    const result=await within(new Promise(resolve=>c.toBlob(resolve,'image/jpeg',quality)));
    if(!result||result.type!=='image/jpeg'||result.size<=0)return null;
    if(result.size<=cap)return base64(result,within);
   }
   return null;
  }
  const full=await encode(image,api.imageMaxBytes),small=full&&await encode(tile,api.tileMaxBytes);
  return full&&small&&current()?{ok:true,data:{image:full,tile:small}}:unavailable();
 }catch{return unavailable();}
 finally{settled=true;clearTimeout(timer);controller.abort();closeOnce(bitmap);}
}
