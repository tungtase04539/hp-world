// Offline camera fit only. Inputs are manually identified photograph features,
// never generated from desired projections. No geometry or image is rewritten.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import * as T from '../../../lib/three.module.js';
const E=path.resolve(process.argv[2]);
const input=JSON.parse(fs.readFileSync(path.join(E,'camera-ties.json')));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function camera(p,v){
  const c=new T.PerspectiveCamera(p[5],v.viewport[0]/v.viewport[1],.05,12000);
  c.position.set(p[0],3.65,p[1]);
  c.lookAt(p[0]+Math.sin(p[2])*Math.cos(p[3]),3.65+Math.sin(p[3]),p[1]-Math.cos(p[2])*Math.cos(p[3]));
  c.rotateZ(p[4]);c.updateMatrixWorld(true);return c;
}
function project(p,v){const c=camera(p,v);return v.ties.map(t=>{const q=new T.Vector3(...t.world).project(c);return [(q.x+1)*v.viewport[0]/2,(1-q.y)*v.viewport[1]/2];});}
function residual(p,v){return project(p,v).flatMap((q,i)=>q.map((x,j)=>x-v.ties[i].photo[j]));}
const loss=r=>r.reduce((n,x)=>n+x*x,0);
function solve(A,b){
  const m=A.map((r,i)=>[...r,b[i]]),n=b.length;
  for(let i=0;i<n;i++){
    let at=i;for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[at][i]))at=j;
    [m[i],m[at]]=[m[at],m[i]];if(Math.abs(m[i][i])<1e-15)return null;
    const d=m[i][i];for(let j=i;j<=n;j++)m[i][j]/=d;
    for(let k=0;k<n;k++)if(k!==i){const a=m[k][i];for(let j=i;j<=n;j++)m[k][j]-=a*m[i][j];}
  }return m.map(r=>r[n]);
}
function fit(v){
 const [ex,ez]=v.eye,dx=v.target[0]-ex,dz=v.target[1]-ez;
 const initial=[ex,ez,Math.atan2(dx,-dz),Math.atan2(v.target[2]-1.65,Math.hypot(dx,dz)),v.roll||0,v.fov||55];
 let best={p:initial,error:loss(residual(initial,v))};
 for(const offset of [[0,0],[5,0],[-5,0],[0,5],[0,-5]]){
  let p=initial.map((x,i)=>x+(offset[i]||0)),r=residual(p,v),lambda=.01;
  for(let it=0;it<250;it++){
   const eps=[.001,.001,.00001,.00001,.00001,.001];
   const J=eps.map((e,j)=>{const next=[...p];next[j]+=e;return residual(next,v).map((x,i)=>(x-r[i])/e);});
   const A=J.map((a,i)=>J.map((b,j)=>a.reduce((n,x,k)=>n+x*b[k],0)+(i===j?lambda*(a.reduce((n,x)=>n+x*x,0)+1):0)));
   const b=J.map(a=>-a.reduce((n,x,k)=>n+x*r[k],0)),step=solve(A,b);if(!step)break;
   const q=p.map((x,j)=>x+clamp(step[j],-([8,8,.2,.1,.05,4][j]),[8,8,.2,.1,.05,4][j]));
   if(v.lockEye){q[0]=initial[0];q[1]=initial[1];}
   q[3]=clamp(q[3],-.35,.6);q[4]=clamp(q[4],-.12,.12);q[5]=clamp(q[5],45,75);
   const nr=residual(q,v);
   if(loss(nr)<loss(r)){p=q;r=nr;lambda=Math.max(1e-8,lambda/2);}else lambda=Math.min(1e8,lambda*5);
  }
  if(loss(r)<best.error)best={p,error:loss(r)};
 }
 const p=best.p,points=project(p,v),ties=v.ties.map((t,i)=>({...t,projected:points[i],errorDiagonal:Math.hypot(...points[i].map((x,j)=>x-t.photo[j]))/Math.hypot(...v.viewport)}));
 return {...v,eye:[p[0],p[1],1.65],target:[p[0]+Math.sin(p[2])*Math.cos(p[3])*40,p[1]-Math.cos(p[2])*Math.cos(p[3])*40,1.65+Math.sin(p[3])*40],roll:p[4],fov:p[5],ties,fit:{rmsPixels:Math.sqrt(best.error/(v.ties.length*2)),maxDiagonal:Math.max(...ties.map(t=>t.errorDiagonal)),numericalPass:ties.length>=4&&ties.every(t=>t.errorDiagonal<=.05),qualified:v.correspondencesReviewed===true}};
}
const views=input.views.map(v=>v.ties.length>=4?fit(v):{...v,fit:{numericalPass:false,qualified:false,reason:'fewer than four identifiable shared features'}});
const files=['js/world.js','js/lm/centralstrip.js','js/lm/nhahat.js','js/lm/trienlam.js','js/lm/lechan.js','js/lm/quanhoa.js'];
const result={...input,phase:'pre-art calibrated cameras, frozen',frozen:true,frozenAt:new Date().toISOString(),sourceHashes:Object.fromEntries(files.map(f=>[f,createHash('sha256').update(fs.readFileSync(f)).digest('hex')])),views};
fs.writeFileSync(path.join(E,'cameras.json'),JSON.stringify(result,null,2)+'\n');
for(const v of views)console.log(v.id,JSON.stringify(v.fit));
