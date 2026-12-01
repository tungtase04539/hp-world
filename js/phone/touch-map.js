import {getMapInfo} from '../map2/index.js';
import {drawBase,palette} from '../map2/render.js';

const painted=new WeakMap();

// Reuse the city's cartography and tile cache, sampled only on the map tab.
export function drawPreview(canvas){
  const {position,route,destination}=getMapInfo(),night=document.documentElement.dataset.theme==='night';
  const x=Math.round(position.x),z=Math.round(position.z),key=x+','+z+','+night;
  const last=painted.get(canvas);
  if(last?.key===key&&last.route===route&&last.destination===destination)return;
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const scale=drawBase(ctx,w,h,x,z,340,Math.PI,true,'clean',night);
  if(route||destination){
    ctx.save();ctx.translate(w/2,h/2);ctx.scale(scale,scale);ctx.translate(-x,-z);
    const colors=palette(),points=route?.points;
    if(points?.length){
      ctx.beginPath();ctx.moveTo(...points[0]);
      for(const point of points.slice(1))ctx.lineTo(...point);
      ctx.strokeStyle=colors.route;ctx.lineWidth=5/scale;ctx.lineJoin='round';ctx.stroke();
    }
    if(destination){ctx.beginPath();ctx.arc(destination.x,destination.z,7/scale,0,Math.PI*2);ctx.fillStyle=colors.accent;ctx.fill();}
    ctx.restore();
  }
  painted.set(canvas,{key,route,destination});
}
