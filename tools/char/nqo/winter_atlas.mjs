// Own-chart colour gutters and bounded, winter-only median selection.
import { inspectGLB } from '../../npcm/validate.mjs';
import { writeGlb } from '../../lib/glb_io.mjs';
import { rgbToLab,labToRgb,getSharp } from '../../npc4_lite_rebuild.mjs';
import { shiftColourRegion,regionMedian } from './texture.mjs';
export function chartLabels(glb,width,height){
  const model=inspectGLB(writeGlb(glb)),p=model.json.meshes[0].primitives[0],uv=model.accessor(p.attributes.TEXCOORD_0),pos=model.accessor(p.attributes.POSITION),idx=model.accessor(p.indices),n=uv.length/2,parent=Int32Array.from({length:n},(_,i)=>i),duplicates=new Map();
  const find=a=>{while(parent[a]!==a){parent[a]=parent[parent[a]];a=parent[a];}return a;},join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a;};
  for(let i=0;i<n;i++){
    const key=[...pos.slice(i*3,i*3+3),...uv.slice(i*2,i*2+2)].map(v=>Math.round(v*1e6)).join(',');
    if(duplicates.has(key))join(i,duplicates.get(key));else duplicates.set(key,i);
  }
  for(let t=0;t<idx.length;t+=3){join(idx[t],idx[t+1]);join(idx[t],idx[t+2]);}
  const ids=new Map(),labels=new Int32Array(width*height);let overlaps=0;
  for(let t=0;t<idx.length;t+=3){
    const root=find(idx[t]);if(!ids.has(root))ids.set(root,ids.size+1);const label=ids.get(root),[ia,ib,ic]=idx.slice(t,t+3),ax=uv[ia*2]*width,ay=uv[ia*2+1]*height,bx=uv[ib*2]*width,by=uv[ib*2+1]*height,cx=uv[ic*2]*width,cy=uv[ic*2+1]*height,den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if(Math.abs(den)<1e-9)continue;
    for(let y=Math.max(0,Math.floor(Math.min(ay,by,cy)));y<=Math.min(height-1,Math.ceil(Math.max(ay,by,cy)));y++)for(let x=Math.max(0,Math.floor(Math.min(ax,bx,cx)));x<=Math.min(width-1,Math.ceil(Math.max(ax,bx,cx)));x++){
      const a=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/den,b=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/den,c=1-a-b;if(Math.min(a,b,c)<-1e-7)continue;
      const i=y*width+x;if(labels[i]&&labels[i]!==label)overlaps++;labels[i]=label;
    }
  }
  return{labels,charts:ids.size,overlaps};
}
export function erodeLabels(labels,width,height,radius=2){
  let mask=Uint8Array.from(labels,v=>Number(v>0));
  for(let pass=0;pass<radius;pass++){
    const next=new Uint8Array(mask.length);
    for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
      const i=y*width+x,id=labels[i];if(!mask[i])continue;let inside=true;
      for(let dy=-1;dy<=1&&inside;dy++)for(let dx=-1;dx<=1;dx++)if(!mask[i+dy*width+dx]||labels[i+dy*width+dx]!==id){inside=false;break;}
      next[i]=Number(inside);
    }mask=next;
  }return mask;
}
export function ownIslandGutters(rgba,width,height,labels,{radius=12,trim=2,protectedPixels}={}){
  if(radius<8||radius>16||trim<0||trim>2||rgba.length!==labels.length*4)throw Error('NQOCW gutter bounds/dimensions');
  const n=labels.length,interior=erodeLabels(labels,width,height,trim),donor=new Int32Array(n).fill(-1),distance=new Int16Array(n).fill(-1),queue=new Int32Array(n),seeded=new Set();let head=0,tail=0,trimmed=0,filled=0;
  const seed=i=>{donor[i]=i;distance[i]=0;queue[tail++]=i;seeded.add(labels[i]);};
  for(let i=0;i<n;i++)if(interior[i])seed(i);
  // Sub-four-pixel charts have no interior: keep their own source colour.
  const fallback=new Set();for(let i=0;i<n;i++)if(labels[i]&&!seeded.has(labels[i]))fallback.add(labels[i]);
  for(let i=0;i<n;i++)if(fallback.has(labels[i]))seed(i);
  const walk=(i,fn)=>{const x=i%width,y=Math.floor(i/width);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if((dx||dy)&&x+dx>=0&&x+dx<width&&y+dy>=0&&y+dy<height)fn(i+dy*width+dx);};
  while(head<tail){const i=queue[head++];walk(i,j=>{if(distance[j]>=0||labels[j]!==labels[i])return;donor[j]=donor[i];distance[j]=distance[i]+1;queue[tail++]=j;});}
  const out=Buffer.from(rgba);
  for(let i=0;i<n;i++)if(labels[i]&&!interior[i]&&donor[i]>=0&&!protectedPixels?.[i]){rgba.copy(out,i*4,donor[i]*4,donor[i]*4+4);trimmed++;}
  // Multi-source Voronoi growth never overwrites any occupied neighbour chart.
  // Each gutter texel copies the colour of its own nearest original island.
  head=0;tail=0;distance.fill(-1);donor.fill(-1);
  for(let i=0;i<n;i++)if(labels[i]){distance[i]=0;donor[i]=i;queue[tail++]=i;}
  while(head<tail){const i=queue[head++];if(distance[i]>=radius)continue;walk(i,j=>{if(distance[j]>=0)return;distance[j]=distance[i]+1;donor[j]=donor[i];queue[tail++]=j;});}
  for(let i=0;i<n;i++)if(!labels[i]&&donor[i]>=0){out.copy(out,i*4,donor[i]*4,donor[i]*4+4);filled++;}
  return{rgba:out,report:{radiusPx:radius,trimPx:trim,trimmed,filled,thinCharts:fallback.size,method:'chart-constrained nearest interior colour; outward Voronoi dilation into unoccupied texels only; bright chart fringe trimmed at most two pixels'}};
}
export function winterShiftRegion(rgba,region,id,width,height){
  if(!['P7','P8'].includes(id)||!['jacket-navy','trousers'].includes(region.name))return shiftColourRegion(rgba,region.mask,region.target,{outfit:id,region:region.name});
  const labels=Int32Array.from(region.mask),inside=erodeLabels(labels,width,height,2),count=inside.reduce((s,v)=>s+v,0),medianMask=count>=2000?inside:region.mask;
  const result=shiftColourRegion(rgba,medianMask,region.target,{outfit:id,region:region.name});if(result.skipped)return result;
  const out=Buffer.from(rgba),goal=rgbToLab(...region.target);
  for(let i=0;i<region.mask.length;i++)if(region.mask[i]){
    const lab=rgbToLab(...rgba.subarray(i*4,i*4+3)),rgb=labToRgb(lab[0]*result.lightnessRatio,lab[1]+goal[1]-result.labMedianBefore[1],lab[2]+goal[2]-result.labMedianBefore[2]);for(let k=0;k<3;k++)out[i*4+k]=rgb[k];
  }
  return{...result,rgba:out,median:regionMedian(out,region.mask),selection:{method:'P7/P8 dark-region median excludes at most two edge texels; transform and audit cover the complete original region',interiorTexels:count,medianTexels:medianMask.reduce((s,v)=>s+v,0)},unclampedLightnessRatio:goal[0]/Math.max(.01,result.labMedianBefore[0]),lightnessClamp:[.75,1.35]};
}
// Stripe membership is dark versus white cloth. Requiring B > 55 would
// wrongly discard the near-black navy source and invent edges after colour.
const navy=(rgba,i)=>rgbToLab(...rgba.subarray(i*4,i*4+3))[0]<60;
export function stripeGate(source,output,a,labels){
  const {width,height}=a,n=a.island.length,band=new Uint8Array(n);let count=0,sourceNavy=0,outputNavy=0;
  for(let i=0;i<n;i++)if(a.island[i]&&a.skin[i]<.25&&a.y[i]/a.heightM>=.50&&a.y[i]/a.heightM<=.88){band[i]=1;count++;sourceNavy+=Number(navy(source,i));outputNavy+=Number(navy(output,i));}
  const interior=labels?erodeLabels(labels,width,height,2):band;
  const edges=rgba=>{const mask=new Uint8Array(n);for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){const i=y*width+x;if(!band[i]||!interior[i])continue;for(const d of [-1,1,-width,width])if(band[i+d]&&interior[i+d]&&(!labels||labels[i]===labels[i+d])&&navy(rgba,i)!==navy(rgba,i+d)){mask[i]=1;break;}}return mask;};
  const from=edges(source),to=edges(output),distances=mask=>{
    const d=new Int16Array(n).fill(32767),q=new Int32Array(n);let h=0,t=0;for(let i=0;i<n;i++)if(mask[i]){d[i]=0;q[t++]=i;}
    while(h<t){const i=q[h++],x=i%width,y=Math.floor(i/width);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(x+dx<0||x+dx>=width||y+dy<0||y+dy>=height)continue;const j=i+dy*width+dx;if(d[j]!==32767)continue;d[j]=d[i]+1;q[t++]=j;}}return d;
  },df=distances(from),dt=distances(to);let max=0,edgesMeasured=0;
  for(let i=0;i<n;i++){if(from[i]){max=Math.max(max,dt[i]);edgesMeasured++;}if(to[i])max=Math.max(max,df[i]);}
  const differencePoints=100*Math.abs(sourceNavy-outputNavy)/count;
  return{sourceNavyPct:100*sourceNavy/count,outputNavyPct:100*outputNavy/count,differencePoints,edgeMaxPx:max,edgesMeasured,pass:edgesMeasured>0&&differencePoints<=3&&max<=2,method:'whole jacket navy fraction; symmetric exact Chebyshev stripe-edge distance within the same UV chart, excluding only the explicitly trimmed two-pixel chart fringe'};
}
export function brightPixelGate(rgba,mask){
  let count=0,bright=0;for(let i=0;i<mask.length;i++)if(mask[i]){count++;if(rgbToLab(...rgba.subarray(i*4,i*4+3))[0]>60)bright++;}
  return{pixels:count,bright,percent:count?100*bright/count:null,pass:count>0&&100*bright/count<=.1,threshold:'L* > 60, at most 0.1 percent'};
}
export async function encodeWinterBase(rgba,width,height){
  return getSharp()(rgba,{raw:{width,height,channels:4}}).removeAlpha().jpeg({quality:100,chromaSubsampling:'4:4:4'}).toBuffer();
}
export function snapWinterStripes(source,edited,a,labels){
  const {width,height}=a,n=labels.length,interior=erodeLabels(labels,width,height,2),dark=new Uint8Array(n),light=new Uint8Array(n),edge=new Uint8Array(n),out=Buffer.from(edited);
  for(let i=0;i<n;i++)if(interior[i]&&a.skin[i]<.25&&a.y[i]/a.heightM>=.50&&a.y[i]/a.heightM<=.88)(navy(source,i)?dark:light)[i]=1;
  const darkColour=regionMedian(edited,dark),lightColour=regionMedian(edited,light);let pixels=0;
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
    const i=y*width+x;if(!dark[i]&&!light[i])continue;
    if(navy(source,i)!==navy(edited,i))edge[i]=1;
    for(const d of [-1,1,-width,width])if(interior[i+d]&&labels[i]===labels[i+d]&&(dark[i+d]||light[i+d])&&dark[i]!==dark[i+d]){
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(x+dx>=0&&x+dx<width&&y+dy>=0&&y+dy<height){const j=i+dy*width+dx;if(labels[j]===labels[i]&&interior[j]&&(dark[j]||light[j]))edge[j]=1;}
    }
  }
  for(let i=0;i<n;i++)if(edge[i]){out.set(dark[i]?darkColour:lightColour,i*4);pixels++;}
  return{rgba:out,report:{pixels,edgeRadiusPx:2,darkColour,lightColour,method:'source stripe step retained in same-chart interior; two-pixel flat colour edge before 4:4:4 JPEG; chart fringes keep own-island gutter repair'}};
}
export function restoreWinterDarkFringe(source,edited,regions,a,labels,id){
  const interior=erodeLabels(labels,a.width,a.height,2),out=Buffer.from(edited);let pixels=0;
  for(const region of regions.filter(r=>['jacket-navy','trousers'].includes(r.name))){
    const own=winterShiftRegion(source,region,id,a.width,a.height).rgba;
    for(let i=0;i<labels.length;i++)if(region.mask[i]&&!interior[i]&&rgbToLab(...source.subarray(i*4,i*4+3))[0]<40&&rgbToLab(...out.subarray(i*4,i*4+3))[0]>50){own.copy(out,i*4,i*4,i*4+4);pixels++;}
  }
  return{rgba:out,report:{pixels,maximumChartFringePx:2,method:'trim resize-contaminated bright fringe using the same texel own pre-codec source colour and unchanged Lab clamp; source dark L*<40, contaminated L*>50'}};
}
