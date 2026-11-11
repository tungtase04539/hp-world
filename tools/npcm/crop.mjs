import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {decodePNG,encodePNG} from './png.mjs';

const VIEWS=['front','threequarter','back'];
function lab(rgb){
  const [r,g,b]=rgb.map(c=>{c/=255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4;});
  const f=t=>t>216/24389?Math.cbrt(t):(24389/27*t+16)/116;
  const x=f((0.4124564*r+0.3575761*g+0.1804375*b)/0.95047),y=f(0.2126729*r+0.7151522*g+0.0721750*b),z=f((0.0193339*r+0.1191920*g+0.9503041*b)/1.08883);
  return [116*y-16,500*(x-y),200*(y-z)];
}
function runs(values){const result=[];let start=-1;for(let x=0;x<=values.length;x++){if(values[x]&&start<0)start=x;if(!values[x]&&start>=0){result.push({start,end:x});start=-1;}}return result;}

export function cropSheet(png){
  const {width,height,channels,data}=decodePNG(png);
  if(width<24||height<24)throw Error('Sheet too small for an 8 px border');
  const pixel=(x,y,bg=[255,255,255])=>{const i=(y*width+x)*channels,a=channels===4?data[i+3]/255:1;return [0,1,2].map(k=>Math.round(data[i+k]*a+bg[k]*(1-a)));};
  const samples=[[],[],[]];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(x<8||y<8||x>=width-8||y>=height-8){const p=pixel(x,y);for(let k=0;k<3;k++)samples[k].push(p[k]);}
  const background=samples.map(a=>{a.sort((x,y)=>x-y);const m=a.length>>1;return Math.round((a[m]+a[(a.length-1)>>1])/2);});
  const bgLab=lab(background),mask=new Uint8Array(width*height),columns=new Uint8Array(width),cache=new Map();
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const rgb=pixel(x,y,background),key=(rgb[0]<<16)|(rgb[1]<<8)|rgb[2];let foreground=cache.get(key);
    if(foreground===undefined){const l=lab(rgb);foreground=Math.hypot(...l.map((v,i)=>v-bgLab[i]))>28;cache.set(key,foreground);}
    if(foreground){if(x===0||y===0||x===width-1||y===height-1)throw Error('Figure touches the sheet edge');mask[y*width+x]=1;columns[x]=1;}
  }
  const groups=[];
  for(const r of runs(columns)){const previous=groups.at(-1);if(previous&&r.start-previous.end<width*0.03)previous.end=r.end;else groups.push({...r});}
  if(groups.length!==3)throw Error(`Expected exactly 3 panels; found ${groups.length}`);
  return groups.map((group,index)=>{
    let left=width,right=-1,top=height,bottom=-1;
    for(let y=0;y<height;y++)for(let x=group.start;x<group.end;x++)if(mask[y*width+x]){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
    const w=right-left+1,h=bottom-top+1;
    if(h<height*0.60)throw Error(`Panel ${VIEWS[index]} figure height is below 60% of sheet`);
    const rowRuns=fraction=>{const y=Math.min(bottom,top+Math.floor(h*fraction));return runs(mask.subarray(y*width+left,y*width+right+1));};
    const rowWidth=f=>{const r=rowRuns(f);return r.length?r.at(-1).end-r[0].start:0;};
    const flags=[];
    if(rowWidth(0.03)>1.15*rowWidth(0.12))flags.push('headTopWide');
    // The specified width threshold is deliberately conservative: a torso or
    // garment can trigger it too. Flags require review, never certify anatomy.
    let handBlob=false;
    for(let y=top+Math.floor(h*0.48);y<=top+Math.floor(h*0.58);y++){
      const rr=runs(mask.subarray(y*width+left,y*width+right+1));
      if(rr.some(r=>r.end-r.start>h*0.09))handBlob=true;
    }
    if(handBlob)flags.push('handBlob');
    if(rowRuns(0.45).length<3)flags.push('noArmGap');
    if(rowRuns(0.85).length<2)flags.push('noLegGap');
    const pad=Math.max(8,Math.ceil(Math.max(w,h)*0.04)),size=Math.max(w,h)+pad*2;
    if(size*size*4>128*1024*1024)throw Error('Square panel exceeds PNG memory limit');
    const square=Buffer.alloc(size*size*4),ox=Math.floor((size-w)/2),oy=Math.floor((size-h)/2);
    for(let i=0;i<square.length;i+=4)square.set([...background,255],i);
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++)if(mask[y*width+x])square.set([...pixel(x,y,background),255],((y-top+oy)*size+x-left+ox)*4);
    return {view:VIEWS[index],png:encodePNG({width:size,height:size,channels:4,data:square}),bbox:{x:left,y:top,width:w,height:h},flags,background};
  });
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const args=process.argv.slice(2);if(args.length!==4||args[0]!=='--sheet'||args[2]!=='--out')throw Error('Usage: crop.mjs --sheet file.png --out directory');
    const sheet=fs.readFileSync(args[1]),panels=cropSheet(sheet);fs.mkdirSync(args[3],{recursive:true});
    const entries=panels.map(({view,png,...rest})=>{const file=view+'.png';fs.writeFileSync(path.join(args[3],file),png);return {view,file,sha256:createHash('sha256').update(png).digest('hex'),...rest};});
    const report={sheet:path.basename(args[1]),sha256:createHash('sha256').update(sheet).digest('hex'),panels:entries};
    fs.writeFileSync(path.join(args[3],'panels.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
  }catch(e){console.error(e.message);process.exitCode=1;}
}
