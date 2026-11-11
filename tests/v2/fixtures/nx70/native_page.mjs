import {makeSoThumbnails,SO_THUMB_TIMEOUT_MS} from '/js/v2/so_thumb.js';

function check(value,message){if(!value)throw Error(message);}
const nativeBitmap=window.createImageBitmap,nativeCreate=URL.createObjectURL,nativeRevoke=URL.revokeObjectURL;
const nativeToBlob=HTMLCanvasElement.prototype.toBlob;
const stats={urlsCreated:[],urlsRevoked:[],bitmapsCreated:[],bitmapsClosed:[],encodes:[]};
const errors=[];window.addEventListener('unhandledrejection',event=>errors.push(String(event.reason)));
window.addEventListener('error',event=>errors.push(String(event.error||event.message)));

async function input(width,height,transparent){
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const c=canvas.getContext('2d'),edge=Math.min(width,height),margin=(Math.max(width,height)-edge)/2;
 if(!transparent){c.fillStyle='#fff';c.fillRect(0,0,width,height);}
 const landscape=width>height;
 for(const [side,color]of [[0,'rgb(210,30,30)'],[1,'rgb(30,30,210)']]){
  c.fillStyle=color;
  if(landscape)c.fillRect(side?width-margin:0,height*.35,margin,height*.3);
  else c.fillRect(width*.35,side?height-margin:0,width*.3,margin);
 }
 c.fillStyle='rgb(30,180,70)';c.fillRect(width/2-edge*.2,height/2-edge*.2,edge*.4,edge*.4);
 return new Promise((resolve,reject)=>nativeToBlob.call(canvas,blob=>blob?resolve(blob):reject(Error('input PNG encoding failed')),'image/png'));
}
async function inspect(encoded){
 const bytes=Uint8Array.from(atob(encoded),char=>char.charCodeAt(0));
 check(bytes[0]===255&&bytes[1]===216&&bytes.at(-2)===255&&bytes.at(-1)===217,'output is not a JPEG byte stream');
 const image=new Image();
 try{
  image.src='data:image/jpeg;base64,'+encoded;await image.decode();
  const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
  const c=canvas.getContext('2d');c.drawImage(image,0,0);
  const sample=(x,y)=>Array.from(c.getImageData(Math.min(canvas.width-1,Math.max(0,Math.round(x))),Math.min(canvas.height-1,Math.max(0,Math.round(y))),1,1).data);
  return {mime:'image/jpeg',width:canvas.width,height:canvas.height,bytes:bytes.length,
   corner:sample(3,3),center:sample(canvas.width/2,canvas.height/2),
   left:sample(3,canvas.height/2),right:sample(canvas.width-4,canvas.height/2),
   top:sample(canvas.width/2,3),bottom:sample(canvas.width/2,canvas.height-4)};
 }finally{image.src='';}
}
const white=p=>p.slice(0,3).every(v=>v>=240)&&p[3]===255;
const green=p=>p[1]>140&&p[1]>p[0]+60&&p[1]>p[2]+40&&p[3]===255;
async function runMode(mode,rules){
 const start={created:stats.urlsCreated.length,revoked:stats.urlsRevoked.length,bitmaps:stats.bitmapsCreated.length,closed:stats.bitmapsClosed.length,encodes:stats.encodes.length};
 const rows=[];
 try{
  if(mode==='bitmap'){
   check(typeof nativeBitmap==='function','mandatory native createImageBitmap support is absent');
   window.createImageBitmap=async(...args)=>{
    const bitmap=await nativeBitmap.apply(window,args),id=stats.bitmapsCreated.length+1,close=bitmap.close.bind(bitmap);
    stats.bitmapsCreated.push({id,width:bitmap.width,height:bitmap.height});
    bitmap.close=()=>{stats.bitmapsClosed.push(id);close();};return bitmap;
   };
  }else{window.createImageBitmap=undefined;check(typeof window.createImageBitmap==='undefined','could not force Image fallback');}
  for(const [width,height]of [[1200,800],[800,1200],[80,120]])for(const transparent of [false,true]){
   const row={input:{width,height,transparent},ok:false};rows.push(row);
   try{
    const blob=await input(width,height,transparent),result=await makeSoThumbnails(blob,{rules});
    check(result.ok,'makeSoThumbnails returned unavailable');
    const image=await inspect(result.data.image),tile=await inspect(result.data.tile),api=rules.api;
    row.image=image;row.tile=tile;
    const scale=Math.min(1,api.imageLongEdge/Math.max(width,height));
    check(image.width===Math.round(width*scale)&&image.height===Math.round(height*scale),'full dimensions/aspect ratio/no upscale differ');
    check(image.bytes>0&&image.bytes<=api.imageMaxBytes,'full bytes exceed loaded policy');
    check(tile.width===api.tileWidth&&tile.height===api.tileHeight&&tile.width===tile.height,'tile is not the policy square');
    check(tile.bytes>0&&tile.bytes<=api.tileMaxBytes,'tile bytes exceed loaded policy');
    check(green(image.center)&&green(tile.center),'center marker was lost');
    check([tile.left,tile.right,tile.top,tile.bottom].every(white),'tile did not crop the centered square');
    check(white(image.corner)&&white(tile.corner),'transparent/opaque corners did not composite to white');
    const first=width>height?image.left:image.top,last=width>height?image.right:image.bottom;
    check(first[0]>150&&first[0]>first[2]+80&&last[2]>150&&last[2]>last[0]+80,'full image lost the outer crop markers');
    row.centeredCrop=true;row.whiteCorner=true;row.ok=true;
   }catch(error){row.error=String(error);}
  }
  const created=stats.urlsCreated.slice(start.created),revoked=stats.urlsRevoked.slice(start.revoked);
  const bitmaps=stats.bitmapsCreated.slice(start.bitmaps),closed=stats.bitmapsClosed.slice(start.closed),encodes=stats.encodes.slice(start.encodes);
  const counters={urlsCreated:created.length,urlsRevoked:revoked.length,bitmapsCreated:bitmaps.length,bitmapsClosed:closed.length,
   urlsBalanced:created.length===revoked.length&&created.every(url=>revoked.filter(value=>value===url).length===1),
   bitmapsBalanced:bitmaps.length===closed.length&&bitmaps.every(b=>closed.filter(id=>id===b.id).length===1)};
  check(counters.urlsBalanced&&counters.bitmapsBalanced,'native resource counters are unbalanced');
  check(mode==='bitmap'?bitmaps.length===rows.length&&created.length===0:created.length===rows.length&&bitmaps.length===0,'native decoder path did not run for every input');
  check(encodes.length===rows.length*2&&encodes.every(e=>e.requested==='image/jpeg'&&e.mime==='image/jpeg'&&e.bytes>0),'native toBlob JPEG calls differ');
  return {mode,ok:rows.every(row=>row.ok),rows,counters,encodes};
 }catch(error){return {mode,ok:false,error:String(error),rows};}
 finally{window.createImageBitmap=nativeBitmap;}
}
async function run(){
 URL.createObjectURL=function(...args){const url=nativeCreate.apply(this,args);stats.urlsCreated.push(url);return url;};
 URL.revokeObjectURL=function(url){stats.urlsRevoked.push(url);return nativeRevoke.call(this,url);};
 HTMLCanvasElement.prototype.toBlob=function(cb,type,quality){
  return nativeToBlob.call(this,blob=>{
   stats.encodes.push({requested:type,quality,mime:blob?.type??null,bytes:blob?.size??null});cb(blob);
  },type,quality);
 };
 try{
  const response=await fetch('/content/v2/so16/layout.json');check(response.ok,'layout fetch failed');
  const {rules}=await response.json(),modes=[];
  modes.push(await runMode('bitmap',rules));modes.push(await runMode('image-fallback',rules));
  await new Promise(resolve=>setTimeout(resolve,0));
  return {ok:modes.every(mode=>mode.ok)&&errors.length===0,userAgent:navigator.userAgent,nativeBitmapAvailable:typeof nativeBitmap==='function',
   timeoutMs:SO_THUMB_TIMEOUT_MS,api:rules.api,modes,stats,errors,claim:'2D native JPEG/lifecycle probe; no GPU-speed or phone-memory claim'};
 }finally{
  window.createImageBitmap=nativeBitmap;URL.createObjectURL=nativeCreate;URL.revokeObjectURL=nativeRevoke;HTMLCanvasElement.prototype.toBlob=nativeToBlob;
 }
}
run().catch(error=>({ok:false,error:String(error),errors,stats})).then(result=>{
 window.__nx70Result=result;document.querySelector('#result').textContent=JSON.stringify(result,null,2);
});
