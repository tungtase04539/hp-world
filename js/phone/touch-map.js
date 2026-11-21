import {getMapInfo} from '../map2/index.js';
import {drawBase} from '../map2/render.js';

// Reuse the city's cartography and tile cache, sampled only on the map tab.
export function drawPreview(canvas){
  const {position}=getMapInfo(),night=document.documentElement.dataset.theme==='night';
  const x=Math.round(position.x),z=Math.round(position.z),key=x+','+z+','+night;
  if(canvas.dataset.mapPosition===key)return;
  drawBase(canvas.getContext('2d'),canvas.width,canvas.height,x,z,340,Math.PI,true,'clean',night);
  canvas.dataset.mapPosition=key;
}
