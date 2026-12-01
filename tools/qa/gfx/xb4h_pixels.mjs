/** Fixed-camera XB4HFUFU pixel evidence. Display pixels, never GPU timing. */
import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { decodePng } from './png.mjs';

function png(width,height,data){
 const chunk=(name,bytes)=>{const tag=Buffer.from(name),buffer=Buffer.alloc(bytes.length+12);buffer.writeUInt32BE(bytes.length);tag.copy(buffer,4);bytes.copy(buffer,8);let crc=0xffffffff;for(const byte of Buffer.concat([tag,bytes])){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}buffer.writeUInt32BE((crc^0xffffffff)>>>0,bytes.length+8);return buffer;};
 const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
 const raw=Buffer.alloc(height*(1+4*width));for(let y=0;y<height;y++)data.copy(raw,y*(1+4*width)+1,y*width*4,(y+1)*width*4);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
const linear=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;
export function metrics(image,box){
 const {width,height,data}=image,{x,y,w,h}=box;
 if(x<0||y<0||x+w>width||y+h>height)throw Error('ROI outside capture');
 let clipped=0,maxLuminance=0,meanLuminance=0,speckles=0;
 const luma=(x,y)=>{const i=(y*width+x)*4;return .2126*data[i]+.7152*data[i+1]+.0722*data[i+2];};
 for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){
  const i=(yy*width+xx)*4,[r,g,b]=data.subarray(i,i+3),lum=.2126*linear(r)+.7152*linear(g)+.0722*linear(b);
  if(r>=250&&g>=250&&b>=250)clipped++;maxLuminance=Math.max(maxLuminance,lum);meanLuminance+=lum;
  if(xx>x&&xx<x+w-1&&yy>y&&yy<y+h-1){const neighbors=[luma(xx-1,yy),luma(xx+1,yy),luma(xx,yy-1),luma(xx,yy+1)].sort((a,b)=>a-b);if(neighbors[1]-luma(xx,yy)>12)speckles++;}
 }
 return {box,clipped,maxLuminance,meanLuminance:meanLuminance/(w*h),speckles};
}
export function crop(image,box){const {x,y,w,h}=box,data=Buffer.alloc(w*h*4);for(let j=0;j<h;j++)image.data.copy(data,j*w*4,((y+j)*image.width+x)*4,((y+j)*image.width+x+w)*4);return png(w,h,data);}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const [dest,...files]=process.argv.slice(2);if(!dest||!files.length)throw Error('Usage: xb4h_pixels.mjs OUT_DIR PNG...');fs.mkdirSync(dest,{recursive:true});
 const rois={hotspot:{x:520,y:335,w:120,h:100},plaza:{x:180,y:320,w:620,h:70}},rows=[];
 for(const [i,file]of files.entries()){
  const image=decodePng(file);if(image.width!==1280||image.height!==720)throw Error('Fixed-camera evidence requires 1280x720');
  const row={file,width:image.width,height:image.height,regions:{}};
  for(const [name,box]of Object.entries(rois)){row.regions[name]=metrics(image,box);fs.writeFileSync(path.join(dest,`${i}_${name}.png`),crop(image,box));}rows.push(row);
 }
 fs.writeFileSync(path.join(dest,'pixels.json'),JSON.stringify({method:'RGB>=250 in all channels; luminance=linear-sRGB Rec.709 [0,1]; speckles=center >12 display-luma below second darkest four-connected neighbor. SwiftShader cannot establish real-GPU look acceptance.',rows},null,2));
 console.log(JSON.stringify(rows,null,2));
}
