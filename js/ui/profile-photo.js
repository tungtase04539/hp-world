import {on} from '../gamehooks.js';

// WebGL's default drawing buffer is cleared after the frame is presented.
// Copy and encode synchronously in the existing post-render hook, as Photo
// Mode does, instead of reading the canvas later in a click handler.
export function captureProfileImage(ctx,{createCanvas=()=>document.createElement('canvas'),timeoutMs=5000}={}){
 return new Promise((resolve,reject)=>{
  let timer;
  const off=on('rendered',()=>{
   off();clearTimeout(timer);
   try{
    const canvas=createCanvas();canvas.width=384;canvas.height=216;
    canvas.getContext('2d').drawImage(ctx.renderer.domElement,0,0,384,216);
    resolve(canvas.toDataURL('image/webp',.7));
   }catch(error){reject(error);}
  });
  timer=setTimeout(()=>{off();reject(new Error('Photo frame unavailable'));},timeoutMs);
 });
}
