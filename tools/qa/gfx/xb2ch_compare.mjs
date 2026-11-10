// Compare independent functional captures without rounding pixel/count deltas.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import { comparePng, decodePng } from './png.mjs';
import { compareHardwareIdentity } from './gbg3_identity.mjs';
import { compareHardwareStreet } from './gbg3_street.mjs';

const [mode,a,b,out,...options]=process.argv.slice(2);
if(!['identity','night','calibrated-identity','calibrated-street'].includes(mode)||!a||!b||!out)throw Error('Use: identity|night BEFORE AFTER OUTPUT.json; calibrated-identity|calibrated-street BASE1 CANDIDATE OUTPUT.json BASE2 BASE3 [BASE4 ...]');
const noiseOption='--allow-swiftshader-c4-noise';
if(!mode.startsWith('calibrated-')&&(options.some(o=>o!==noiseOption)||options.length>1||mode!=='identity'&&options.length))throw Error('Unknown comparison option');
const allowNoise=options.includes(noiseOption);
const read=dir=>JSON.parse(fs.readFileSync(path.join(dir,'result.json')));
const A=mode.startsWith('calibrated-')?null:read(a),B=mode.startsWith('calibrated-')?null:read(b),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
let result;
if(mode.startsWith('calibrated-')){
 const directories=[a,...options].map(d=>path.resolve(d));
 if(directories.length<3||new Set([...directories,path.resolve(b)]).size!==directories.length+1)throw Error('Three or more independent BASE directories and a separate candidate required');
 const street=mode==='calibrated-street';
 const load=dir=>{
  if(!street)return read(dir);
  const matrix=JSON.parse(fs.readFileSync(path.join(dir,'matrix.json'))),poses=[];
  for(const boot of matrix.boots.filter(b=>b.id.startsWith('on_'))){
   const record=JSON.parse(gunzipSync(fs.readFileSync(path.join(dir,boot.file))));
   for(const p of record.poses)poses.push({profile:p.profile,pose:p.pose,status:p.status,pins:p.pins,png:p.png,error:p.error,costs:p.costs,pinFailures:p.pinFailures,
    measured:p.measured?{gpu:p.measured.gpu,tier:p.measured.tier,completed:p.measured.completed,w:p.measured.w}:null,
    world:{rows:p.world?.rows},sample:{planSha256:p.sample?.planSha256,passIds:p.sample?.passIds}});
  }
  return {matrix,poses};
 };
 const reports=directories.map(load),candidate=load(b),dirs=new Map([...reports.map((r,i)=>[r,directories[i]]),[candidate,path.resolve(b)]]),cache=new Map();
 const image=(r,id)=>{
  const v=street?id:r.views.find(v=>v.id===id),relative=street?v.png.file:id+'.png',file=path.resolve(dirs.get(r),relative);
  if(!file.startsWith(dirs.get(r)+path.sep))throw Error('PNG path escapes capture directory');
  if(!cache.has(file)){const data=fs.readFileSync(file);cache.set(file,{digest:createHash('sha256').update(data).digest('hex'),decoded:decodePng(data)});}
  const {digest,decoded}=cache.get(file),expected=street?v.png.sha256:v.sha256;
  if(digest!==expected)throw Error('Recorded PNG hash differs: '+relative);
  if(street){const viewport=r.matrix.plan.on.find(p=>p.profile===v.profile)?.viewport;if(decoded.width!==viewport?.width||decoded.height!==viewport?.height)throw Error('Street PNG viewport mismatch');}
  return decoded;
 };
 result={...(street?compareHardwareStreet:compareHardwareIdentity)(reports,candidate,image),baseDirectories:directories,candidateDirectory:path.resolve(b)};
}else if(mode==='identity'){
 const counts=v=>v.samples.map(({calls,triangles})=>({calls,triangles}));
 const views=A.views.map(x=>{
  const y=B.views.find(y=>y.id===x.id);
  if(!y)return {id:x.id,pass:false,error:'Missing candidate view'};
  const beforeImage=path.join(a,x.id+'.png'),afterImage=path.join(b,y.id+'.png');
  const image=comparePng(beforeImage,afterImage);
  let rendererNoise=null;
  if(allowNoise&&!image.identical&&x.id==='C4_night'&&A.tier===3&&B.tier===3&&
   [A,B].every(r=>/SwiftShader/.test(r.renderer?.gpu??''))&&image.diffPixels===1&&
   image.bbox.x===91&&image.bbox.y===107){
   const p=decodePng(beforeImage),q=decodePng(afterImage),at=(107*p.width+91)*4;
   const before=[...p.data.subarray(at,at+4)],after=[...q.data.subarray(at,at+4)];
   const lower=[230,198,124,255],upper=[232,200,128,255],maxDelta=[2,2,4,0];
   const accepted=p.width===384&&p.height===216&&q.width===384&&q.height===216&&
    before.every((v,c)=>v>=lower[c]&&v<=upper[c]&&after[c]>=lower[c]&&after[c]<=upper[c]&&Math.abs(v-after[c])<=maxDelta[c]);
   rendererNoise={rule:'swiftshader-c4-91-107-base-r4-r6',before,after,lower,upper,maxDelta,accepted};
  }
  const camera=same(x.state.camera,y.state.camera),environment=['dayNight','weather','trees'].every(k=>same(x.state[k],y.state[k]));
  const calls=same(counts(x),counts(y));
  return {id:x.id,...image,rendererNoise,camera,environment,countsEqual:calls,before:counts(x),after:counts(y),pass:(image.identical||rendererNoise?.accepted===true)&&camera&&environment&&calls};
 });
 const behavior=same(A.behavior,B.behavior);
 const protocol=same(A.protocol,B.protocol),renderer=same(A.renderer,B.renderer);
 const defaultOff=[A,B].every(r=>!r.kits&&!new URL(r.url).searchParams.has('gfx2'));
 result={schema:'hp-xb2ch-identity/1',before:path.resolve(a),after:path.resolve(b),
  beforePass:A.pass,afterPass:B.pass,tier:A.tier,defaultOff,protocol,renderer,comparisonMode:allowNoise?noiseOption:'strict',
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
console.log(JSON.stringify({mode,comparisonMode:result.comparisonMode??'night',pass:result.pass,views:result.views?.length,
 rendererNoise:result.views?.filter(v=>v.rendererNoise).map(v=>({id:v.id,...v.rendererNoise})),
 rows:result.rows?.map(r=>({id:r.id,ratio:r.ratio,pass:r.pass}))}));
if(!result.pass)process.exitCode=1;
