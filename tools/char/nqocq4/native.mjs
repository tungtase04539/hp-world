import fs from 'node:fs/promises';
import path from 'node:path';
import {getSharp} from '../../npc4_lite_rebuild.mjs';
import {sha256,need} from './common.mjs';
export async function decodeBound(directory,row){
  need(row&&/^[a-f0-9]{64}$/.test(row.pngSha256),'missing native PNG row');
  const bytes=await fs.readFile(path.join(directory,row.file));need(sha256(bytes)===row.pngSha256,'native PNG hash '+row.file);
  const {data,info}=await getSharp()(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  need(info.width===1280&&info.height===720,'native viewport');return{rgba:data,width:info.width,height:info.height};
}
export function decodeLabels(rgba){
  const n=rgba.length/4,region=new Uint16Array(n),roi=new Uint8Array(n),hair=new Uint8Array(n),skin=new Uint8Array(n),authored=new Uint8Array(n);
  for(let i=0;i<n;i++){region[i]=Math.round(rgba[i*4]/20);roi[i]=Math.round(rgba[i*4+1]/16);const b=rgba[i*4+2];hair[i]=Number(b>200);skin[i]=Number(b>=32&&b<96);authored[i]=Number(b>=96&&b<=160);}
  return{region,roi,hair,skin,authored};
}
export function rectMask(mask,rect,width=1280){const [x,y,w,h]=rect;return Uint8Array.from(mask,(v,i)=>Number(v&&i%width>=x&&i%width<x+w&&Math.floor(i/width)>=y&&Math.floor(i/width)<y+h));}
export function cropRaster(input,mask,{padding=10,rect}={}){
  const{width,height}=input;need(mask.length===width*height,'native crop mask');
  let x0=width,y0=height,x1=-1,y1=-1;
  if(rect){[x0,y0]=rect;x1=x0+rect[2]-1;y1=y0+rect[3]-1;}
  else for(let i=0;i<mask.length;i++)if(mask[i]){const x=i%width,y=Math.floor(i/width);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  need(x1>=x0,'empty native crop');x0=Math.max(0,x0-padding);y0=Math.max(0,y0-padding);x1=Math.min(width-1,x1+padding);y1=Math.min(height-1,y1+padding);
  const w=x1-x0+1,h=y1-y0+1,result={width:w,height:h,sourceRect:[x0,y0,w,h]};
  for(const[key,array]of Object.entries({...input,mask})){if(!ArrayBuffer.isView(array))continue;const channels=array.length/(width*height);need([1,4].includes(channels),'crop channels');const out=Buffer.isBuffer(array)?Buffer.alloc(w*h*channels):new array.constructor(w*h*channels);for(let y=0;y<h;y++)out.set(array.subarray(((y+y0)*width+x0)*channels,((y+y0)*width+x0+w)*channels),y*w*channels);result[key]=out;}
  return result;
}
export const summarize=r=>Object.fromEntries(Object.entries(r).filter(([,v])=>!ArrayBuffer.isView(v)));
