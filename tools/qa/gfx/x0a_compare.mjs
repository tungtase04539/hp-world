// Offline CIEDE2000, sRGB -> XYZ D65 -> Lab. No timing claims.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const req=createRequire(import.meta.url);let sharp;
try{sharp=req('sharp');}catch{sharp=createRequire(new URL('../../../server/package.json',import.meta.url))('sharp');}
const rad=Math.PI/180,deg=180/Math.PI;
export function deltaE2000(a,b){
 const [L1,a1,b1]=a,[L2,a2,b2]=b,C1=Math.hypot(a1,b1),C2=Math.hypot(a2,b2),cm=(C1+C2)/2;
 const G=.5*(1-Math.sqrt(cm**7/(cm**7+25**7))),ap1=(1+G)*a1,ap2=(1+G)*a2;
 const cp1=Math.hypot(ap1,b1),cp2=Math.hypot(ap2,b2),h1=(Math.atan2(b1,ap1)*deg+360)%360,h2=(Math.atan2(b2,ap2)*deg+360)%360;
 const dl=L2-L1,dc=cp2-cp1;let dh=h2-h1;if(!cp1||!cp2)dh=0;else if(dh>180)dh-=360;else if(dh< -180)dh+=360;
 const dH=2*Math.sqrt(cp1*cp2)*Math.sin(dh*rad/2),lm=(L1+L2)/2,cp=(cp1+cp2)/2;
 let hm=h1+h2;if(cp1&&cp2){if(Math.abs(h1-h2)<=180)hm/=2;else hm=(hm+(hm<360?360:-360))/2;}
 const T=1-.17*Math.cos((hm-30)*rad)+.24*Math.cos(2*hm*rad)+.32*Math.cos((3*hm+6)*rad)-.20*Math.cos((4*hm-63)*rad);
 const SL=1+.015*(lm-50)**2/Math.sqrt(20+(lm-50)**2),SC=1+.045*cp,SH=1+.015*cp*T;
 const RT=-2*Math.sqrt(cp**7/(cp**7+25**7))*Math.sin(60*Math.exp(-(((hm-275)/25)**2))*rad);
 return Math.sqrt((dl/SL)**2+(dc/SC)**2+(dH/SH)**2+RT*(dc/SC)*(dH/SH));
}
const linear=Float64Array.from({length:256},(_,v)=>{const c=v/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});
export function lab(r,g,b){r=linear[r];g=linear[g];b=linear[b];const f=t=>t>216/24389?Math.cbrt(t):t*841/108+4/29;const x=f((.4124564*r+.3575761*g+.1804375*b)/.95047),y=f(.2126729*r+.7151522*g+.072175*b),z=f((.0193339*r+.119192*g+.9503041*b)/1.08883);return [116*y-16,500*(x-y),200*(y-z)];}
const cache=new Map();function getLab(r,g,b){const key=(r<<16)|(g<<8)|b;let v=cache.get(key);if(!v){v=lab(r,g,b);cache.set(key,v);}return v;}
async function decode(file){const {data,info}=await sharp(file).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});return {data,...info};}
export async function comparePair(a,b){const [base,candidate]=await Promise.all([decode(a),decode(b)]);if(base.width!==candidate.width||base.height!==candidate.height)throw Error('size mismatch');const count=base.width*base.height,deltas=new Float32Array(count);let sum=0,max=0,maxAt=0;for(let i=0;i<count;i++){const o=i*3;const d=deltaE2000(getLab(...base.data.subarray(o,o+3)),getLab(...candidate.data.subarray(o,o+3)));deltas[i]=d;sum+=d;if(d>max){max=d;maxAt=i;}}deltas.sort();return {mean:sum/count,p95:deltas[Math.ceil(.95*count)-1],max,maxAt,width:base.width,height:base.height,base,candidate};}
async function crop(pair,file){const w=128,h=96,x=Math.max(0,Math.min(pair.width-w,pair.maxAt%pair.width-w/2)),y=Math.max(0,Math.min(pair.height-h,Math.floor(pair.maxAt/pair.width)-h/2));const diff=Buffer.alloc(pair.base.data.length);for(let i=0;i<diff.length;i++)diff[i]=Math.min(255,Math.abs(pair.base.data[i]-pair.candidate.data[i])*8);const panels=[];for(const data of [pair.base.data,pair.candidate.data,diff])panels.push(await sharp(data,{raw:{width:pair.width,height:pair.height,channels:3}}).extract({left:x,top:y,width:w,height:h}).resize(w*2,h*2,{kernel:'nearest'}).png().toBuffer());await sharp({create:{width:w*6,height:h*2,channels:3,background:'#000'}}).composite(panels.map((input,i)=>({input,left:i*w*2,top:0}))).png().toFile(file);return {x,y,width:w,height:h,scale:2,diffGain:8};}
function inventory(dir){const boot=JSON.parse(fs.readFileSync(path.join(dir,'boot.json'),'utf8'));return new Map(boot.views.map(v=>[`${boot.tier}/${v.hour}/${v.id}`,{...v,tier:boot.tier,file:path.join(dir,v.file)}]));}
export async function compare({base,candidate,noise,out,crops}){
 const b=new Map(base.flatMap(d=>[...inventory(d)])),c=new Map(candidate.flatMap(d=>[...inventory(d)])),n=inventory(noise),rows=[],missing=[],cropRows=[];
 fs.mkdirSync(crops,{recursive:true});
 for(const [key,v]of b){if(!c.has(key)){missing.push(key);continue;}const p=await comparePair(v.file,c.get(key).file),nk=`1/${v.hour}/${v.id}`,nv=n.get(nk),bv=b.get(nk);const floor=nv&&bv?await comparePair(bv.file,nv.file):null;
  const row={view:v.id,tier:v.tier,hour:v.hour,mean:p.mean,p95:p.p95,masked:{mean:p.mean,p95:p.p95},noise:floor?{mean:floor.mean,p95:floor.p95,tier:1}:null,excess:floor?{mean:Math.max(0,p.mean-floor.mean),p95:Math.max(0,p.p95-floor.p95)}:null,base:v.file,candidate:c.get(key).file};row.pass=!!row.excess&&row.excess.mean<=1&&row.excess.p95<=3;
  if(!row.pass){const file=path.join(crops,`t${v.tier}-h${v.hour}-${v.id}.png`);const region=await crop(p,file);const cause=v.tier===3?'PCF shadow filtering/depth-texture migration and Standard DFG light response; verify shadow-only and IBL-only ablations.':'Broad brightness shift: first verify frozen time/exposure and capture timing, then tonemapping/colourspace and Lambert/envmap chunks. Baseline reboot noise is large; no cause proven.';row.crop=file;row.causeHypothesis=cause;cropRows.push({view:v.id,tier:v.tier,hour:v.hour,file,...region,causeHypothesis:cause});}
  rows.push(row);cache.clear();
 }
 const result={method:'CIEDE2000 Lab D65; sRGB decoded. Pass uses max(0,candidate-base metric minus base-reboot metric). T1 reboot also used for T3 as requested; no independent T3 noise estimate.',hud:'Canvas PNGs contain no DOM HUD, so masked and full-frame metrics are identical.',limits:{mean:1,p95:3},expected:96,measured:rows.length,missing,pass:rows.length===96&&rows.every(r=>r.pass),rows};fs.writeFileSync(out,JSON.stringify(result,null,2));fs.writeFileSync(path.join(crops,'crops.json'),JSON.stringify(cropRows,null,2));console.log('view\ttier\thour\tmean\tp95\tnoiseMean\tnoiseP95\tpass');for(const r of rows)console.log([r.view,r.tier,r.hour,r.mean.toFixed(4),r.p95.toFixed(4),r.noise?.mean.toFixed(4),r.noise?.p95.toFixed(4),r.pass].join('\t'));return result;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const a=process.argv.slice(2),arg=(k,d)=>a.includes('--'+k)?a[a.indexOf('--'+k)+1]:d;await compare({base:arg('base','/work/evidence/x0a/base-t1,/work/evidence/x0a/base-t3').split(','),candidate:arg('candidate','/work/evidence/x0a/candidate-t1,/work/evidence/x0a/candidate-t3').split(','),noise:arg('noise','/work/evidence/x0a/base-noise-t1'),out:arg('out','/work/evidence/x0a/parity.json'),crops:arg('crops','/work/evidence/quality/x0a')});}
