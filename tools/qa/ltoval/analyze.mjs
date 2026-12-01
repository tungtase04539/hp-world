// Pixel measurements on the saved production frames. No idealized rerender.
import fs from 'node:fs';
import {createRequire} from 'node:module';
const sharp=createRequire(new URL('../../../server/package.json',import.meta.url))('sharp');sharp.concurrency(1);
import path from 'node:path';
import {readPng,rgb,project,compareImages} from './pixels.mjs';
import {TRACK_OVAL as O,PITCH,STADIUM_SITE,toWorld,sdTrack,sdCorridor,classifyStadium,inStadiumSite} from '../../../js/shared/lachtray_track.js';
import {STAND_ZONES} from '../../../js/shared/stand_zones.js';
const E=path.resolve(process.argv[2]||'/Users/macstudio/hp-world-work/jobs-out/LTOVAL1/owner'),record=JSON.parse(fs.readFileSync(path.join(E,'capture.json')));
const shots=new Map(record.views.map(v=>[v.id,{...v,image:readPng(fs.readFileSync(v.file))}]));
const at=(shot,u,d)=>{const p=toWorld(u,d);return project(shot.matrix,[p.x,2.005,p.z],shot.viewWidth||shot.image.width,shot.viewHeight||shot.image.height).map((v,i)=>v+(shot.offset?.[i]||0));};
const pixel=(shot,u,d)=>rgb(shot.image,...at(shot,u,d));
const inPoly=(P,x,z)=>{let yes=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
const clear=(u,d)=>{const p=toWorld(u,d);return !STAND_ZONES.some(s=>inPoly(s.ring,p.x,p.z));};
const curve=(side,a,offset)=>[O.u+side*O.s+(O.R+offset)*Math.cos(a),O.d+(O.R+offset)*Math.sin(a)];
const ringDistance=(ring,p)=>Math.min(...ring.map((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz,t=l2?Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/l2)):0;return Math.hypot(p.x-a[0]-t*dx,p.z-a[1]-t*dz);}));
function boundaryDistance(u,d){
 const sd=sdTrack(u,d),w=toWorld(u,d);
 let distance=Math.min(...[0,O.width,O.width+O.KA].map(v=>Math.abs(sd-v)),Math.abs(sdCorridor(u,d)),ringDistance(STADIUM_SITE,w),...STAND_ZONES.map(s=>ringDistance(s.ring,w)));
 if(sd>=-.5&&sd<=O.width+.5)distance=Math.min(distance,...Array.from({length:7},(_,k)=>Math.abs(sd-k*O.laneWidth)-O.lineWidth/2));
 if(Math.abs(u)<=PITCH.halfLength&&Math.abs(d)<=PITCH.halfWidth){const q=(u+PITCH.halfLength)/PITCH.band;distance=Math.min(distance,Math.abs(q-Math.round(q))*PITCH.band,PITCH.halfLength-Math.abs(u),PITCH.halfWidth-Math.abs(d));}
 return distance;
}
const classifyColour=([r,g,b])=>g>r*1.22&&g>b*1.18?10:r>g*1.3&&r>b*1.35?12:5;
const samples=[];
for(const u of [-39,-19,1,21,41])for(const d of [-20,0,20])samples.push({name:'pitch',u,d});
for(const [u,d]of [[-70,0],[-65,10],[65,-10],[70,0],[0,34.7]])samples.push({name:'D',u,d});
for(let lane=0;lane<6;lane++)for(const [side,a]of [[1,-.7],[1,.7],[-1,Math.PI-.7],[-1,Math.PI+.7]]){const [u,d]=curve(side,a,(lane+.5)*1.22);samples.push({name:'lane'+(lane+1),u,d});}
for(const [side,a]of [[1,-.9],[1,-.3],[1,.3],[1,.9],[-1,Math.PI-.9],[-1,Math.PI-.3],[-1,Math.PI+.3],[-1,Math.PI+.9]]){
 const [u,d]=curve(side,a,8.5);if(!clear(u,d))throw Error('apron sample occluded');samples.push({name:'apron',u,d});
}
// Outer ground in the four open corner gaps, with no stand above it.
for(const [side,a]of [[1,-1.12],[1,1.12],[-1,Math.PI-1.12],[-1,Math.PI+1.12]]){
 const [u,d]=curve(side,a,18.5);if(!clear(u,d))continue;samples.push({name:'outer gap',u,d});
}
// Fill any occluded corner choices with verified site frontage ground.
for(let a=0;samples.length<60&&a<720;a++){
 const side=Math.cos(a/720*Math.PI*2)>=0?1:-1,[u,d]=curve(side,a/720*Math.PI*2,19);
 const p=toWorld(u,d);if(clear(u,d)&&inStadiumSite(p.x,p.z)&&boundaryDistance(u,d)>.3)samples.push({name:'outer',u,d});
}
if(samples.length!==60)throw Error('expected exactly 60 samples, got '+samples.length);
const whole=shots.get('after_T3_pc_B1');
const colourRows=samples.map(s=>{const sd=sdTrack(s.u,s.d),expected=classifyStadium(s.u,s.d),c=pixel(whole,s.u,s.d),got=classifyColour(c),minBoundaryM=boundaryDistance(s.u,s.d);return {...s,sd,minBoundaryM,rgb:c,expected:expected.cls,got,pass:got===expected.cls};});
const colour={samples:colourRows.length,matches:colourRows.filter(r=>r.pass).length,percent:colourRows.filter(r=>r.pass).length/colourRows.length*100,minBoundaryM:Math.min(...colourRows.map(r=>r.minBoundaryM)),rows:colourRows};
if(colour.minBoundaryM<=.3)throw Error('colour sample too close to a surface/stripe/site/stand boundary');colour.pass=colour.percent>=96;
// A normal profile through an edge: chroma separates green and red even when
// the white kerb paint is present. Fit both the 10/90 width and 50% position.
function profile(shot,u,d,nu,nd,radius=4){
 const centre=at(shot,u,d),normal=at(shot,u+nu,d+nd),tangent=at(shot,u-nd,d+nu);
 const tx=tangent[0]-centre[0],ty=tangent[1]-centre[1],tl=Math.hypot(tx,ty),tt=[tx/tl,ty/tl];
 let dx=-tt[1],dy=tt[0];if(dx*(normal[0]-centre[0])+dy*(normal[1]-centre[1])<0){dx=-dx;dy=-dy;}
 const scale=Math.abs((normal[0]-centre[0])*dx+(normal[1]-centre[1])*dy);
 const bilinear=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,a=rgb(shot.image,ix,iy),b=rgb(shot.image,ix+1,iy),c=rgb(shot.image,ix,iy+1),d=rgb(shot.image,ix+1,iy+1);return a.map((v,k)=>(v*(1-fx)+b[k]*fx)*(1-fy)+(c[k]*(1-fx)+d[k]*fx)*fy);};
 const rows=[];for(let q=-radius*scale;q<=radius*scale;q+=.05){
  const c=[0,0,0];for(let j=-4;j<=4;j++){const v=bilinear(centre[0]+q*dx+j*tt[0],centre[1]+q*dy+j*tt[1]);for(let k=0;k<3;k++)c[k]+=v[k]/9;}
  rows.push({q,v:c[0]-c[1],rgb:c});
 }
 const left=rows.filter(r=>r.q<-Math.min(2,scale*.5)).map(r=>r.v),right=rows.filter(r=>r.q>Math.min(2,scale*.5)).map(r=>r.v),median=a=>a.sort((a,b)=>a-b)[a.length>>1],lo=median(left),hi=median(right),den=hi-lo;
 const normalized=rows.map(r=>({...r,v:den?(r.v-lo)/den:0}));
 // Select crossings closest to the nominal edge, allowing the white line's
 // achromatic middle to sit between red/green chroma plateaux.
 const cross=t=>{const hits=[];for(let i=1;i<normalized.length;i++){const a=normalized[i-1],b=normalized[i];if((a.v<t&&b.v>=t)||(a.v>t&&b.v<=t))hits.push(a.q+(t-a.v)/(b.v-a.v)*(b.q-a.q));}return hits.sort((a,b)=>Math.abs(a)-Math.abs(b))[0]??null;};
 const p10=cross(.1),p50=cross(.5),p90=cross(.9);return {scale,position:p50,transition:p10===null||p90===null?null:Math.abs(p90-p10),p10,p90,chroma:[lo,hi]};
}
const edgeRows=[];
const deliveredNE=readPng(await sharp(path.join(E,'cung_dong_bac.jpg')).png().toBuffer());
for(const side of ['before','after']){
 const original=shots.get(side+'_T3_pc_NE'),delivered=deliveredNE;
 const shot={...original,image:delivered,viewWidth:1500,viewHeight:1000,offset:[side==='after'?1500:0,78]};
 for(let i=0;i<12;i++){const a=-1.2+i/11*1.35,nu=Math.cos(a),nd=Math.sin(a);
  for(const [name,offset]of [['kerb',0],['outer',O.width]]){const [u,d]=curve(1,a,offset),screen=at(shot,u,d);if(screen[0]<10||screen[0]>(shot.offset[0]+1500)-10||screen[1]<88||screen[1]>1068)continue;edgeRows.push({side,normal:i,edge:name,...profile(shot,u,d,nu,nd)});}
 }
}
const edge={method:'10–90% normalized red-minus-green chroma on delivered JPEG q85 NE panels (1500 × 1000 each); 9-pixel tangential average, bilinear 0.05 px normal sampling',rows:edgeRows};
for(const side of ['before','after']){const rows=edgeRows.filter(r=>r.side===side);edge[side]={normals:rows.length/2,max:Math.max(...rows.map(r=>r.transition??Infinity)),mean:rows.reduce((a,r)=>a+(r.transition??0),0)/rows.length};}edge.pass=edge.after.max<=2;
// Sample every line over both full semicircular bends from the whole B1
// image, search only ±0.75 px to cover projection-to-pixel quantization.
const continuity=[];
for(const side of [-1,1])for(let k=0;k<=6;k++){
 let visible=0,total=0,minContrast=Infinity;const rows=[];
 for(let j=0;j<181;j++){
  const a=(side===1?-.5:.5)*Math.PI+j/180*Math.PI,[u,d]=curve(side,a,k*1.22),q=at(whole,u,d);
  if(q[0]<2||q[1]<2||q[0]>=whole.image.width-2||q[1]>=whole.image.height-2)continue;
  // White has much less red/green chroma than the neighbouring rubber. Use
  // the actual local line-versus-rubber contrast, independent of lighting.
  const near=[-.3,.3].map(t=>pixel(whole,...curve(side,a,Math.max(.25,Math.min(O.width-.25,k*1.22+t))))),rubber=near.map(c=>c[1]).reduce((a,b)=>a+b)/2;
  let score=-Infinity;for(const dx of [-.75,0,.75])for(const dy of [-.75,0,.75]){const c=rgb(whole.image,q[0]+dx,q[1]+dy);score=Math.max(score,c[1]-rubber);}
  total++;if(score>=3)visible++;minContrast=Math.min(minContrast,score);if(score<3)rows.push({j,score});
 }
 continuity.push({bend:side===1?'+u':'-u',line:k,total,visible,percent:visible/total*100,minContrast,missing:rows});
}
const lines={method:'B1 production pixels; green-channel white/rubber contrast >= 3 bytes within 0.75 px',rows:continuity,pass:continuity.every(r=>r.percent>=95)};
// Dolly stability is measured against projection, so ordinary perspective
// movement does not count as crawl. Use the near straight kerb at 12 stations.
const dolly=[];
for(const side of ['before','after']){
 const s0=shots.get(side+'_T3_pc_track'),s1=shots.get(side+'_T3_pc_track_dolly'),rows=[];
 for(let i=0;i<12;i++){const u=-8+i*3,d=O.d+O.R,a=profile(s0,u,d,0,1,2),b=profile(s1,u,d,0,1,2);
  if(a.position!==null&&b.position!==null)rows.push({u,before:a.position,after:b.position,residual:Math.abs(a.position-b.position)*1500/2400});
 }
 dolly.push({side,samples:rows.length,maxResidual:Math.max(...rows.map(r=>r.residual)),meanResidual:rows.reduce((n,r)=>n+r.residual,0)/rows.length,rows});
}
record.selfChecks={...record.selfChecks,colour,edges:edge,lineContinuity:lines,dolly:{method:'0.25 m u-axis dolly; signed 50% edge offset from projected analytic kerb, scaled to the 1500 px owner panels',rows:dolly,pass:dolly.find(r=>r.side==='after').maxResidual<=1},controlT1:compareImages(shots.get('before_T1_pc_control').image,shots.get('after_T1_pc_control').image),job:JSON.parse(fs.readFileSync(path.join(E,'../job-self-checks.json')))};
record.selfChecks.allPixelGates=colour.pass&&edge.pass&&lines.pass&&record.selfChecks.dolly.pass&&record.selfChecks.control.pass;
fs.writeFileSync(path.join(E,'capture.json'),JSON.stringify(record,null,2)+'\n');
console.log('LTOVAL1_PIXELS '+JSON.stringify({colour:{samples:colour.samples,matches:colour.matches,percent:colour.percent,pass:colour.pass},edges:{before:edge.before,after:edge.after,pass:edge.pass},lines:continuity.map(({missing,...r})=>r),dolly:dolly.map(({rows,...r})=>r),control:record.selfChecks.control,allPixelGates:record.selfChecks.allPixelGates}));
