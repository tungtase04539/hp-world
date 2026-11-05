import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { arg } from './diet_lib.mjs';
const require=createRequire(import.meta.url);
function pngAPI(){try{return require('pngjs').PNG;}catch{return require(path.resolve(path.dirname(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs'),'lib/utilsBundle.js')).PNG;}}
export function quantile(a,q){const s=[...a].sort((a,b)=>a-b);return s.length?s[Math.min(s.length-1,Math.floor(q*s.length))]:null;}
const rad=Math.PI/180,pow7=x=>x**7;
// CIEDE2000, D65 reference white, kL=kC=kH=1. Inputs are CIE Lab.
export function deltaE2000([L1,a1,b1],[L2,a2,b2]){
  const C1=Math.hypot(a1,b1),C2=Math.hypot(a2,b2),c=(C1+C2)/2,G=.5*(1-Math.sqrt(pow7(c)/(pow7(c)+pow7(25))));
  const ap1=(1+G)*a1,ap2=(1+G)*a2,cp1=Math.hypot(ap1,b1),cp2=Math.hypot(ap2,b2);
  const hue=(a,b)=>{const h=Math.atan2(b,a)/rad;return h<0?h+360:h;},h1=hue(ap1,b1),h2=hue(ap2,b2);
  const dl=L2-L1,dc=cp2-cp1;let dh=cp1*cp2===0?0:h2-h1;if(dh>180)dh-=360;if(dh< -180)dh+=360;
  const dH=2*Math.sqrt(cp1*cp2)*Math.sin(dh*rad/2),lp=(L1+L2)/2,cp=(cp1+cp2)/2;
  let hp=cp1*cp2===0?h1+h2:Math.abs(h1-h2)<=180?(h1+h2)/2:(h1+h2+(h1+h2<360?360:-360))/2;
  const T=1-.17*Math.cos((hp-30)*rad)+.24*Math.cos(2*hp*rad)+.32*Math.cos((3*hp+6)*rad)-.20*Math.cos((4*hp-63)*rad);
  const sl=1+.015*(lp-50)**2/Math.sqrt(20+(lp-50)**2),sc=1+.045*cp,sh=1+.015*cp*T;
  const rt=-2*Math.sqrt(pow7(cp)/(pow7(cp)+pow7(25)))*Math.sin(60*Math.exp(-(((hp-275)/25)**2))*rad);
  const x=dl/sl,y=dc/sc,z=dH/sh;return Math.sqrt(Math.max(0,x*x+y*y+z*z+rt*y*z));
}
const linear=Array.from({length:256},(_,i)=>{const s=i/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});
export function rgbLab(r,g,b){r=linear[r];g=linear[g];b=linear[b];const f=x=>x>216/24389?Math.cbrt(x):(24389/27*x+16)/116;
  const x=f((.4124564*r+.3575761*g+.1804375*b)/.95047),y=f(.2126729*r+.7151522*g+.072175*b),z=f((.0193339*r+.119192*g+.9503041*b)/1.08883);return [116*y-16,500*(x-y),200*(y-z)];}
function readPNG(file){return pngAPI().sync.read(fs.readFileSync(file));}
function writePNG(file,img){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,pngAPI().sync.write(img));}
function resize(img,w=480,h=270){const dst={width:w,height:h,data:Buffer.alloc(w*h*4)};for(let y=0;y<h;y++)for(let x=0;x<w;x++){const sx=Math.min(img.width-1,Math.floor((x+.5)*img.width/w)),sy=Math.min(img.height-1,Math.floor((y+.5)*img.height/h));img.data.copy(dst.data,(y*w+x)*4,(sy*img.width+sx)*4,(sy*img.width+sx)*4+4);}return dst;}
function crop(img,box){const w=box.x1-box.x0+1,h=box.y1-box.y0+1,data=Buffer.alloc(w*h*4);for(let y=0;y<h;y++)img.data.copy(data,y*w*4,((y+box.y0)*img.width+box.x0)*4,((y+box.y0)*img.width+box.x0+w)*4);return {width:w,height:h,data};}
export function imageMetrics(a,b){
  if(a.width!==b.width||a.height!==b.height)throw Error('image dimensions differ');
  const n=a.width*a.height,values=new Float32Array(n),mask=new Uint8Array(n);let equal=0,sum=0,max=0,over2=0;
  for(let i=0;i<n;i++){const j=i*4;let same=true;for(let k=0;k<4;k++)if(a.data[j+k]!==b.data[j+k])same=false;if(same){equal++;continue;}
    mask[i]=1;const d=deltaE2000(rgbLab(...a.data.subarray(j,j+3)),rgbLab(...b.data.subarray(j,j+3)));values[i]=d;sum+=d;max=Math.max(max,d);if(d>2)over2++;
  }
  const clusters=[],queue=new Int32Array(n);
  for(let start=0;start<n;start++)if(mask[start]){let head=0,tail=1;queue[0]=start;mask[start]=0;const box={pixels:0,x0:a.width,y0:a.height,x1:0,y1:0};
    while(head<tail){const i=queue[head++],x=i%a.width,y=Math.floor(i/a.width);box.pixels++;box.x0=Math.min(box.x0,x);box.x1=Math.max(box.x1,x);box.y0=Math.min(box.y0,y);box.y1=Math.max(box.y1,y);
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy,j=ny*a.width+nx;if(nx>=0&&nx<a.width&&ny>=0&&ny<a.height&&mask[j]){mask[j]=0;queue[tail++]=j;}}
    }if(box.pixels>4)clusters.push(box);
  }
  values.sort();return {pixels:n,exactEqual:equal,exactEqualShare:equal/n,deltaE:{mean:sum/n,p95:values[Math.floor(n*.95)],max,over2Share:over2/n},clusters,identityGate:equal/n>=.999&&max<=3,atlasGate:values[Math.floor(n*.95)]<=2&&sum/n<=.3&&over2/n<=.005};
}
function load(input){if(fs.statSync(input).isDirectory()){const names=['measurements.json','census.json','summary.json'];input=names.map(n=>path.join(input,n)).find(n=>fs.existsSync(n));if(!input)throw Error('directory needs measurements.json or census.json');}const bytes=fs.readFileSync(input);return JSON.parse(input.endsWith('.gz')?gunzipSync(bytes):bytes);}
function totals(rows){const out={};for(const r of rows)for(const a of r.attribution||[]){const t=out[a.subsystem]||={calls:0,tris:0};t.calls+=a.calls;t.tris+=a.tris;}return out;}
export async function compare(aFile,bFile,out){const a=load(aFile),b=load(bFile),after=new Map(b.rows.map(r=>[r.view.id,r])),rows=[];
  const imgDir=path.join(path.dirname(out),path.basename(out,'.json')+'_images');
  for(const before of a.rows){const next=after.get(before.view.id);if(!next)continue;const ratio=(x,y)=>x?y/x:y?Infinity:1;
    const row={view:before.view.id,before:{calls:before.calls,triangles:before.triangles,fullCalls:before.fullPipeline.calls,fullTriangles:before.fullPipeline.triangles,objects:before.objects,geometryBytes:before.geometryBytesEstimate,programs:before.programs},after:{calls:next.calls,triangles:next.triangles,fullCalls:next.fullPipeline.calls,fullTriangles:next.fullPipeline.triangles,objects:next.objects,geometryBytes:next.geometryBytesEstimate,programs:next.programs},ratios:{calls:ratio(before.calls,next.calls),triangles:ratio(before.triangles,next.triangles),fullCalls:ratio(before.fullPipeline.calls,next.fullPipeline.calls),fullTriangles:ratio(before.fullPipeline.triangles,next.fullPipeline.triangles),objects:ratio(before.objects,next.objects),geometryBytes:ratio(before.geometryBytesEstimate,next.geometryBytesEstimate)},geometryDelta:next.geometryBytesEstimate-before.geometryBytesEstimate,programHashesEqual:JSON.stringify(before.programHashes)===JSON.stringify(next.programHashes)};
    row.countsEqual=['calls','triangles','fullCalls','fullTriangles','objects','programs'].every(k=>row.before[k]===row.after[k]);
    if(before.shot&&next.shot&&fs.existsSync(before.shot)&&fs.existsSync(next.shot)){const ai=readPNG(before.shot),bi=readPNG(next.shot);row.image=imageMetrics(ai,bi);
      // Preserve all cluster coordinates. Failed broad differences get one enclosing
      // crop; passing depth-noise candidates get every >4-pixel cluster separately.
      const clusters=row.image.clusters;
      const boxes=clusters.length>100?[{pixels:clusters.reduce((n,c)=>n+c.pixels,0),x0:Math.min(...clusters.map(c=>c.x0)),y0:Math.min(...clusters.map(c=>c.y0)),x1:Math.max(...clusters.map(c=>c.x1)),y1:Math.max(...clusters.map(c=>c.y1)),enclosesAll:true}]:clusters;
      row.image.crops=[];
      for(const [i,box]of boxes.entries()){const padded={x0:Math.max(0,box.x0-3),y0:Math.max(0,box.y0-3),x1:Math.min(ai.width-1,box.x1+3),y1:Math.min(ai.height-1,box.y1+3)};
        const files=[];for(const [label,img]of [['a',ai],['b',bi]]){let cropped=crop(img,padded);let scaled=false;if(cropped.width>480||cropped.height>270){const scale=Math.min(480/cropped.width,270/cropped.height);cropped=resize(cropped,Math.max(1,Math.floor(cropped.width*scale)),Math.max(1,Math.floor(cropped.height*scale)));scaled=true;}const file=path.join(imgDir,`${row.view}_${i}_${label}.png`);writePNG(file,cropped);files.push({file,scaled});}row.image.crops.push({box:padded,enclosesAll:!!box.enclosesAll,files});}
    }
    rows.push(row);
  }
  for(const row of [...rows].filter(r=>r.image).sort((a,b)=>b.image.deltaE.mean-a.image.deltaE.mean).slice(0,6)){row.thumbnails=[];for(const [label,r]of [['a',a.rows.find(r=>r.view.id===row.view)],['b',after.get(row.view)]]){const file=path.join(imgDir,`${row.view}_thumb_${label}.png`);writePNG(file,resize(readPNG(r.shot)));row.thumbnails.push(file);}}
  const median=(field,which)=>quantile(rows.map(r=>r[which][field]),.5),p90=(field,which)=>quantile(rows.map(r=>r[which][field]),.9);
  const summary={views:rows.length,expectedBefore:a.rows.length,expectedAfter:b.rows.length,allCountsEqual:rows.length===a.rows.length&&rows.length===b.rows.length&&rows.every(r=>r.countsEqual),allProgramHashesEqual:rows.length===a.rows.length&&rows.length===b.rows.length&&rows.every(r=>r.programHashesEqual),noViewMoreCalls:rows.every(r=>r.after.calls<=r.before.calls),trianglesWithin1Percent:rows.every(r=>r.ratios.triangles<=1.01),images:rows.filter(r=>r.image).length,allPixelsEqual:rows.some(r=>r.image)&&rows.filter(r=>r.image).every(r=>r.image.exactEqualShare===1),identityGate:rows.some(r=>r.image)&&rows.filter(r=>r.image).every(r=>r.image.identityGate),maxGeometryDelta:Math.max(...rows.map(r=>r.geometryDelta)),maxProgramsDelta:Math.max(...rows.map(r=>r.after.programs-r.before.programs)),ratios:{}};
  for(const f of ['calls','fullCalls','triangles','fullTriangles','objects','geometryBytes'])summary.ratios[f]={medianRatio:median(f,'after')/median(f,'before'),p90Ratio:p90(f,'after')/p90(f,'before'),medianPerViewRatio:quantile(rows.map(r=>r.ratios[f]),.5),p90PerViewRatio:quantile(rows.map(r=>r.ratios[f]),.9),worst:rows.reduce((worst,r)=>!worst||r.ratios[f]>worst.ratio?{view:r.view,ratio:r.ratios[f]}:worst,null)};
  summary.expectedImages=a.rows.filter(r=>r.shot).length;summary.imageCoverageComplete=summary.images===summary.expectedImages&&summary.images>0;
  const result={schema:1,a:aFile,b:bFile,summary,subsystems:{before:totals(a.rows),after:totals(b.rows)},rows};fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result));console.log(JSON.stringify({out,...summary},null,2));return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){await compare(arg('a'),arg('b'),arg('out','/work/evidence/xb13/compare.json'));}
