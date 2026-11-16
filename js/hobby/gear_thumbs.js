// Text-free, procedural inventory art. Cache pixels, never share a mounted DOM node.
import {RODS,BAITS,KITES} from '../shared/life2.js';
const cache=new Map();let designs=null;
const designReady=import('./kite_design.js').then(m=>{designs=m.KITE_DESIGNS;cache.clear();}).catch(()=>{});
export function gearThumbnail(id,size=48){
 const dpr=Math.min(3,globalThis.devicePixelRatio||1),key=id+':'+size+':'+dpr;
 let source=cache.get(key);
 if(!source){
  source=document.createElement('canvas');source.width=source.height=Math.round(size*dpr);
  const c=source.getContext('2d');c.scale(source.width/48,source.height/48);
  const rod=RODS.find(row=>row.id===id),bait=BAITS.find(row=>row.id===id),kite=KITES.find(row=>row.id===id);
  c.lineCap='round';
  if(rod){c.strokeStyle=rod.color;c.lineWidth=4;c.beginPath();c.moveTo(9,40);c.lineTo(37,7);c.stroke();c.strokeStyle='#B78B45';c.lineWidth=2;for(const t of [.2,.55,.85]){const x=9+28*t,y=40-33*t;c.beginPath();c.moveTo(x-2,y-2);c.lineTo(x+2,y+2);c.stroke();}if(id==='life2_rod_soi'){c.fillStyle='#848C92';c.beginPath();c.arc(17,32,4,0,Math.PI*2);c.fill();}}
  else if(bait){c.fillStyle=({life2_bait_cam:'#CFA967',life2_bait:'#956449',life2_bait_thinh:'#D59448',life2_bait_tom:'#D0806C',life2_bait_ngo:'#E4BB55'})[id];c.beginPath();c.moveTo(17,9);c.lineTo(31,9);c.lineTo(29,16);c.quadraticCurveTo(44,39,30,41);c.lineTo(18,41);c.quadraticCurveTo(4,39,19,16);c.closePath();c.fill();c.strokeStyle='#69513A';c.lineWidth=2;c.beginPath();c.moveTo(17,16);c.lineTo(31,16);c.stroke();}
  else if(kite){
   c.strokeStyle='#C8321E';c.lineWidth=2;c.beginPath();c.moveTo(24,31);c.bezierCurveTo(14,36,34,39,20,46);c.stroke();
   const outline=designs?.[id]?.outline;c.fillStyle=kite.color;c.beginPath();
   if(Array.isArray(outline)&&outline.length){const xs=outline.map(p=>Number(p[0]??p.x)),ys=outline.map(p=>Number(p[1]??p.y)),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys),scale=Math.min(32/(right-left||1),30/(bottom-top||1)),cx=(left+right)/2,cy=(top+bottom)/2;outline.forEach((p,i)=>{const x=24+(xs[i]-cx)*scale,y=19+(ys[i]-cy)*scale;if(i)c.lineTo(x,y);else c.moveTo(x,y);});}
   else{c.moveTo(24,3);c.lineTo(39,18);c.lineTo(24,34);c.lineTo(9,18);}c.closePath();c.fill();c.strokeStyle='#B39A6A';c.lineWidth=1;c.stroke();c.beginPath();c.moveTo(24,3);c.lineTo(24,34);c.moveTo(9,18);c.lineTo(39,18);c.stroke();
  }
  cache.set(key,source);
 }
 const canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height;canvas.style.width=canvas.style.height=size+'px';canvas.className='gear-thumb';canvas.setAttribute('aria-hidden','true');canvas.getContext('2d').drawImage(source,0,0);return canvas;
}
export {designReady};
