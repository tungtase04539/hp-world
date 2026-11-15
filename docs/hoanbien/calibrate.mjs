// Offline camera fit. A low residual on repeating pillars is not an identity proof.
// node --import ./tests/net/register.mjs docs/hoanbien/calibrate.mjs [output.json]
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import * as T from '../../lib/three.module.js';
import {planHoanbien, HOANBIEN_DIMENSIONS as D} from '../../js/lm/hoanbien_site.js';

export const PHOTO_SIZE = [1448,1086];
const groundY = 2 + D.pavingY;
const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
const loss = r => r.reduce((n,v)=>n+v*v,0);

export function photoCamera(v) {
  const c = new T.PerspectiveCamera(v.fov,4/3,.1,16000);
  c.position.fromArray(v.eye); c.lookAt(...v.target);
  c.rotateZ(v.roll || 0); c.updateMatrixWorld(true);
  return c;
}
function parameterCamera(p) {
  return photoCamera({eye:p.slice(0,3),target:[p[0]+Math.sin(p[3])*Math.cos(p[4]),p[1]+Math.sin(p[4]),p[2]-Math.cos(p[3])*Math.cos(p[4])],fov:p[5],roll:p[6]});
}
function project(p,ties) {
  const c=parameterCamera(p);
  return ties.map(t=>{const q=new T.Vector3(...t.world).project(c);return [(q.x+1)*724,(1-q.y)*543];});
}
function solve(A,b) {
  const m=A.map((r,i)=>[...r,b[i]]),n=b.length;
  for(let i=0;i<n;i++) {
    let k=i;for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[k][i]))k=j;
    [m[i],m[k]]=[m[k],m[i]];const d=m[i][i];if(Math.abs(d)<1e-16)return null;
    for(let j=i;j<=n;j++)m[i][j]/=d;
    for(let k=0;k<n;k++)if(k!==i){const a=m[k][i];for(let j=i;j<=n;j++)m[k][j]-=a*m[i][j];}
  }
  return m.map(r=>r[n]);
}

export function calibrationGate(v) {
  const reasons=[];
  if(new Set(v.ties.filter(t=>Number.isInteger(t.pier)).map(t=>t.pier)).size<3)reasons.push('fewer than three distinct pillars');
  if(!v.association?.verified)reasons.push('pillar association lacks independently located unique anchors');
  if(!v.ties.some(t=>t.anchor&&t.verified))reasons.push('no verified unique anchor in the fit');
  if(!(v.fov<75&&v.fov>0))reasons.push('vertical FOV must be below 75 degrees');
  if(!(v.eyeAbovePaving>=1.5&&v.eyeAbovePaving<=6))reasons.push('eye must be 1.5–6 metres above paving');
  if(!(v.residuals.rmsPixels<8))reasons.push('RMS must be below 8 pixels');
  return {qualified:reasons.length===0,reasons};
}

export function fitPhotoView(view,plan=planHoanbien()) {
  const ties=view.ties.map(t=>{
    if(t.anchor) {
      if(!t.verified||!t.world)throw Error('An unverified anchor must remain an observation, outside the fit');
      return t;
    }
    const p=plan.piers[t.pier];if(!p)throw Error('Unknown pillar '+t.pier);
    return {...t,world:[p.shore[0],groundY+(t.feature==='cap'?D.railHeight:0),p.shore[1]]};
  });
  const residual=p=>project(p,ties).flatMap((q,i)=>q.map((x,j)=>x-ties[i].photo[j]));
  const q=plan.piers[view.seedPier],initial=[q.land[0]-2,groundY+1.6,q.land[1],view.north?Math.PI/3:Math.PI*.64,-.05,60,0];
  let best={p:initial,r:residual(initial)};
  for(const fov of [38,55,70])for(const yaw of [initial[3]-.4,initial[3],initial[3]+.4]) {
    let p=[...initial];p[3]=yaw;p[5]=fov;let r=residual(p),lambda=.01;
    for(let it=0;it<350;it++) {
      const eps=[.001,.0001,.001,.00001,.00001,.001,.00001];
      const J=eps.map((e,j)=>{const a=[...p];a[j]+=e;return residual(a).map((x,i)=>(x-r[i])/e);});
      const A=J.map((a,i)=>J.map((b,j)=>a.reduce((n,x,k)=>n+x*b[k],0)+(i===j?lambda*(a.reduce((n,x)=>n+x*x,0)+1):0)));
      const step=solve(A,J.map(a=>-a.reduce((n,x,k)=>n+x*r[k],0)));if(!step)break;
      const limits=[2,.2,2,.12,.06,3,.03],next=p.map((x,i)=>x+clamp(step[i],-limits[i],limits[i]));
      // These are handheld photographs: do not trade an implausible elevated
      // viewpoint or a large roll for a smaller repeating-pillar residual.
      next[1]=clamp(next[1],groundY+1.5,groundY+2.4);next[4]=clamp(next[4],-.7,.7);next[5]=clamp(next[5],25,74.9);next[6]=clamp(next[6],-.06,.06);
      const nr=residual(next);
      if(loss(nr)<loss(r)){p=next;r=nr;lambda=Math.max(1e-9,lambda/2);}else lambda=Math.min(1e9,lambda*4);
    }
    if(loss(r)<loss(best.r))best={p,r};
  }
  const {p,r}=best,c=parameterCamera(p),direction=c.getWorldDirection(new T.Vector3()),points=project(p,ties);
  const fitted={...view,eye:p.slice(0,3),eyeAbovePaving:p[1]-groundY,target:c.position.clone().addScaledVector(direction,30).toArray(),fov:p[5],roll:p[6],viewport:PHOTO_SIZE,near:.1,far:16000,
    ties:ties.map((t,i)=>({...t,projected:points[i],residualPixels:Math.hypot(...points[i].map((x,j)=>x-t.photo[j]))})),
    residuals:{rmsPixels:Math.sqrt(loss(r)/ties.length),maxPixels:Math.max(...points.map((a,i)=>Math.hypot(...a.map((x,j)=>x-ties[i].photo[j]))))}};
  fitted.gate=calibrationGate(fitted);return fitted;
}

if(process.argv[1]===fileURLToPath(import.meta.url)) {
  const input=JSON.parse(fs.readFileSync(new URL('./photo_ties.json',import.meta.url)));
  const views=input.views.map(v=>fitPhotoView(v));
  const result={version:2,frozen:views.every(v=>v.gate.qualified),units:'metres; world [x,y,z], +x east +z south; eye height relative to paving',
    method:'Candidate fit: eye XYZ, yaw/pitch, vertical FOV and camera roll. Unique photo observations are recorded separately until world identity is independently verified. Never freeze a fit from repeating pillars alone.',
    photoRoot:'MAC_ATTACH/jobs-out/PHOTOREF_1411/ho_an_bien',views};
  fs.writeFileSync(process.argv[2]||new URL('../../cameras.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(views.map(v=>({id:v.id,eyeAbovePaving:v.eyeAbovePaving,fov:v.fov,roll:v.roll,residuals:v.residuals,gate:v.gate})),null,2));
}
