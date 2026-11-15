import assert from 'node:assert/strict';
import {imageBytes} from '../../lib/glb_io.mjs';
import {getSharp} from '../../npc4_lite_rebuild.mjs';
import {chestBand,projectDecal} from '../nqo/anatomy.mjs';
import {poseDecalAnatomy} from '../nqo/decal_geometry.mjs';
import {albedo,locatePatch,replaceAlbedoExact,sha256,patchGutters} from './nqtagplain.mjs';

// Concept dimensions were recorded before painting. A 3 mm upward calibration
// keeps the final 1 m perspective measurement below the owner's 4 cm gap cap.
export const BAR_TARGET=Object.freeze({widthM:.072,heightM:.0195,leftM:.073,belowLapelM:.032});
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
const count=a=>a.reduce((s,v)=>s+Number(!!v),0);
export const isNavy=(rgba,i)=>rgba[i*4]<145&&rgba[i*4+1]<150&&rgba[i*4+2]<185&&rgba[i*4+2]>rgba[i*4+1]+9;
const white=(rgba,i)=>Math.min(...rgba.subarray(i*4,i*4+3))>175&&Math.max(...rgba.subarray(i*4,i*4+3))-Math.min(...rgba.subarray(i*4,i*4+3))<24;

// Nearest-chart padding, with the same row-order/eight-neighbour ownership as
// the shipped dilateIslands tool. Occupied unrelated charts never get painted.
function padding(a,rgba,core,radius=8){
  const n=a.island.length,d=new Uint16Array(n).fill(65535),q=new Int32Array(n),mask=Uint8Array.from(core);let head=0,tail=0;
  for(let i=0;i<n;i++)if(a.island[i]){d[i]=0;q[tail++]=i;}
  while(head<tail){const i=q[head++],x=i%a.width,y=Math.floor(i/a.width);if(d[i]>=radius)continue;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if((!dx&&!dy)||x+dx<0||x+dx>=a.width||y+dy<0||y+dy>=a.height)continue;
      const j=i+dy*a.width+dx;if(d[j]!==65535)continue;d[j]=d[i]+1;q[tail++]=j;mask[j]=mask[i];
      if(mask[j])rgba.set(rgba.subarray(i*4,i*4+3),j*4);
    }
  }return mask;
}

export async function prepareBar(bytes,{frame}={}){
  const old=await locatePatch(bytes),a=old.anatomy;
  const posed=(await poseDecalAnatomy(old.glb,a,{centre:[.085,a.heightM*.71,.08],time:.5})).anatomy;
  const chest=chestBand(a,{shoulderSupplement:true}),n=a.island.length;
  const front=i=>a.island[i]&&a.skin[i]<.1&&a.z[i]>.02&&a.arm[i]<.3&&Math.abs(a.x[i])<.20;
  let oldTop=-Infinity,oldBottom=Infinity,oldLeft=Infinity,oldRight=-Infinity;
  for(let i=0;i<n;i++)if(old.core[i]){oldTop=Math.max(oldTop,posed.y[i]);oldBottom=Math.min(oldBottom,posed.y[i]);oldLeft=Math.min(oldLeft,posed.x[i]);oldRight=Math.max(oldRight,posed.x[i]);}
  const collar=[];
  for(let i=0;i<n;i++)if(front(i)&&!old.mask[i]&&posed.y[i]>oldTop+.010&&isNavy(old.rgba,i))collar.push(i);
  assert(collar.length>100,'collar median must use actual shipped collar texels');
  const navy=[0,1,2].map(k=>median(collar.map(i=>old.rgba[i*4+k])));
  if(!frame){
    const leftCollar=collar.filter(i=>posed.x[i]>.025).sort((i,j)=>posed.y[i]-posed.y[j]);
    const lapelIndex=leftCollar[Math.floor(leftCollar.length*.01)];
    const lapel=[posed.x[lapelIndex],posed.y[lapelIndex],posed.z[lapelIndex]];
    const cy=lapel[1]-BAR_TARGET.belowLapelM-BAR_TARGET.heightM/2;
    const mid=[];
    for(let i=0;i<n;i++)if(front(i)&&Math.abs(a.x[i]-a.bones.Spine01[0])<.004&&Math.abs(posed.y[i]-cy)<.008)mid.push(posed.x[i]);
    assert(mid.length>5,'empty sternum reference');
    const sternumX=median(mid);
    frame={centre:[sternumX+BAR_TARGET.leftM,cy,0],sternumX,lapelTip:lapel,clip:'Idle',time:.5,...BAR_TARGET};
  }
  const erase=new Uint8Array(n);
  for(let i=0;i<n;i++)if(old.core[i]||(front(i)&&chest[i]&&posed.x[i]>oldLeft-.015&&posed.x[i]<oldRight+.015&&
    posed.y[i]>oldBottom-.015&&posed.y[i]<Math.min(oldTop+.007,frame.lapelTip[1]-.005)&&!white(old.rgba,i)))erase[i]=1;
  // Include the 1-2 texel antialias fringe of the underlying source badge.
  const halo=Uint8Array.from(erase);
  for(let i=0;i<n;i++)if(erase[i]){const x=i%a.width,y=Math.floor(i/a.width);
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(x+dx>=0&&x+dx<a.width&&y+dy>=0&&y+dy<a.height){const j=i+dy*a.width+dx;
      if(front(j)&&chest[j]&&!old.mask[j]&&posed.y[j]<frame.lapelTip[1]-.005)halo[j]=1;
    }
  }
  const repair=halo,donors=[],cells=new Map(),cell=.01;
  for(let i=0;i<n;i++)if(front(i)&&chest[i]&&!repair[i]&&!old.mask[i]&&white(old.rgba,i)&&
    posed.x[i]>oldLeft-.05&&posed.x[i]<oldRight+.05&&posed.y[i]>oldBottom-.05&&posed.y[i]<oldTop+.03){
    donors.push(i);const key=Math.floor(posed.x[i]/cell)+','+Math.floor(posed.y[i]/cell);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(i);
  }
  assert(donors.length>100,'missing neighbouring blouse donors');
  const clean=Buffer.from(old.rgba),donorUsed=new Set(),donorDistance=new Float32Array(n);
  for(let i=0;i<n;i++)if(repair[i]){
    const cx=Math.floor(posed.x[i]/cell),cy=Math.floor(posed.y[i]/cell),near=[];
    for(let r=1;r<=16&&near.length<16;r++){
      near.length=0;
      for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)for(const j of cells.get((cx+dx)+','+(cy+dy))??[]){
        const d=(posed.x[i]-posed.x[j])**2+(posed.y[i]-posed.y[j])**2+(posed.z[i]-posed.z[j])**2;
        near.push({j,d});
      }
    }
    near.sort((a,b)=>a.d-b.d);const samples=near.slice(0,12);assert(samples.length>0,'empty cloth sample');
    donorDistance[i]=Math.sqrt(samples[0].d);
    let w=0;const rgb=[0,0,0];for(const{j,d}of samples){const weight=1/Math.max(1e-7,d);w+=weight;donorUsed.add(j);for(let k=0;k<3;k++)rgb[k]+=old.rgba[j*4+k]*weight;}
    for(let k=0;k<3;k++)clean[i*4+k]=Math.round(rgb[k]/w);
  }
  // Harmonic continuation removes a rectangular colour boundary; only masked
  // occupied blouse texels participate. Seed values came from real neighbours.
  const ids=[];for(let i=0;i<n;i++)if(repair[i])ids.push(i);
  for(let pass=0;pass<160;pass++)for(const i of ids){
    const x=i%a.width,y=Math.floor(i/a.width),near=[];
    for(const[dx,dy]of [[-1,0],[1,0],[0,-1],[0,1]])if(x+dx>=0&&x+dx<a.width&&y+dy>=0&&y+dy<a.height){const j=i+dy*a.width+dx;
      if(front(j)&&Math.abs(posed.x[j]-posed.x[i])<.006&&Math.abs(posed.y[j]-posed.y[i])<.006&&white(clean,j))near.push(j);
    }
    if(near.length)for(let k=0;k<3;k++)clean[i*4+k]=Math.round(near.reduce((s,j)=>s+clean[j*4+k],0)/near.length);
  }
  // Full-tier cloth normals illuminate the recovered area more strongly than
  // its surrounding blouse. A six-level sRGB residual, calibrated on the
  // native 1 m daylight render, preserves the donor shading while meeting the
  // linear-luminance comparison. Fade it to zero over 8 mm at real cloth so
  // the old rectangular footprint cannot acquire a new boundary. Lite's own
  // normals already match the surrounding cloth and require no residual.
  let toneSum=0,toneMax=0;
  for(const i of ids){
    const t=Math.min(1,donorDistance[i]/.008),delta=a.width===2048?6*t*t*(3-2*t):0;
    toneSum+=delta;toneMax=Math.max(toneMax,delta);
    for(let k=0;k<3;k++)clean[i*4+k]=Math.round(clean[i*4+k]-delta);
  }
  const cleanMask=padding(a,clean,repair);
  const selection=i=>front(i)&&chest[i];
  // The original fold's bind normal can point sideways. Rejecting it with
  // projectDecal's sleeve-facing cosine leaves a white slash through the bar.
  // This chest-only projection uses a frontal lookup normal, never edits the
  // real normal buffer, and still selects only the actual front blouse.
  const projectionAnatomy={...posed,nx:new Float32Array(n),ny:new Float32Array(n),nz:new Float32Array(n).fill(1)};
  const rawProjection=projectDecal(projectionAnatomy,{rgba:Buffer.from([...navy,255]),width:1,height:1},null,
    {centre:frame.centre,widthM:frame.widthM,heightM:frame.heightM,normal:[0,0,1],front:[1,0,0],down:[0,-1,0],select:selection});
  const aaM=1.5*Math.sqrt(frame.widthM*frame.heightM/rawProjection.metrics.pixels);
  const projection=projectDecal(projectionAnatomy,{rgba:Buffer.from([...navy,255]),width:1,height:1},null,
    {centre:frame.centre,widthM:frame.widthM+aaM,heightM:frame.heightM+aaM,normal:[0,0,1],front:[1,0,0],down:[0,-1,0],select:selection});
  const rgba=Buffer.from(clean),bar=new Uint8Array(n),support=projection.footprint,coverage=new Uint8Array(n);
  for(let i=0;i<n;i++)if(support[i]){
    const dx=frame.widthM/2-Math.abs(posed.x[i]-frame.centre[0]),dy=frame.heightM/2-Math.abs(posed.y[i]-frame.centre[1]);
    const alpha=Math.min(1,Math.max(0,dx/aaM+.5))*Math.min(1,Math.max(0,dy/aaM+.5));
    coverage[i]=Math.round(alpha*255);bar[i]=Number(alpha>=.5);
    for(let k=0;k<3;k++)rgba[i*4+k]=Math.round(clean[i*4+k]*(1-alpha)+navy[k]*alpha);
  }
  const changed=Uint8Array.from(repair,(v,i)=>Number(v||support[i])),mask=padding(a,rgba,changed);
  const oldMask=patchGutters(a.island,repair,a.width,a.height,8);
  const surface=(x,y)=>{const ids=[];for(let i=0;i<n;i++)if(front(i)&&Math.abs(posed.x[i]-x)<.004&&Math.abs(posed.y[i]-y)<.004)ids.push(i);assert(ids.length);return[x,y,median(ids.map(i=>posed.z[i]))];};
  const anchors={sternum:surface(frame.sternumX,frame.centre[1]),bar:surface(frame.centre[0],frame.centre[1]),lapel:frame.lapelTip};
  return{...old,posed,frame,navy,chest,repair,oldMask,cleanMask,bar,support,coverage,mask,clean,painted:rgba,
    barMetadata:{frame,anchors,navy,navySampleCount:collar.length,navySample:'component median of source collar-band texels, excluding old decal',
      corePixels:count(bar),aaWidthM:aaM,aaTexels:1.5,repairPixels:count(repair),extraOldPixels:ids.filter(i=>!old.core[i]).length,
      donorCount:donors.length,donorUsed:donorUsed.size,repairMethod:'12 nearest real blouse texels in posed 3D + 160 masked harmonic sweeps; chart-owned padding',
      recoveredClothTone:{space:'encoded sRGB levels',maximum:toneMax,mean:toneSum/ids.length,featherM:.008,reason:'native daylight linear-luminance continuity; full only'},
      oldMaskSha256:sha256(oldMask),barMaskSha256:sha256(bar),sourceHeightM:a.heightM}};
}

export async function makeBar(bytes,prepared){
  prepared??=await prepareBar(bytes);
  const png=await getSharp()(prepared.painted,{raw:{width:prepared.width,height:prepared.height,channels:4}})
    .png({compressionLevel:6,adaptiveFiltering:false,palette:false}).toBuffer();
  return replaceAlbedoExact(bytes,png);
}

// Components are measured in posed front space, rather than counting UV-chart
// fragments as separate badges. Each sample covers its estimated texel area;
// a lite UV texel is wider than the 1 mm measurement grid.
export function chestComponents(rgba,p){
  const w=440,h=150,step=.001,x0=p.frame.sternumX-.22,y0=p.frame.lapelTip[1]-.005,grid=new Uint8Array(w*h);
  for(let i=0;i<p.core.length;i++)if(p.anatomy.island[i]&&p.chest[i]&&p.anatomy.z[i]>.02&&p.anatomy.nz[i]>.1&&p.anatomy.arm[i]<.3&&isNavy(rgba,i)){
    const x=Math.floor((p.posed.x[i]-x0)/step),y=Math.floor((y0-p.posed.y[i])/step);
    const radius=p.width===1024?2:1;
    if(x>=0&&x<w&&y>=0&&y<h)for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++)if(x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h)grid[(y+dy)*w+x+dx]=1;
  }
  const seen=new Uint8Array(grid.length),rows=[];
  for(let i=0;i<grid.length;i++)if(grid[i]&&!seen[i]){
    const q=[i];seen[i]=1;let xMin=w,xMax=0,yMin=h,yMax=0;
    for(let head=0;head<q.length;head++){const j=q[head],x=j%w,y=Math.floor(j/w);xMin=Math.min(xMin,x);xMax=Math.max(xMax,x);yMin=Math.min(yMin,y);yMax=Math.max(yMax,y);
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h){const k=j+dy*w+dx;if(grid[k]&&!seen[k]){seen[k]=1;q.push(k);}}
    }rows.push({pixels:q.length,widthM:(xMax-xMin+1)*step,heightM:(yMax-yMin+1)*step,centreLeftM:(xMin+xMax+1)*step/2+x0-p.frame.sternumX,topBelowLapelM:(yMin+.5)*step+.005,bounds:[xMin,yMin,xMax,yMax]});
  }return rows.sort((a,b)=>b.pixels-a.pixels);
}

export async function auditBar(before,candidate,p){
  p??=await prepareBar(before);const after=await albedo(candidate),g=p.glb.json,v=g.bufferViews[g.images[p.index].bufferView];
  assert.equal(candidate.length,before.length,'GLB allocation changed');
  const start=20+before.readUInt32LE(12)+8+(v.byteOffset??0),end=start+v.byteLength;
  assert(before.subarray(0,start).equals(candidate.subarray(0,start))&&before.subarray(end).equals(candidate.subarray(end)),'non-albedo GLB bytes changed');
  assert.deepEqual(after.glb.json,g,'GLB JSON changed');
  const pngBefore=imageBytes(p.glb,p.index),pngAfter=imageBytes(after.glb,after.index);
  assert(pngBefore.subarray(0,33).equals(pngAfter.subarray(0,33)),'PNG IHDR changed');
  const zlib=bytes=>{for(let i=8;i<bytes.length;i+=12+bytes.readUInt32BE(i))if(bytes.toString('ascii',i+4,i+8)==='IDAT')return bytes.subarray(i+8,i+10).toString('hex');};
  assert.equal(zlib(pngAfter),zlib(pngBefore),'PNG compression class changed');
  let outside=0,alpha=0,ghost=0,barMismatch=0,changedPixels=0;
  const diff=new Uint8Array(p.mask.length);
  for(let i=0;i<p.mask.length;i++){
    if([0,1,2,3].some(k=>p.rgba[i*4+k]!==after.rgba[i*4+k])){changedPixels++;diff[i]=1;if(!p.mask[i])outside++;}
    if(p.rgba[i*4+3]!==after.rgba[i*4+3])alpha++;
    if(p.repair[i]&&!p.support[i]&&isNavy(after.rgba,i))ghost++;
    if(p.support[i]&&[0,1,2].some(k=>after.rgba[i*4+k]!==p.painted[i*4+k]))barMismatch++;
  }
  assert.equal(outside,0,'changed pixel outside repair/bar masks');assert.equal(alpha,0,'alpha changed');
  assert.equal(ghost,0,'old navy patch remains outside the new bar');
  assert.equal(barMismatch,0,'candidate does not contain the measured bar');
  const components=chestComponents(after.rgba,p);
  assert.equal(components.length,1,'chest must contain exactly one navy component');
  const c=components[0];assert(c.widthM>=.07&&c.widthM<=.10,'bar width outside 7-10 cm');assert(c.heightM>=.015&&c.heightM<=.028,'bar height outside 1.5-2.8 cm');
  assert(c.widthM/c.heightM>=3&&c.widthM/c.heightM<=5.5,'bar aspect outside 3-5.5');assert(c.centreLeftM>=.04&&c.centreLeftM<=.09,'bar centre outside wearer-left band');
  assert(c.topBelowLapelM>=.005&&c.topBelowLapelM<=.04,'bar top outside lapel gap band');
  const views=g.bufferViews.map((view,i)=>{
    if(i===g.images[p.index].bufferView)return{index:i,role:'only changed albedo'};
    const s=view.extensions?.EXT_meshopt_compression??view,a=p.glb.bin.subarray(s.byteOffset??0,(s.byteOffset??0)+s.byteLength),b=after.glb.bin.subarray(s.byteOffset??0,(s.byteOffset??0)+s.byteLength);
    assert(a.equals(b),'bufferView changed '+i);return{index:i,bytes:s.byteLength,sha256:sha256(a),identical:true};
  });
  const jsonKeys=Object.keys(g).map(key=>{const beforeHash=sha256(Buffer.from(JSON.stringify(g[key]))),afterHash=sha256(Buffer.from(JSON.stringify(after.glb.json[key])));assert.equal(afterHash,beforeHash,'JSON key changed '+key);return{key,beforeSha256:beforeHash,afterSha256:afterHash,identical:true};});
  return{diff,report:{beforeSha256:sha256(before),afterSha256:sha256(candidate),changedPixels,outsideMask:outside,changedAlpha:alpha,oldNavyRemaining:ghost,barMismatch,components,
    jsonBytesIdentical:true,jsonKeysIdentical:Object.keys(g),jsonKeys,allOtherBinBytesIdentical:true,bufferViews:views,
    compression:{albedo:'lossless PNG RGBA8',zlibHeader:zlib(pngAfter),exactImageAllocation:v.byteLength,ihdrIdentical:true},...p.barMetadata}};
}
