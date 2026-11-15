// Offline least-squares fit of manually marked photo pixels to metre geometry.
// Run: node --import ./tests/net/register.mjs docs/hoanbien/calibrate.mjs
import fs from 'node:fs';
import * as T from '../../lib/three.module.js';
import {planHoanbien} from '../../js/lm/hoanbien_site.js';
const plan=planHoanbien(),input=JSON.parse(fs.readFileSync(new URL('./photo_ties.json',import.meta.url)));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), loss=r=>r.reduce((n,v)=>n+v*v,0);
function camera(p){const c=new T.PerspectiveCamera(p[5],4/3,.1,16000);c.position.set(p[0],p[1],p[2]);c.lookAt(p[0]+Math.sin(p[3])*Math.cos(p[4]),p[1]+Math.sin(p[4]),p[2]-Math.cos(p[3])*Math.cos(p[4]));c.updateMatrixWorld(true);return c;}
function project(p,v){const c=camera(p);return v.ties.map(t=>{const q=new T.Vector3(...t.world).project(c);return [(q.x+1)*724,(1-q.y)*543];});}
const residual=(p,v)=>project(p,v).flatMap((q,i)=>q.map((x,j)=>x-v.ties[i].photo[j]));
function solve(A,b){const m=A.map((r,i)=>[...r,b[i]]),n=b.length;for(let i=0;i<n;i++){let k=i;for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[k][i]))k=j;[m[i],m[k]]=[m[k],m[i]];const d=m[i][i];if(Math.abs(d)<1e-16)return null;for(let j=i;j<=n;j++)m[i][j]/=d;for(let k=0;k<n;k++)if(k!==i){const a=m[k][i];for(let j=i;j<=n;j++)m[k][j]-=a*m[i][j];}}return m.map(r=>r[n]);}
const views=input.views.map(v=>{
 v={...v,ties:v.ties.map(t=>{const p=plan.piers[t.pier];return {...t,world:[p.shore[0],2.35+(t.feature==='cap'?1.15:0),p.shore[1]]};})};
 const q=plan.piers[v.seedPier],initial=[q.land[0]-2,3.8,q.land[1],v.north?Math.PI/3:Math.PI*.64,-.05,65];
 let best={p:initial,r:residual(initial,v)};
 for(const fov of [48,60,75])for(const yaw of [initial[3]-.4,initial[3],initial[3]+.4]){
  let p=[...initial];p[3]=yaw;p[5]=fov;let r=residual(p,v),lambda=.01;
  for(let it=0;it<400;it++){
   const eps=[.001,.0001,.001,.00001,.00001,.001],J=eps.map((e,j)=>{const a=[...p];a[j]+=e;return residual(a,v).map((x,i)=>(x-r[i])/e);});
   const A=J.map((a,i)=>J.map((b,j)=>a.reduce((n,x,k)=>n+x*b[k],0)+(i===j?lambda*(a.reduce((n,x)=>n+x*x,0)+1):0))),step=solve(A,J.map(a=>-a.reduce((n,x,k)=>n+x*r[k],0)));if(!step)break;
   const limits=[2,.2,2,.12,.06,3],next=p.map((x,i)=>x+clamp(step[i],-limits[i],limits[i]));next[1]=clamp(next[1],3.2,4.5);next[4]=clamp(next[4],-.4,.4);next[5]=clamp(next[5],40,85);
   const nr=residual(next,v);if(loss(nr)<loss(r)){p=next;r=nr;lambda=Math.max(1e-9,lambda/2);}else lambda=Math.min(1e9,lambda*4);
  }
  if(loss(r)<loss(best.r))best={p,r};
 }
 const {p,r}=best,c=camera(p),direction=c.getWorldDirection(new T.Vector3()),points=project(p,v);
 return {...v,eye:[p[0],p[1],p[2]],target:c.position.clone().addScaledVector(direction,30).toArray(),fov:p[5],roll:0,viewport:[1448,1086],near:.1,far:16000,ties:v.ties.map((t,i)=>({...t,projected:points[i],residualPixels:Math.hypot(...points[i].map((x,j)=>x-t.photo[j]))})),residuals:{rmsPixels:Math.sqrt(loss(r)/v.ties.length),maxPixels:Math.max(...points.map((a,i)=>Math.hypot(...a.map((x,j)=>x-v.ties[i].photo[j])))),maxDiagonal:Math.max(...points.map((a,i)=>Math.hypot(...a.map((x,j)=>x-v.ties[i].photo[j]))))/1810}};
});
const result={version:1,frozen:true,units:'metres; world [x,y,z], +x east +z south',method:'Manual cap/base photo pixels; estimated sequential pier identity on unchanged OSM shoreline. Fit eye x/y/z, yaw/pitch and vertical fov; roll fixed zero. Photo identity is provisional, numerical residual alone does not certify survey accuracy.',photoRoot:'MAC_ATTACH/PHOTOREF_1411/ho_an_bien',views};
fs.writeFileSync(new URL('../../cameras.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(views.map(v=>({id:v.id,eye:v.eye,fov:v.fov,residuals:v.residuals})),null,2));
