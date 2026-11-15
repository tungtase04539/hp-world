import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
export const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
export async function buildLayout(root=process.env.TEST_TARGET_ROOT||ROOT){
  const url=p=>pathToFileURL(path.join(root,p));
  const {makeCtx,TARGETS}=await import(url('js/lm/index.js')),{groundHeightNoDeck}=await import(url('js/terrain.js'));
  const mod=(await import(url('js/lm/thptnq.js'))).default;
  const ctx=makeCtx('thptnq',TARGETS.thptnq,{world:{lmMasses:[],facadeMats:[],roadNet:null},LAND_H:2,groundHeightNoDeck},null);
  const info=await mod.build(ctx.k),T=ctx.k.THREE,buffers=new Map();
  for(const B of ctx.pend.builders)for(const [key,b]of B.bufs)if(b.i.length)buffers.set(key,b);
  const {makeDeckIndex}=await import(url('js/bridges.js')),decks=makeDeckIndex([]);for(const t of ctx.pend.terraces)decks.addTerrace(t);
  return {...ctx,root,mod,info,buffers,T,decks};
}
export const points=(built,f)=>f.ranges.flatMap(r=>{const b=built.buffers.get(r.key);return b.i.slice(r.start,r.start+r.count).map(i=>b.p.slice(i*3,i*3+3));});
export const feature=(built,id)=>built.info.campus.features.filter(f=>f.id===id);
export const tris=(built,f)=>{const p=points(built,f),out=[];for(let i=0;i<p.length;i+=3)out.push(p.slice(i,i+3));return out;};
export function distance(p,a,b){const d=b.map((v,i)=>v-a[i]),t=Math.max(0,Math.min(1,((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1])/(d[0]**2+d[1]**2||1)));return Math.hypot(p[0]-a[0]-t*d[0],p[1]-a[1]-t*d[1]);}
export function inPoly(p,P){let v=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])v=!v;}return v;}
export const ringDist=(p,P)=>(inPoly(p,P)?-1:1)*Math.min(...P.map((a,i)=>distance(p,a,P[(i+1)%P.length])));
export const area=P=>Math.abs(P.reduce((s,p,i)=>{const q=P[(i+1)%P.length];return s+p[0]*q[1]-p[1]*q[0];},0)/2);
export const mid=P=>P.reduce((a,p)=>a.map((v,i)=>v+p[i]/P.length),[0,0]);
export function hull(points){
  const p=[...new Map(points.map(p=>[p.map(v=>v.toFixed(6)).join(','),p])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const half=ps=>{const q=[];for(const a of ps){while(q.length>=2&&cross(q.at(-2),q.at(-1),a)<=0)q.pop();q.push(a);}q.pop();return q;};return half(p).concat(half(p.slice().reverse()));
}
export function sampleRoute(P,step=.25){const out=[];for(let j=1;j<P.length;j++){const a=P[j-1],b=P[j],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step));for(let i=0;i<=n;i++)out.push(a.map((v,k)=>v+(b[k]-v)*i/n));}return out;}
export function routeAudit(built,paths,{radius=.45}={}){
  const reports=[];
  for(const [id,P]of Object.entries(paths)){
    let y=2.08,clearance=Infinity,maxRise=0;
    for(const p of sampleRoute(P)){
      const floor=built.decks.yAt(...p,y);const next=Number.isFinite(floor)?Math.max(2.08,floor):2.08;
      maxRise=Math.max(maxRise,next-y);y=next;
      for(const s of built.pend.solids)if(2+s.h>y+.03)clearance=Math.min(clearance,ringDist(p,s.ring));
      for(const [x,z,r]of built.pend.colliders)clearance=Math.min(clearance,Math.hypot(p[0]-x,p[1]-z)-r);
      for(const [,x,z]of built.pend.plants)clearance=Math.min(clearance,Math.hypot(p[0]-x,p[1]-z)-.55);
    }
    reports.push({id,clearance,maxRise,endY:y,samples:sampleRoute(P).length});
    assert.ok(clearance>=radius-1e-5,`${id}: clearance ${clearance} < ${radius}`);
    assert.ok(maxRise<=.21,`${id}: unsupported rise ${maxRise}`);
  }return reports;
}
export function campusRay(built,eyes,target){
  const T=built.T,hits=[],tested=[];
  for(const [key,b]of built.buffers){tested.push({key,triangles:b.i.length/3});for(const eye of eyes){const origin=new T.Vector3(...eye),end=new T.Vector3(...target),ray=new T.Ray(origin,end.clone().sub(origin).normalize()),len=origin.distanceTo(end);
    for(let j=0;j<b.i.length;j+=3){const triangle=b.i.slice(j,j+3).map(i=>new T.Vector3(...b.p.slice(i*3,i*3+3))),hit=ray.intersectTriangle(...triangle,false,new T.Vector3());if(hit&&origin.distanceTo(hit)>.01&&origin.distanceTo(hit)<len-.15)hits.push({key,eye,triangle:j/3,distance:origin.distanceTo(hit)});}
  }}return {hits,tested};
}
export function geometryAudit(built){
  let triangles=0,invalid=0,badNormals=0,degenerate=0,outside=0,duplicates=0;const seen=new Set();
  for(const b of built.buffers.values()){
    triangles+=b.i.length/3;for(const a of [b.p,b.n,b.c,b.u])for(const v of a)if(!Number.isFinite(v))invalid++;
    for(let i=0;i<b.n.length;i+=3)if(Math.abs(Math.hypot(...b.n.slice(i,i+3))-1)>.02)badNormals++;
    for(let j=0;j<b.i.length;j+=3){const p=b.i.slice(j,j+3).map(i=>b.p.slice(i*3,i*3+3)),key=p.map(p=>p.map(v=>v.toFixed(5)).join(',')).sort().join('|');if(seen.has(key))duplicates++;seen.add(key);
      const a=new built.T.Vector3(...p[1]).sub(new built.T.Vector3(...p[0])),c=new built.T.Vector3(...p[2]).sub(new built.T.Vector3(...p[0]));if(a.cross(c).length()<1e-8)degenerate++;
      if(p.some(p=>ringDist([p[0],p[2]],built.k.poly)>.002))outside++;
    }
  }return {tier:built.k.tier,triangles,calls:built.buffers.size,invalid,badNormals,degenerate,duplicates,outside};
}
