// Float32, linear-light processing. No modification of source images.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require=createRequire(import.meta.url);
let sharp;
try { sharp=require('sharp'); } catch { sharp=createRequire(new URL('../../server/package.json',import.meta.url))('sharp'); }
export { sharp };
export const rulesURL=new URL('./tex_rules.json',import.meta.url);
export async function readRules() {return JSON.parse(await fs.readFile(rulesURL,'utf8'));}
export const toLinear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
export const toSRGB=v=>v<=.0031308?v*12.92:1.055*Math.max(0,v)**(1/2.4)-.055;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const quantile=(values,q)=>{if(!values.length)return 0;values.sort((a,b)=>a-b);return values[Math.min(values.length-1,Math.floor(q*(values.length-1)))];};
const axisWrap=(tiling,axis)=>tiling===true||(tiling==='u'&&axis===0);
function at(v,n,wrap) {return wrap?((v%n)+n)%n:Math.max(0,Math.min(n-1,v));}
function luminance(rgb,w,h) {const out=new Float32Array(w*h);for(let i=0;i<out.length;i++)out[i]=rgb[i*3]*.2126+rgb[i*3+1]*.7152+rgb[i*3+2]*.0722;return out;}
function boxPass(src,w,h,r,axis,wrap) {
  const dst=new Float32Array(src.length),n=axis===0?w:h,lines=axis===0?h:w,step=axis===0?1:w;
  for(let l=0;l<lines;l++) {
    const base=axis===0?l*w:l;let sum=0;
    for(let j=-r;j<=r;j++)sum+=src[base+at(j,n,wrap)*step];
    for(let j=0;j<n;j++){dst[base+j*step]=sum/(2*r+1);sum+=src[base+at(j+r+1,n,wrap)*step]-src[base+at(j-r,n,wrap)*step];}
  }
  return dst;
}
// Three box convolutions approximate a Gaussian with matched variance, O(pixels).
export function gaussian(src,w,h,sigma,tiling=false) {
  if(sigma<.5)return src.slice();
  const ideal=Math.sqrt(4*sigma*sigma+1);let lower=Math.floor(ideal);if(lower%2===0)lower--;
  lower=Math.max(1,lower);const upper=lower+2,m=Math.round((12*sigma*sigma-3*lower*lower-12*lower-9)/(-4*lower-4));
  let out=src;for(let i=0;i<3;i++){const r=((i<m?lower:upper)-1)/2;out=boxPass(out,w,h,r,0,axisWrap(tiling,0));out=boxPass(out,w,h,r,1,axisWrap(tiling,1));}return out;
}
export function seamMetric(rgb,w,h,tiling) {
  const lum=luminance(rgb,w,h),inside=[],seams=[],axes=[];
  // Deterministic regular sampling bounds memory even at source resolution.
  const stride=Math.max(1,Math.floor(Math.sqrt(w*h/65536)));
  for(let y=0;y<h-1;y+=stride)for(let x=0;x<w-1;x+=stride){const i=y*w+x;inside.push(Math.abs(lum[i+1]-lum[i]),Math.abs(lum[i+w]-lum[i]));}
  const interiorP95=quantile(inside,.95);
  for(let axis=0;axis<2;axis++)if(axisWrap(tiling,axis)){
    const v=[];if(axis===0)for(let y=0;y<h;y++)v.push(Math.abs(lum[y*w]-lum[y*w+w-1]));else for(let x=0;x<w;x++)v.push(Math.abs(lum[x]-lum[(h-1)*w+x]));
    const p95=quantile(v,.95);axes.push({axis:axis===0?'u':'v',p95});seams.push(p95);
  }
  const p95=Math.max(0,...seams);return {p95,interiorP95,ratio:p95/Math.max(interiorP95,1e-7),axes};
}
function histogramMatch(before,after) {
  const bins=1024,n=before.length/3;
  for(let c=0;c<3;c++){
    const a=new Uint32Array(bins),b=new Uint32Array(bins),map=new Float32Array(bins);
    for(let i=c;i<before.length;i+=3){a[Math.min(bins-1,Math.floor(clamp(before[i])*bins))]++;b[Math.min(bins-1,Math.floor(clamp(after[i])*bins))]++;}
    let ai=0,ac=a[0],bc=0;
    for(let j=0;j<bins;j++){bc+=b[j];while(ai<bins-1&&ac<bc){ai++;ac+=a[ai];}map[j]=(ai+.5)/bins;}
    for(let i=c;i<after.length;i+=3){const v=clamp(after[i])*bins-.5,j=Math.max(0,Math.min(bins-2,Math.floor(v)));after[i]=map[j]+(map[j+1]-map[j])*clamp(v-j);}
  }
  return after;
}
function seamless(rgb,w,h,tiling,policy) {
  if(!tiling)return rgb.slice();
  // Work around the seam cross of the half-offset image, then undo the offset.
  const offset=new Float32Array(rgb.length),ox=axisWrap(tiling,0)?Math.floor(w/2):0,oy=axisWrap(tiling,1)?Math.floor(h/2):0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let c=0;c<3;c++)offset[(y*w+x)*3+c]=rgb[(((y+oy)%h)*w+(x+ox)%w)*3+c];
  for(let axis=0;axis<2;axis++)if(axisWrap(tiling,axis)) {
    const n=axis===0?w:h,lines=axis===0?h:w,mid=n-(axis===0?ox:oy),band=Math.max(1,Math.min(Math.floor(n/4),Math.round(policy.seamFeather*Math.max(w,h)/policy.referenceSize)));
    for(let d=0;d<band;d++)for(let l=0;l<lines;l++) {
      const a=axis===0?l*w+mid-1-d:(mid-1-d)*w+l,b=axis===0?l*w+mid+d:(mid+d)*w+l;
      const feather=.5*(1+Math.cos(Math.PI*d/band));
      for(let c=0;c<3;c++){
        const av=offset[a*3+c],bv=offset[b*3+c],mean=(av+bv)/2;
        offset[a*3+c]=av*(1-feather)+mean*feather;offset[b*3+c]=bv*(1-feather)+mean*feather;
      }
    }
    // Two deterministic patch scales replace part of the feather band with tangent-shifted patches.
    for(let octave=0;octave<policy.patchOctaves;octave++) {
      const copy=offset.slice(),width=Math.max(1,band>>(octave+1)),shift=Math.max(1,lines>>(octave+2));
      for(let d=0;d<width;d++)for(let l=0;l<lines;l++) {
        const a=axis===0?l*w+mid-1-d:(mid-1-d)*w+l,b=axis===0?l*w+mid+d:(mid+d)*w+l;
        const tangent=(l+shift)%lines,donor=axis===0?tangent*w+mid:(mid*w+tangent),mix=.12*(1-d/width);
        for(let c=0;c<3;c++){const v=copy[donor*3+c];offset[a*3+c]=(1-mix)*copy[a*3+c]+mix*v;offset[b*3+c]=(1-mix)*copy[b*3+c]+mix*v;}
      }
    }
  }
  const out=new Float32Array(rgb.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let c=0;c<3;c++)out[(y*w+x)*3+c]=offset[(((y+h-oy)%h)*w+(x+w-ox)%w)*3+c];
  return histogramMatch(rgb,out);
}
export function fittedPlane(lum,w,h) {
  let mean=0,sx=0,sy=0,xx=0,yy=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=lum[y*w+x],u=(x+.5)/w-.5,t=(y+.5)/h-.5;mean+=v;sx+=v*u;sy+=v*t;xx+=u*u;yy+=t*t;}
  const a=sx/Math.max(xx,1e-9),b=sy/Math.max(yy,1e-9);return {mean:mean/lum.length,a,b,gradient:Math.hypot(a,b)};
}
export function normalFromHeight(height,w,h,strength,tiling) {
  const out=new Float32Array(w*h*2),get=(x,y)=>height[at(y,h,axisWrap(tiling,1))*w+at(x,w,axisWrap(tiling,0))];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dx=(get(x+1,y-1)+2*get(x+1,y)+get(x+1,y+1)-get(x-1,y-1)-2*get(x-1,y)-get(x-1,y+1))/8;
    const dy=(get(x-1,y+1)+2*get(x,y+1)+get(x+1,y+1)-get(x-1,y-1)-2*get(x,y-1)-get(x+1,y-1))/8;
    // OpenGL tangent space: +X image right, +Y towards image row zero.
    const nx=-dx*strength,ny=dy*strength,inv=1/Math.hypot(nx,ny,1),i=(y*w+x)*2;out[i]=nx*inv;out[i+1]=ny*inv;
  }return out;
}
function horizonAO(height,w,h,radius,tiling) {
  const out=new Float32Array(w*h),directions=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]],r=Math.max(1,Math.round(radius));
  const distances=[...new Set([1,Math.max(1,Math.round(r/2)),r])];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const base=height[y*w+x];let occ=0;
    for(const [dx,dy]of directions){let slope=0;for(const d of distances){const sample=height[at(y+dy*d,h,axisWrap(tiling,1))*w+at(x+dx*d,w,axisWrap(tiling,0))];slope=Math.max(slope,(sample-base)/(d*Math.hypot(dx,dy)));}occ+=Math.atan(slope*8)/(Math.PI/2);}
    out[y*w+x]=clamp(1-occ/8);
  }return out;
}
function metalAt(r,g,b,policy) {
  const max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min,s=max?delta/max:0;let hue=0;
  if(delta){hue=max===r?((g-b)/delta)%6:max===g?(b-r)/delta+2:(r-g)/delta+4;hue=(hue*60+360)%360;}
  return s>policy.metalSaturation&&hue>=policy.metalHue[0]&&hue<=policy.metalHue[1]?0:1;
}
export function detectStrips(image,strips,rule) {
  const {data,w,h}=image,policy=rule.processing,rows=[];
  for(let y=0;y<h;y++){
    let mean=0,variance=0,saturation=0;
    for(let x=0;x<w;x++){const i=(y*w+x)*4,r=data[i]/255,g=data[i+1]/255,b=data[i+2]/255,l=(r+g+b)/3;mean+=l;variance+=l*l;saturation+=Math.max(r,g,b)-Math.min(r,g,b);}
    mean/=w;rows.push({score:Math.max(0,variance/w-mean*mean)+saturation/w*.5+Math.abs(mean-.5)*.015,mean});
  }
  const bounds=[0],warnings=[];let detected=true;
  for(let i=1;i<strips.length;i++){
    const nominal=Number(strips[i].v0??i/strips.length)*h,range=Math.max(2,Math.floor(h/strips.length*.18));let best=-1,score=Infinity;
    for(let y=Math.max(1,Math.round(nominal)-range);y<Math.min(h-1,Math.round(nominal)+range);y++){
      const s=rows[y].score+Math.abs(y-nominal)/h*.001;if(s<score){score=s;best=y;}
    }
    if(best<0||rows[best].score>.04){best=Math.round(nominal);detected=false;warnings.push(`STRIP_NOMINAL_FALLBACK:${i}`);}bounds.push(best);
  }
  bounds.push(h);const inset=Math.max(1,Math.round(policy.trimInset*Math.max(w,h)/policy.referenceSize));
  return {detected,warnings,strips:strips.map((s,i)=>{const a=bounds[i]+inset,b=bounds[i+1]-inset;return {id:s.id??s.name??String(i),rawPx:{v0:bounds[i],v1:bounds[i+1]},px:{v0:a,v1:b},v0:a/h,v1:b/h,inset};})};
}
export function classTokens(row,rules) {
  const base=rules.classes[row.class];if(!base)throw Error(`NO_CLASS_RULE:${row.class}:${row.uid??row.id}`);
  const tokens=row.tokens&&typeof row.tokens==='object'&&!Array.isArray(row.tokens)?row.tokens:{};
  const xd1=rules.xd1.overrides[row.xd1Token]??rules.xd1.overrides[rules.xd1.primary[row.class]]??{};
  return {...base,...tokens,...xd1};
}
export function processPixels(image,row,rules) {
  const start=performance.now(),{data,w,h}=image,policy=rules.processing,scale=Math.max(w,h)/policy.referenceSize;
  const tokens=classTokens(row,rules),rgb=new Float32Array(w*h*3),warnings=[];
  for(let i=0;i<w*h;i++)for(let c=0;c<3;c++)rgb[i*3+c]=toLinear(data[i*4+c]/255);
  const before=seamMetric(rgb,w,h,row.tiling),linear=seamless(rgb,w,h,row.tiling,policy),after=seamMetric(linear,w,h,row.tiling);
  const qc={uid:row.uid,status:after.ratio>policy.seamRejectRatio?'seam_reject':'ok',seam:{before,after},warnings,timings:{seam:(performance.now()-start)/1000}};
  const phase=performance.now(),lum=luminance(linear,w,h),plane=fittedPlane(lum,w,h),skip=['decal','mask','poster','cut','card'].includes(row.kind);
  const corrected=lum.slice();
  if(!skip){
    if((row.view??tokens.view)==='top'&&row.class.startsWith('ground.'))for(let y=0;y<h;y++)for(let x=0;x<w;x++)corrected[y*w+x]*=plane.mean/Math.max(.01,plane.mean+plane.a*((x+.5)/w-.5)+plane.b*((y+.5)/h-.5));
    const low=gaussian(corrected,w,h,policy.delightSigma*scale,row.tiling),avg=corrected.reduce((a,b)=>a+b,0)/corrected.length;
    for(let i=0;i<corrected.length;i++)corrected[i]*=(avg/Math.max(.001,low[i]))**(1-policy.delightKeep);
  }
  // Keep pre-clamp de-lit luminance for openings: class paint floors must not fill holes.
  if(row.alphaFromDark)for(let i=0;i<corrected.length;i++)if(toSRGB(lum[i])<policy.alphaThreshold)corrected[i]=lum[i];
  const alphaLum=corrected.slice();let clamped=0,coverage=0;
  const average=corrected.reduce((a,b)=>a+toSRGB(b),0)/corrected.length;
  const range=tokens.albedoL.map(v=>v/255), exposure=!skip&&(average<range[0]||average>range[1])?toLinear((range[0]+range[1])/2)/Math.max(toLinear(average),1e-7):1;
  const lo=tokens.albedoL[0]/255,hi=tokens.albedoL[1]/255;
  let alphaMeaning=row.kind==='mask'?'none':row.alphaFromDark||(row.kind==='cut'&&row.hasAlpha)?'cutout':row.hasAlpha?'coverage':tokens.metalMask?'metalMask':'none';
  if(alphaMeaning==='cutout'&&tokens.metalMask)warnings.push('CUTOUT_KEEPS_CLASS_METAL');
  if(row.kind==='decal'&&row.hasAlpha)alphaMeaning='coverage';
  const albedo=new Uint8Array(w*h*4),metal=new Float32Array(w*h);
  for(let i=0;i<w*h;i++){
    const l=toSRGB(corrected[i]*exposure),limited=clamp(l,lo,hi);if(l<lo||l>hi)clamped++;
    // Designed cards/decals only report clamp; RGB is preserved.
    const target=skip?corrected[i]:toLinear(limited),gain=target/Math.max(lum[i],1e-7);
    let alpha=1;if(alphaMeaning==='cutout')alpha=row.hasAlpha?data[i*4+3]/255:toSRGB(alphaLum[i])<policy.alphaThreshold?0:1;else if(alphaMeaning==='coverage')alpha=data[i*4+3]/255;
    const srgb=[];for(let c=0;c<3;c++){linear[i*3+c]=clamp(linear[i*3+c]*gain);srgb[c]=clamp(toSRGB(linear[i*3+c]));}
    metal[i]=tokens.metalMask?metalAt(...srgb,policy)*tokens.metal:tokens.metal;
    if(alphaMeaning==='metalMask')alpha=metal[i];if(alpha>=.5)coverage++;
    for(let c=0;c<3;c++)albedo[i*4+c]=Math.round(clamp(row.kind==='decal'?toSRGB(linear[i*3+c]*alpha):srgb[c])*255);albedo[i*4+3]=Math.round(alpha*255);
  }
  qc.albedoExposure=exposure;qc.alphaMeaning=alphaMeaning;qc.alphaCoverage=coverage/(w*h);qc.albedoClampPct=clamped/(w*h)*100;qc.delight={applied:!skip,before:plane.gradient,after:fittedPlane(luminance(linear,w,h),w,h).gradient,planeRemoved:!skip&&(row.view??tokens.view)==='top'&&row.class.startsWith('ground.')};qc.timings.delight=(performance.now()-phase)/1000;
  const finalBefore=seamMetric(linear,w,h,row.tiling);
  qc.seam.afterDelight=finalBefore;
  if(row.tiling&&finalBefore.ratio>policy.seamRejectRatio){
    linear.set(seamless(linear,w,h,row.tiling,policy));
    for(let i=0;i<w*h;i++)for(let c=0;c<3;c++)albedo[i*4+c]=Math.round(clamp(toSRGB(linear[i*3+c]*(row.kind==='decal'?albedo[i*4+3]/255:1)))*255);
    qc.seam.final=seamMetric(linear,w,h,row.tiling);if(qc.seam.final.ratio>policy.seamRejectRatio)qc.status='seam_reject';
  }else qc.seam.final=finalBefore;
  qc.delight.after=fittedPlane(luminance(linear,w,h),w,h).gradient;
  const maps={};if(row.kind==='mask'){
    const mask=new Uint8Array(w*h*4);for(let i=0;i<w*h;i++)mask.set([data[i*4],data[i*4],data[i*4],255],i*4);maps.mask={data:mask,w,h};
  }else maps.albedo={data:albedo,w,h,hasAlpha:alphaMeaning!=='none'};
  if(!['mask','decal','poster','card'].includes(row.kind)) {
    const t=performance.now(),light=luminance(linear,w,h),low=gaussian(light,w,h,policy.heightSigma*scale,row.tiling),height=new Float32Array(w*h);
    for(let i=0;i<height.length;i++)height[i]=(light[i]-low[i])*tokens.hgt*(tokens.invertHeight?-1:1);
    const normals=normalFromHeight(height,w,h,tokens.nrm,row.tiling),ao=horizonAO(height,w,h,policy.aoRadius*scale,row.tiling),nrao=new Uint8Array(w*h*4);
    for(let i=0;i<w*h;i++){const rough=tokens.rough[0]+(tokens.rough[1]-tokens.rough[0])*(1-ao[i]);nrao.set([Math.round((normals[i*2]*.5+.5)*255),Math.round((normals[i*2+1]*.5+.5)*255),Math.round(rough*255),Math.round(ao[i]*255)],i*4);}
    maps.nrao={data:nrao,w,h,hasAlpha:true};qc.invertHeight=!!tokens.invertHeight;qc.classMetal=tokens.metal;qc.timings.derive=(performance.now()-t)/1000;
  }
  if(row.tiling==='u'&&row.strips?.length){const strips=detectStrips(image,row.strips,rules);qc.strips=strips.strips;qc.stripsDetected=strips.detected;warnings.push(...strips.warnings);}
  qc.timings.total=(performance.now()-start)/1000;return {maps,qc,linear};
}
export async function readImage(file,size) {
  let op=sharp(file).ensureAlpha();if(size)op=op.resize({width:size,height:size,fit:'inside',withoutEnlargement:true,kernel:'lanczos3'});
  const metadata=await op.metadata(),{data,info}=await op.raw().toBuffer({resolveWithObject:true});return {data:new Uint8Array(data),w:info.width,h:info.height,hasAlpha:metadata.hasAlpha};
}
export async function writeImage(image,file) {await fs.mkdir(path.dirname(file),{recursive:true});await sharp(image.data,{raw:{width:image.w,height:image.h,channels:4}}).png().toFile(file);}
export async function resizeImage(image,w,h,linear=false) {
  if(image.w===w&&image.h===h)return image;
  // Raw nrao/mask channels are numeric data. Albedo filtering occurs in linear light.
  if(linear){
    // AO is data in A, never coverage: resize RGB and A independently.
    const sourceRGB=new Uint8Array(image.w*image.h*3),sourceAlpha=new Uint8Array(image.w*image.h);
    for(let i=0;i<sourceAlpha.length;i++){sourceRGB.set(image.data.subarray(i*4,i*4+3),i*3);sourceAlpha[i]=image.data[i*4+3];}
    const [rgb,alpha]=await Promise.all([
      sharp(sourceRGB,{raw:{width:image.w,height:image.h,channels:3}}).resize(w,h,{kernel:'lanczos3'}).raw().toBuffer(),
      sharp(sourceAlpha,{raw:{width:image.w,height:image.h,channels:1}}).resize(w,h,{kernel:'lanczos3'}).greyscale().raw().toBuffer(),
    ]);
    const data=new Uint8Array(w*h*4);for(let i=0;i<w*h;i++){data[i*4]=rgb[i*3];data[i*4+1]=rgb[i*3+1];data[i*4+2]=rgb[i*3+2];data[i*4+3]=alpha[i];}
    return {data,w,h,hasAlpha:image.hasAlpha};
  }
  const lut=Array.from({length:256},(_,i)=>Math.round(toLinear(i/255)*65535)),float=new Float32Array(image.data.length);
  for(let i=0;i<float.length;i++)float[i]=i%4===3?image.data[i]/255:lut[image.data[i]]/65535;
  // Area integration is deterministic and avoids gamma errors in coloured edges.
  const out=new Uint8Array(w*h*4),sx=image.w/w,sy=image.h/h;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const sum=[0,0,0,0];let weight=0;
    for(let yy=Math.floor(y*sy);yy<Math.ceil((y+1)*sy);yy++)for(let xx=Math.floor(x*sx);xx<Math.ceil((x+1)*sx);xx++){
      const a=(Math.min((x+1)*sx,xx+1)-Math.max(x*sx,xx))*(Math.min((y+1)*sy,yy+1)-Math.max(y*sy,yy));weight+=a;const i=(Math.min(image.h-1,yy)*image.w+Math.min(image.w-1,xx))*4;for(let c=0;c<4;c++)sum[c]+=float[i+c]*a;
    }
    for(let c=0;c<4;c++)out[(y*w+x)*4+c]=Math.round(clamp(c===3?sum[c]/weight:toSRGB(sum[c]/weight))*255);
  }
  return {data:out,w,h,hasAlpha:image.hasAlpha};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2),get=k=>args.includes(k)?args[args.indexOf(k)+1]:undefined;
  for(const key of ['--row','--catalog','--src-root','--out'])if(!get(key))throw Error('Missing '+key);
  const rules=await readRules(),catalog=JSON.parse(await fs.readFile(get('--catalog'),'utf8')),row=(catalog.rows??catalog).find(r=>r.id===get('--row')||r.uid===get('--row'));if(!row)throw Error('Unknown --row');
  const image=await readImage(path.resolve(get('--src-root'),row.srcFile),Number(get('--size'))||undefined),p=processPixels(image,row,rules),out=get('--out');await fs.mkdir(out,{recursive:true});
  for(const [map,img]of Object.entries(p.maps))await writeImage(img,path.join(out,row.id+'.'+map+'.png'));await fs.writeFile(path.join(out,row.id+'.qc.json'),JSON.stringify(p.qc,null,2));console.log(JSON.stringify(p.qc));if(p.qc.status!=='ok')process.exitCode=1;
}
