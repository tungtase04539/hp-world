// Measure unmodified Metal PNG pixels under CPU-visible module ground masks.
// HP_TIER=1 node --import ./tests/net/register.mjs docs/hoanbien/night_pixels.mjs E [base|final]
import fs from 'node:fs';
import path from 'node:path';
import {inflateSync} from 'node:zlib';
import * as T from '../../lib/three.module.js';
import {fixture,buffers,recorder} from '../../tests/hoanbien_geometry.test.mjs';
import {drawHoanbienRail} from '../../js/lm/hoanbien_materials.js';
import {visibleModuleMasks} from './visible_masks.mjs';

function readPng(file) {
  const b=fs.readFileSync(file),chunks=[];let W,H,channels;
  if(b.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('PNG signature');
  for(let i=8;i<b.length;) {
    const n=b.readUInt32BE(i),kind=b.toString('ascii',i+4,i+8),data=b.subarray(i+8,i+8+n);
    if(kind==='IHDR') {
      W=data.readUInt32BE(0);H=data.readUInt32BE(4);channels=data[9]===6?4:data[9]===2?3:0;
      if(data[8]!==8||!channels||data[12]!==0)throw Error('Need non-interlaced RGB/RGBA8 PNG');
    }
    if(kind==='IDAT')chunks.push(data);i+=n+12;
  }
  const raw=inflateSync(Buffer.concat(chunks)),stride=W*channels,pixels=new Uint8Array(H*stride);
  const paeth=(a,b,c)=>{const p=a+b-c,da=Math.abs(p-a),db=Math.abs(p-b),dc=Math.abs(p-c);return da<=db&&da<=dc?a:db<=dc?b:c;};
  for(let y=0;y<H;y++)for(let x=0;x<stride;x++) {
    const filter=raw[y*(stride+1)],i=y*stride+x,a=x>=channels?pixels[i-channels]:0,b=y?pixels[i-stride]:0,c=y&&x>=channels?pixels[i-stride-channels]:0;
    const prediction=[()=>0,()=>a,()=>b,()=>Math.floor((a+b)/2),()=>paeth(a,b,c)][filter];
    if(!prediction)throw Error('PNG filter');pixels[i]=(raw[y*(stride+1)+1+x]+prediction())&255;
  }
  return {W,H,channels,pixels};
}
const E=path.resolve(process.argv[2]),label=process.argv[3]||'final';
const capture=JSON.parse(fs.readFileSync(path.join(E,label+'-captures.json'))).runs.find(r=>r.phone);
if(!capture)throw Error('Missing phone capture');
const v=capture.views.find(v=>v.id==='phone-2100'),png=readPng(path.join(E,v.file));
if(png.W!==v.drawingBuffer[0]||png.H!==v.drawingBuffer[1])throw Error('PNG/drawing buffer mismatch');
const c=await fixture();if(c.k.tier!==1)throw Error('Use HP_TIER=1');
const camera=new T.PerspectiveCamera(v.fov,png.W/png.H,.1,16000);camera.position.fromArray(v.eye);camera.lookAt(...v.target);camera.rotateZ(v.roll||0);camera.updateMatrixWorld(true);
const g=recorder();drawHoanbienRail(g,1024,512,{tier:1});
const masks=visibleModuleMasks({buffers:buffers(c),parts:c.info.parts,camera,railImage:g.image,W:png.W,H:png.H});
const linear=Array.from({length:256},(_,i)=>i/255<=.04045?i/255/12.92:((i/255+.055)/1.055)**2.4);
const samples={paving:[],grass:[]};
const roi=[Math.round(png.W*.25),Math.round(png.H*.55),Math.round(png.W*.75),Math.round(png.H*.95)];
for(let y=roi[1];y<roi[3];y++)for(let x=roi[0];x<roi[2];x++) {
  const i=y*png.W+x,label=masks.labels[i];if(!label)continue;
  const j=i*png.channels,p=png.pixels,L=.2126*linear[p[j]]+.7152*linear[p[j+1]]+.0722*linear[p[j+2]];
  samples[label===1?'paving':'grass'].push(L);
}
const stats=Object.fromEntries(Object.entries(samples).map(([k,a])=>{a.sort((a,b)=>a-b);if(a.length<100)throw Error('Insufficient '+k+' pixels');return [k,{pixels:a.length,min:a[0],p10:a[Math.floor(a.length*.1)],median:a[Math.floor(a.length*.5)],p90:a[Math.floor(a.length*.9)],max:a.at(-1)}];}));
const result={label,tier:c.k.tier,gpu:capture.identity.gpu,file:v.file,size:[png.W,png.H],roi,method:'Native PNG relative luminance (linear sRGB), module z/alpha visible ground labels, fixed near-field ROI identical for base/final. Shared-world occlusion is not independently segmented.',stats,
  medianContrast:(stats.paving.median+.05)/(stats.grass.median+.05),p10PavingVsP90Grass:(stats.paving.p10+.05)/(stats.grass.p90+.05)};
fs.writeFileSync(path.join(E,label+'-night-pixels.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
