// Compare independent functional captures without rounding pixel/count deltas.
import fs from 'node:fs';
import path from 'node:path';
import { comparePng, decodePng } from './png.mjs';

const [mode,a,b,out]=process.argv.slice(2);
if(!['identity','night'].includes(mode)||!a||!b||!out)throw Error('Use: identity|night BEFORE AFTER OUTPUT.json');
const read=dir=>JSON.parse(fs.readFileSync(path.join(dir,'result.json')));
const A=read(a),B=read(b),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
let result;
if(mode==='identity'){
 const counts=v=>v.samples.map(({calls,triangles})=>({calls,triangles}));
 const views=A.views.map(x=>{
  const y=B.views.find(y=>y.id===x.id);
  if(!y)return {id:x.id,pass:false,error:'Missing candidate view'};
  const image=comparePng(path.join(a,x.id+'.png'),path.join(b,y.id+'.png'));
  const camera=same(x.state.camera,y.state.camera),environment=['dayNight','weather','trees'].every(k=>same(x.state[k],y.state[k]));
  const calls=same(counts(x),counts(y));
  return {id:x.id,...image,camera,environment,countsEqual:calls,before:counts(x),after:counts(y),pass:image.identical&&camera&&environment&&calls};
 });
 const behavior=same(A.behavior,B.behavior);
 const protocol=same(A.protocol,B.protocol),renderer=same(A.renderer,B.renderer);
 const defaultOff=[A,B].every(r=>!r.kits&&!new URL(r.url).searchParams.has('gfx2'));
 result={schema:'hp-xb2ch-identity/1',before:path.resolve(a),after:path.resolve(b),
  beforePass:A.pass,afterPass:B.pass,tier:A.tier,defaultOff,protocol,renderer,
  behavior,views,pass:A.pass&&B.pass&&defaultOff&&protocol&&renderer&&behavior&&A.tier===B.tier&&A.frames===B.frames&&views.length===16&&views.every(v=>v.pass)};
}else{
 // Fix these rectangles before looking at the ON/OFF result. They include the
 // entire right-hand shop/sign bands that failed XB2cFF, and the opposite row.
 const rois={shopsLeft:[42,102,130,31],signsLeft:[43,67,132,42],shopsRight:[330,82,54,75],signsRight:[330,27,54,55]};
 const luminance=(file,[x0,y0,w,h])=>{
  const d=decodePng(file);let sum=0,lit=0;
  for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){
   const i=(y*d.width+x)*4,c=[0,1,2].map(k=>d.data[i+k]/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
   const l=.2126*c[0]+.7152*c[1]+.0722*c[2];sum+=l;if(l>.2)lit++;
  }
  return {mean:sum/(w*h),pixels:w*h,litOver02:lit};
 };
 const x=A.views.find(v=>v.id==='C2_night'),y=B.views.find(v=>v.id==='C2_night');
 if(!x||!y)throw Error('Both runs need C2_night');
 const camera=same(x.state.camera,y.state.camera),environment=['dayNight','weather','trees'].every(k=>same(x.state[k],y.state[k]));
 const rows=Object.entries(rois).map(([id,roi])=>{
  const off=luminance(path.join(a,'C2_night.png'),roi),on=luminance(path.join(b,'C2_night.png'),roi);
  return {id,roi,off,on,ratio:on.mean/off.mean,pass:on.mean>=.8*off.mean};
 });
 result={schema:'hp-xb2ch-night/1',off:path.resolve(a),on:path.resolve(b),tier:A.tier,camera,environment,
  method:'384x216 fixed rectangles, sRGB decode, linear Rec709 arithmetic mean, gate ON >= 0.8 * OFF at 19:30',
  rows,pass:A.pass&&B.pass&&A.tier===B.tier&&camera&&environment&&rows.every(r=>r.pass)};
}
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({mode,pass:result.pass,views:result.views?.length,rows:result.rows?.map(r=>({id:r.id,ratio:r.ratio,pass:r.pass}))}));
if(!result.pass)process.exitCode=1;
