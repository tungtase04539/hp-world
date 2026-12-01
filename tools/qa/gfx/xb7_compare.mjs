import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { decodePng } from './png.mjs';
import { deflateSync } from 'node:zlib';
export const srgbToLinear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
export function rgbLab(rgb){
 const [r,g,b]=rgb.map(v=>srgbToLinear(v/255)),f=v=>v>216/24389?Math.cbrt(v):v*(841/108)+4/29;
 const x=f((.4124564*r+.3575761*g+.1804375*b)/.95047),y=f(.2126729*r+.7151522*g+.072175*b),z=f((.0193339*r+.119192*g+.9503041*b)/1.08883);
 return [116*y-16,500*(x-y),200*(y-z)];
}
/** CIEDE2000, D65 sRGB -> Lab; Sharma et al. standard unit weights. */
export function deltaE2000(a,b){
 const [L1,a1,b1]=a,[L2,a2,b2]=b,C1=Math.hypot(a1,b1),C2=Math.hypot(a2,b2),cm=(C1+C2)/2,G=.5*(1-Math.sqrt(cm**7/(cm**7+25**7))),ap1=a1*(1+G),ap2=a2*(1+G),cp1=Math.hypot(ap1,b1),cp2=Math.hypot(ap2,b2),angle=(x,y)=>(Math.atan2(y,x)*180/Math.PI+360)%360,h1=cp1<1e-15?0:angle(ap1,b1),h2=cp2<1e-15?0:angle(ap2,b2),dL=L2-L1,dC=cp2-cp1;
 let dh=h2-h1;if(cp1*cp2===0)dh=0;else if(dh>180)dh-=360;else if(dh< -180)dh+=360;
 const rad=x=>x*Math.PI/180,dH=2*Math.sqrt(cp1*cp2)*Math.sin(rad(dh/2)),lm=(L1+L2)/2,cc=(cp1+cp2)/2;
 let hm=(h1+h2)/2;if(cp1*cp2===0)hm=h1+h2;else if(Math.abs(h1-h2)>180)hm+=(h1+h2<360?180:-180);
 const t=1-.17*Math.cos(rad(hm-30))+.24*Math.cos(rad(2*hm))+.32*Math.cos(rad(3*hm+6))-.20*Math.cos(rad(4*hm-63)),sl=1+.015*(lm-50)**2/Math.sqrt(20+(lm-50)**2),sc=1+.045*cc,sh=1+.015*cc*t,rt=-2*Math.sqrt(cc**7/(cc**7+25**7))*Math.sin(rad(60*Math.exp(-(((hm-275)/25)**2)))),x=dL/sl,y=dC/sc,z=dH/sh;
 return Math.sqrt(Math.max(0,x*x+y*y+z*z+rt*y*z));
}
const lum=a=>.2126*srgbToLinear(a[0]/255)+.7152*srgbToLinear(a[1]/255)+.0722*srgbToLinear(a[2]/255);
function pixel(img,i){return [img.data[i*4],img.data[i*4+1],img.data[i*4+2]];}
export function comparePixels(a,b,indices){
 if(a.width!==b.width||a.height!==b.height)throw Error('Pixel compare requires equal dimensions');
 const ds=indices.map(i=>deltaE2000(rgbLab(pixel(a,i)),rgbLab(pixel(b,i)))).sort((a,b)=>a-b),mean=xs=>xs.reduce((a,b)=>a+b,0)/Math.max(1,xs.length);
 return {pixels:indices.length,mean:mean(ds),p95:ds[Math.min(ds.length-1,Math.floor(ds.length*.95))]??null,luminanceA:mean(indices.map(i=>lum(pixel(a,i)))),luminanceB:mean(indices.map(i=>lum(pixel(b,i))))};
}
function loadPng(file){return decodePng(fs.readFileSync(file));}
function maskIndices(mask,condition=v=>v>0&&v<=11){const xs=[];for(let i=0;i<mask.width*mask.height;i++)if(condition(mask.data[i*4]))xs.push(i);return xs;}
function roiIndices(img,[x,y,w,h]){const a=[];for(let yy=Math.max(0,y);yy<Math.min(img.height,y+h);yy++)for(let xx=Math.max(0,x);xx<Math.min(img.width,x+w);xx++)a.push(yy*img.width+xx);return a;}
export function analyseBench(file){
 const result=JSON.parse(fs.readFileSync(file)),dir=path.dirname(file),row=id=>result.rows.find(r=>r.config.id===id),png=r=>loadPng(path.join(dir,r.png)),mask=r=>loadPng(path.join(dir,r.mask)),measure={pbr:{},wet:[],night:[],grid:null,seeds:null,programs:[],errors:result.errors};
 for(const on of ['off','on']){
  const a=row(on+'_T1_dry'),b=row(on+'_T3_dry');if(a&&b){const ids=maskIndices(mask(a));measure.pbr[on]=comparePixels(png(a),png(b),ids);}
  for(const tier of ['T1','T3']){const dry=row(on+'_'+tier+'_dry'),wet=row(on+'_'+tier+'_wet');if(!dry||!wet)continue;
   const d=png(dry),w=png(wet),m=mask(dry),normal=loadPng(path.join(dir,dry.normal));
   for(const klass of ['cloth','paint','rubber','glass']){
    const id=result.classIds.indexOf(klass)+1,ids=maskIndices(m,v=>v===id).filter(i=>{const n=pixel(normal,i).map(v=>v/255*2-1);return Math.abs(-.215*n[0]+.672*n[1]+.709*n[2])<.5&&n[2]>.05;});
    const c=comparePixels(d,w,ids),meanSurf=ids.reduce((a,i)=>{const y=normal.data[i*4+1]/255*2-1;return a+(y>=0?.55+.45*y:.55+.35*y);},0)/Math.max(1,ids.length),predicted=klass==='cloth'?1-.3*meanSurf:klass==='paint'?1:klass==='rubber'?1-.15*meanSurf:1,ratio=c.luminanceB/c.luminanceA;
    measure.wet.push({on,tier,klass,...c,meanWSurf:meanSurf,ratio,predicted,pass:ids.length>0&&(on==='off'?Math.abs(ratio-1)<=.01:klass==='cloth'?Math.abs(ratio-predicted)<=.06:klass==='paint'?Math.abs(ratio-1)<=.08:true)});
   }
  }
 }
 if(measure.pbr.on&&measure.pbr.off){const p=measure.pbr.on;measure.pbr.pass=p.mean<=2&&p.p95<=6&&p.mean<=.5*measure.pbr.off.mean;}
 for(const r of result.rows)measure.programs.push({id:r.config.id,count:r.actorPrograms,total:r.programs});
 for(const tier of ['T1','T3']){
  const a=row('off_'+tier+'_night'),b=row('on_'+tier+'_night');if(a&&b&&a.core){const m=loadPng(path.join(dir,a.core));
   for(const [part,codes]of [['head',[1,5]],['tail',[2,4,6]]]){const ids=maskIndices(m,v=>codes.includes(v));const c=comparePixels(png(a),png(b),ids);measure.night.push({tier,part,...c,ratio:c.luminanceB/c.luminanceA,pass:ids.length>0&&(part==='tail'?c.mean<=1:Math.abs(c.luminanceB/c.luminanceA-1)<=.05)});}
  }
  for(const on of ['off','on']){const a=row(on+'_'+tier+'_parked'),b=row(on+'_'+tier+'_parked_zero');if(a&&b){const A=png(a),B=png(b);let pixels=0;for(let i=0;i<A.data.length;i++)pixels+=A.data[i]!==B.data[i];measure.night.push({tier,on,part:'parked emission ablation',differentBytes:pixels,pass:pixels===0});}}
 }
 const gr=row('grid_on'),ref=row('grid_reference'),gridOff=row('grid_off');if(gr&&ref){const a=png(gr),b=png(ref),mean=(img,roi)=>{const ids=roiIndices(img,roi);return ids.reduce((s,i)=>s+lum(pixel(img,i)),0)/Math.max(1,ids.length);},kit=mean(a,gr.rois.kit),plain=mean(a,gr.rois.plain),ped=mean(a,gr.rois.ped),pedRef=mean(b,ref.rois.ped);
  measure.grid={kit,plain,flagOffKit:gridOff?mean(png(gridOff),gridOff.rois.kit):null,referenceVsOffRatio:gridOff?mean(b,ref.rois.kit)/mean(png(gridOff),gridOff.rois.kit):null,ratio:kit/plain,ped,pedReference:pedRef,pedRatio:ped/pedRef,kitReference:mean(b,ref.rois.kit),plainReference:mean(b,ref.rois.plain),sample:gr.grid?.sample,target:gr.grid?.target,displayKit:Math.round(pixel(a,roiIndices(a,gr.rois.kit)[0])[1]),pass:Math.abs(kit/plain-1)<=.05&&ped>pedRef&&!!gridOff&&Math.abs(mean(b,ref.rois.kit)/mean(png(gridOff),gridOff.rois.kit)-1)<=.02};
 }
 const sweep=row('sweep');if(sweep){const s=png(sweep),m=loadPng(path.join(dir,sweep.core)),classes=[[1.91940211,1,.37354987],[1.10538622,1,.97232248]],chroma=a=>{const sum=a.reduce((a,b)=>a+b,0);return a.map(v=>v/sum);},expected=i=>(((i*149+37)&255)<154?0:1),rows=[];
  for(let seed=0;seed<256;seed++){const [x,y,w,h]=[(seed%16)*40,8+Math.floor(seed/16)*22,40,22],ids=roiIndices(s,[x,y,w,h]).filter(i=>m.data[i*4]===1);const rgb=[0,0,0];for(const i of ids)pixel(s,i).forEach((v,c)=>rgb[c]+=srgbToLinear(v/255));const v=chroma(rgb),dist=classes.map(c=>chroma(c).reduce((s,x,i)=>s+(x-v[i])**2,0)),got=dist[0]<dist[1]?0:1;rows.push({seed,pixels:ids.length,expected:expected(seed),got,pass:ids.length>0&&got===expected(seed)});}
  measure.seeds={matched:rows.filter(r=>r.pass).length,total:256,rows,pass:rows.every(r=>r.pass),scale:sweep.rig.exposureScale};
 }
 const onPrograms=result.rows.filter(r=>r.config.kind==='actors'&&r.config.active);measure.programGate=onPrograms.length>0&&onPrograms.every(r=>r.actorPrograms<=row(r.config.id.replace(/^on_/, 'off_')).actorPrograms);
 measure.gates={errors:result.errors.length===0,pbr:measure.pbr.pass===true,wet:measure.wet.filter(r=>r.klass==='cloth'||r.klass==='paint').every(r=>r.pass),night:measure.night.every(r=>r.pass),grid:measure.grid?.pass===true,seeds:measure.seeds?.pass===true,programs:measure.programGate};
 measure.pass=Object.values(measure.gates).every(Boolean);
 result.measurements=measure;fs.writeFileSync(file,JSON.stringify(result,null,2));return measure;
}
function encodePng({width,height,data}) {
 const crc32=b=>{let c=0xffffffff;for(const v of b){c^=v;for(let j=0;j<8;j++)c=(c>>>1)^(c&1?0xedb88320:0);}return (c^0xffffffff)>>>0;};
 const chunk=(name,bytes)=>{const tag=Buffer.from(name),b=Buffer.alloc(bytes.length+12);b.writeUInt32BE(bytes.length);tag.copy(b,4);bytes.copy(b,8);b.writeUInt32BE(crc32(Buffer.concat([tag,bytes])),bytes.length+8);return b;};
 const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
 const raw=Buffer.alloc((width*4+1)*height);for(let y=0;y<height;y++)Buffer.from(data).copy(raw,y*(width*4+1)+1,y*width*4,(y+1)*width*4);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
export function cropPair(aFile,bFile,rect,out,{scale=2}={}){
 const a=loadPng(aFile),b=loadPng(bFile),[x,y,w,h]=rect,width=w*scale*2,height=h*scale,data=Buffer.alloc(width*height*4);
 for(let yy=0;yy<h*scale;yy++)for(let xx=0;xx<width;xx++){const side=xx>=w*scale?1:0,img=side?b:a,sx=x+Math.floor((xx%(w*scale))/scale),sy=y+Math.floor(yy/scale),dst=(yy*width+xx)*4,src=(sy*img.width+sx)*4;for(let c=0;c<4;c++)data[dst+c]=img.data[src+c];}
 fs.writeFileSync(out,encodePng({width,height,data}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const file=process.argv[2];if(!file)throw Error('Usage: xb7_compare.mjs bench.json');console.log(JSON.stringify(analyseBench(file),null,2));}
