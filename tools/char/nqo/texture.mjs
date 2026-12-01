import { rgbToLab, labToRgb, deltaE2000, getSharp, dilateIslands } from '../../npc4_lite_rebuild.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const hexRgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
function histMedian(hist,n){let s=0;for(let i=0;i<hist.length;i++){s+=hist[i];if(s>=(n+1)/2)return i;}return 0;}
export function regionMedian(rgba,mask){
  const h=[new Uint32Array(256),new Uint32Array(256),new Uint32Array(256)];let n=0;
  for(let i=0;i<mask.length;i++)if(mask[i]){for(let k=0;k<3;k++)h[k][rgba[i*4+k]]++;n++;}
  return n?h.map(x=>histMedian(x,n)):null;
}
// Only same-region samples contribute: cloth folds survive and adjacent skin,
// stitching and occupied UV islands never become gutter seeds or destinations.
export function repairRegionTexels(rgba,width,height,mask,island,{protectedMask=new Uint8Array(mask.length),gutterRadius=8,maxDeltaL=12,fillHoles=true}={}){
  const count=width*height;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||rgba.length!==count*4||mask.length!==count||island.length!==count||protectedMask.length!==count)throw Error('NQOCFUFU region repair dimensions');
  if(!Number.isInteger(gutterRadius)||gutterRadius<0||!Number.isFinite(maxDeltaL)||maxDeltaL<=0)throw Error('NQOCFUFU region repair limits');
  const active=Uint8Array.from(mask,(v,i)=>Number(v&&island[i]&&!protectedMask[i])),out=Buffer.from(rgba);
  const neighbours=(i,visit)=>{const x=i%width,y=Math.floor(i/width);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if((!dx&&!dy)||x+dx<0||x+dx>=width||y+dy<0||y+dy>=height)continue;const j=i+dy*width+dx;if(active[j])visit(j);}};
  // Colour-selected masks omit the very white/pink flecks being repaired.
  // Close only tiny enclosed holes, never grow across an island boundary.
  if(fillHoles){const holes=[];for(let i=0;i<count;i++)if(!active[i]&&island[i]&&!protectedMask[i]){let n=0;neighbours(i,()=>n++);if(n>=5)holes.push(i);}for(const i of holes)active[i]=1;}
  const lightness=new Float32Array(count);for(let i=0;i<count;i++)if(active[i])lightness[i]=rgbToLab(...out.subarray(i*4,i*4+3))[0];
  let repaired=0,passes=0,worst=0;
  for(;passes<64;passes++){
    let changes=0;worst=0;
    for(let i=0;i<count;i++)if(active[i]){let sum=0,n=0;const samples=[];neighbours(i,j=>{sum+=lightness[j];n++;samples.push(j);});if(!n)continue;
      const delta=Math.abs(lightness[i]-sum/n);worst=Math.max(worst,delta);if(delta<=maxDeltaL)continue;
      const rgb=[0,1,2].map(k=>passes<4?samples.map(j=>out[j*4+k]).sort((a,b)=>a-b)[Math.floor((n-1)/2)]:Math.round(samples.reduce((s,j)=>s+out[j*4+k],0)/n));
      // Apply in raster order: simultaneous replacements can alternate forever
      // across a two-texel UV seam (each side copies the other's old value).
      for(let k=0;k<3;k++)out[i*4+k]=rgb[k];lightness[i]=rgbToLab(...rgb)[0];changes++;
    }
    if(!changes)break;
    repaired+=changes;
  }
  // Fail closed on a region which cannot meet the requested local bound.
  worst=0;for(let i=0;i<count;i++)if(active[i]){let sum=0,n=0;neighbours(i,j=>{sum+=lightness[j];n++;});if(n)worst=Math.max(worst,Math.abs(lightness[i]-sum/n));}
  if(worst>maxDeltaL+1e-5)throw Error('NQOCFUFU despeckle did not converge: dL*='+worst);
  const filled=gutterRadius?dilateIslands(out,width,height,active,gutterRadius):out,grown=gutterRadius?dilateMask(active,width,height,gutterRadius):active;let gutterPixels=0;
  for(let i=0;i<count;i++)if(grown[i]&&!island[i]&&!protectedMask[i]){filled.copy(out,i*4,i*4,i*4+4);gutterPixels++;}
  return{rgba:out,mask:active,repaired,gutterPixels,maxDeltaL:worst,passes,method:'masked Lab outlier median before L* remap; garment-only empty UV gutters'};
}
export function shiftColourRegion(rgba,mask,target,{minimum=2000,outfit,region,repair}={}){
  if(rgba.length!==mask.length*4 || target.length!==3)throw Error('NQOC colour dimensions');
  const sourceCount=mask.reduce((n,v)=>n+Number(!!v),0);
  if(sourceCount<minimum)return{rgba:Buffer.from(rgba),count:sourceCount,skipped:'fewer than '+minimum+' texels',median:regionMedian(rgba,mask)};
  let textureRepair,repairContext;
  const width=repair?.width??Math.sqrt(mask.length),height=repair?.height??width;
  if((repair||(['P1','P2'].includes(outfit)&&region==='trousers'))&&Number.isInteger(width)&&width*height===mask.length){
    const island=repair?.island??new Uint8Array(mask.length).fill(1),cleaned=repairRegionTexels(rgba,width,height,mask,island,{...repair,maxDeltaL:repair?.maxDeltaL??3,gutterRadius:0});
    rgba=cleaned.rgba;mask=cleaned.mask;const{rgba:ignored,mask:ignoredMask,...receipt}=cleaned;textureRepair=receipt;
    repairContext={island,options:{...repair,maxDeltaL:12,gutterRadius:repair?.gutterRadius??0,fillHoles:false}};
  }
  const out=Buffer.from(rgba),h=[new Uint32Array(10001),new Uint32Array(25601),new Uint32Array(25601)];let n=0;
  for(let i=0;i<mask.length;i++)if(mask[i]){const lab=rgbToLab(...rgba.subarray(i*4,i*4+3));for(let k=0;k<3;k++)h[k][clamp(Math.round((lab[k]+(k?128:0))*100),0,h[k].length-1)]++;n++;}
  if(n<minimum)return{rgba:out,count:n,skipped:'fewer than '+minimum+' texels',median:regionMedian(rgba,mask)};
  const authorised=new Set(['P1/trousers','P2/navy','P2/trousers','P3/gown','P4/gown']).has(outfit+'/'+region),lightnessClamp=[.75,authorised?4:1.35];
  const median=h.map((x,k)=>histMedian(x,n)/100-(k?128:0)),goal=rgbToLab(...target),ratio=clamp(goal[0]/Math.max(.01,median[0]),...lightnessClamp);
  for(let i=0;i<mask.length;i++)if(mask[i]){const lab=rgbToLab(...rgba.subarray(i*4,i*4+3)),rgb=labToRgb(lab[0]*ratio,lab[1]+goal[1]-median[1],lab[2]+goal[2]-median[2]);for(let k=0;k<3;k++)out[i*4+k]=rgb[k];}
  if(repairContext){const final=repairRegionTexels(out,width,height,mask,repairContext.island,repairContext.options);final.rgba.copy(out);Object.assign(textureRepair,{maxDeltaLAfterRemap:final.maxDeltaL,postRepaired:final.repaired,gutterPixels:final.gutterPixels});}
  return{rgba:out,count:n,median:regionMedian(out,mask),labMedianBefore:median,target,lightnessRatio:ratio,lightnessClamp,...(textureRepair?{textureRepair}:{}),...(authorised?{authorization:'NQOCFU O2 task 3: '+outfit+'/'+region+' only; upper L* ratio 4'}:{})};
}
export function protectSkinTexels(source,edited,sourceMask){
  if(source.length!==edited.length||source.length!==sourceMask.length*4)throw Error('NQOCFU source skin mask dimensions');
  const out=Buffer.from(edited);for(let i=0;i<sourceMask.length;i++)if(sourceMask[i])source.copy(out,i*4,i*4,i*4+4);return out;
}
export function skinGutters(rgba,width,height,sourceSkinMask,island,radius=8){
  if(rgba.length!==width*height*4||sourceSkinMask.length!==width*height||island.length!==width*height)throw Error('NQOCFU skin gutter dimensions');
  const grown=dilateMask(sourceSkinMask,width,height,radius),filled=dilateIslands(rgba,width,height,sourceSkinMask,radius),out=Buffer.from(rgba);let pixels=0;
  for(let i=0;i<island.length;i++)if(grown[i]&&!island[i]){filled.copy(out,i*4,i*4,i*4+4);pixels++;}
  return{rgba:out,pixels,radius,method:'source skin seeds only; empty UV gutters only; occupied skin/hair/cloth byte-equal'};
}
export function logoAlpha(rgba,width,height){
  if(rgba.length!==width*height*4)throw Error('NQOC logo dimensions');
  const out=Buffer.from(rgba),seen=new Uint8Array(width*height),queue=new Int32Array(width*height);let head=0,tail=0;
  const white=i=>{const r=rgba[i*4],g=rgba[i*4+1],b=rgba[i*4+2];return Math.min(r,g,b)>=235 && Math.max(r,g,b)-Math.min(r,g,b)<=20;};
  const seed=i=>{if(!seen[i]&&white(i)){seen[i]=1;queue[tail++]=i;}};
  for(let x=0;x<width;x++){seed(x);seed((height-1)*width+x);}for(let y=0;y<height;y++){seed(y*width);seed(y*width+width-1);}
  while(head<tail){const i=queue[head++],x=i%width,y=Math.floor(i/width);out[i*4+3]=0;for(const [dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]])if(x+dx>=0&&x+dx<width&&y+dy>=0&&y+dy<height)seed(i+dy*width+dx);}
  return out;
}
export async function cleanLogo(bytes){
  const sharp=getSharp(),source=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true}),{width,height}=source.info;
  const denoised=await sharp(source.data,{raw:{width,height,channels:4}}).median(3).raw().toBuffer();
  const alpha=logoAlpha(denoised,width,height);let delta=0,count=0;
  for(let i=0;i<width*height;i++)if(alpha[i*4+3]===255){delta+=deltaE2000(rgbToLab(...source.data.subarray(i*4,i*4+3)),rgbToLab(...alpha.subarray(i*4,i*4+3)));count++;}
  const h=Math.round(512*height/width),result=await sharp(alpha,{raw:{width,height,channels:4}}).resize(512,h).raw().toBuffer();
  const resizedSource=await sharp(source.data,{raw:{width,height,channels:4}}).resize(512,h).raw().toBuffer();
  let resizedDelta=0,resizedCount=0;for(let i=0;i<512*h;i++)if(result[i*4+3]===255){resizedDelta+=deltaE2000(rgbToLab(...resizedSource.subarray(i*4,i*4+3)),rgbToLab(...result.subarray(i*4,i*4+3)));resizedCount++;}
  const aspectErrorPct=100*Math.abs((512/h)/(width/height)-1),meanDeltaE2000=resizedDelta/resizedCount,denoiseDeltaE2000=delta/count;
  if(aspectErrorPct>.5 || meanDeltaE2000>3)throw Error('NQOC logo cleaning fidelity '+JSON.stringify({aspectErrorPct,meanDeltaE2000}));
  return{rgba:result,width:512,height:h,png:await sharp(result,{raw:{width:512,height:h,channels:4}}).png().toBuffer(),metrics:{width:512,height:h,aspectErrorPct,meanDeltaE2000,opaqueSamples:resizedCount,denoiseDeltaE2000,source:'owner-permitted school logo 14/11/2026',method:'JPEG median3; border-only white flood-fill; enclosed whites retained'}};
}
export function dilateMask(mask,width,height,radius){
  const out=Uint8Array.from(mask),distance=new Uint16Array(mask.length).fill(65535),queue=new Int32Array(mask.length);let head=0,tail=0;
  for(let i=0;i<mask.length;i++)if(mask[i]){distance[i]=0;queue[tail++]=i;}
  while(head<tail){const i=queue[head++],d=distance[i],x=i%width,y=Math.floor(i/width);if(d>=radius)continue;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(x+dx<0||x+dx>=width||y+dy<0||y+dy>=height)continue;const j=i+dy*width+dx;if(distance[j]!==65535)continue;distance[j]=d+1;queue[tail++]=j;out[j]=1;}}
  return out;
}
export function applyDecal(rgba,width,height,overlay,footprint,radius=8,island=null){
  if(rgba.length!==width*height*4||overlay.length!==rgba.length||footprint.length!==width*height)throw Error('NQOC decal dimensions');
  const out=Buffer.from(rgba);let n=0;
  for(let i=0;i<footprint.length;i++)if(footprint[i]){const alpha=overlay[i*4+3]/255;if(alpha>0)n++;for(let k=0;k<3;k++)out[i*4+k]=Math.round(overlay[i*4+k]*alpha+rgba[i*4+k]*(1-alpha));}
  if(!n)return out;
  const dilated=dilateIslands(out,width,height,footprint,radius);
  // Dilation fills UV gutters. Existing cloth texels outside the projection
  // footprint must not acquire blue ink or a larger physical decal.
  if(island){if(island.length!==footprint.length)throw Error('NQOC island dimensions');for(let i=0;i<island.length;i++)if(island[i]&&!footprint[i])for(let k=0;k<4;k++)dilated[i*4+k]=out[i*4+k];}
  return dilated;
}
// Advancing-distance inpaint: take nearby unmasked shirt samples with inverse
// distance weights, then advance inward. The caller supplies the anatomical band.
export function patchChest(rgba,width,height,band,{darkPatch=false,forcedMask=null}={}){
  const seed=new Uint8Array(width*height);let navyPixels=0,exactRuleNavyPixels=0;
  for(let i=0;i<seed.length;i++)if(band[i]){const[r,g,b]=rgba.subarray(i*4,i*4+3);const exact=b>r+22&&b>55&&r<100&&g<110;if(exact)exactRuleNavyPixels++;if(forcedMask?.[i]||exact||(darkPatch&&b>r+18&&b>30&&r<100&&g<110)){seed[i]=1;navyPixels++;}}
  if(!navyPixels)return{rgba:Buffer.from(rgba),navyPixels:0,maskedPixels:0,remaining:0};
  const mask=dilateMask(seed,width,height,6),out=Buffer.from(rgba),known=new Uint8Array(mask.length),queue=[];
  for(let i=0;i<mask.length;i++){if(mask[i]&&!band[i])mask[i]=0;known[i]=Number(!mask[i]);}
  const distance=new Int16Array(mask.length).fill(-1);
  for(let i=0;i<mask.length;i++)if(mask[i]){const x=i%width,y=Math.floor(i/width);if([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>x+dx>=0&&x+dx<width&&y+dy>=0&&y+dy<height&&!mask[i+dy*width+dx])){distance[i]=0;queue.push(i);}}
  for(let at=0;at<queue.length;at++){
    const i=queue[at],x=i%width,y=Math.floor(i/width),sum=[0,0,0];let total=0;
    for(let dy=-9;dy<=9;dy++)for(let dx=-9;dx<=9;dx++){const j=i+dy*width+dx;if((!dx&&!dy)||x+dx<0||x+dx>=width||y+dy<0||y+dy>=height||!known[j]||!band[j])continue;const[r,g,b]=out.subarray(j*4,j*4+3);if(Math.min(r,g,b)<130||Math.max(r,g,b)-Math.min(r,g,b)>45)continue;const w=1/(dx*dx+dy*dy);for(let k=0;k<3;k++)sum[k]+=out[j*4+k]*w;total+=w;}
    if(!total)throw Error('NQOC chest inpaint has no white boundary sample');
    for(let k=0;k<3;k++)out[i*4+k]=Math.round(sum[k]/total);known[i]=1;
    for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const j=i+dy*width+dx;if(x+dx<0||x+dx>=width||y+dy<0||y+dy>=height||!mask[j]||distance[j]>=0)continue;distance[j]=distance[i]+1;queue.push(j);}
  }
  let remaining=0;for(let i=0;i<band.length;i++)if(band[i]){const[r,g,b]=out.subarray(i*4,i*4+3);if(b>r+22&&b>55&&r<100&&g<110)remaining++;}
  return{rgba:out,navyPixels,exactRuleNavyPixels,darkPatchSupplement:darkPatch,maskedPixels:mask.reduce((s,v)=>s+v,0),remaining,method:'distance-front inverse-distance inpaint, radius9; 7x7 dilation twice'};
}
