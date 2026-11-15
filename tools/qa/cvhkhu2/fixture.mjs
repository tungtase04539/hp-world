import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath,pathToFileURL } from 'node:url';
import { register } from 'node:module';
import { createHash } from 'node:crypto';
export const CHECKOUT=fileURLToPath(new URL('../../../',import.meta.url)).replace(/\/$/,'');
export const ROOT=path.resolve(process.env.CVHKHU2_ROOT||CHECKOUT);
register('./loader.mjs',import.meta.url,{data:{root:ROOT,checkout:CHECKOUT}});
export const read=p=>fs.readFileSync(path.join(ROOT,p),'utf8').replace(/\r\n/g,'\n');
export const exists=p=>fs.existsSync(path.join(ROOT,p));
export const production=p=>import(pathToFileURL(path.join(ROOT,p)).href);
export const sha=b=>createHash('sha256').update(b).digest('hex');
export const buffers=c=>c.pend.builders.flatMap((B,builder)=>[...B.bufs].map(([key,b])=>({...b,key,builder,frame:B.f})));
export const budget=c=>({triangles:buffers(c).reduce((n,b)=>n+b.i.length/3,0),calls:buffers(c).filter(b=>b.i.length).length});
export function local(p,f){const c=Math.cos(f.th),s=Math.sin(f.th),x=p[0]-f.ox,z=p[2]-f.oz;return [x*c-z*s,p[1]-f.y0,x*s+z*c];}
export function partTriangles(c,id){
 const out=[];
 for(const span of c.info.parts?.[id]||[]){
  const B=c.pend.builders[span.builder],b=B.bufs.get(span.buffer);
  for(let j=span.start;j<span.start+span.count;j+=3){
   const indices=b.i.slice(j,j+3);
   if(indices.some(i=>i===undefined))throw Error('stale geometry span '+id);
   out.push({p:indices.map(i=>local(b.p.slice(i*3,i*3+3),B.f)),world:indices.map(i=>b.p.slice(i*3,i*3+3)),
    colors:indices.map(i=>b.c.slice(i*3,i*3+3)),buffer:span.buffer,builder:span.builder});
  }
 }
 return out;
}
export function bounds(triangles){
 const points=triangles.flatMap(t=>t.p),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const p of points)for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i]);}
 return {min,max,size:max.map((v,i)=>v-min[i]),centre:max.map((v,i)=>(v+min[i])/2)};
}
export function capsuleFree(c,x,z,r=.35){
 const inside=(P)=>{let yes=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[j],b=P[i];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
 const edge=P=>Math.min(...P.map((a,i)=>{const b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);}));
 return c.pend.solids.every(s=>!inside(s.ring)&&edge(s.ring)>=r-1e-5)&&c.pend.colliders.every(([a,b,q])=>Math.hypot(x-a,z-b)>=q+r-1e-5);
}

async function legacy(name,T){
 const source=read('js/world.js'),scene=new T.Scene(),solids=[],colliders=[],texts=[];
 const mat=color=>new T.MeshLambertMaterial({color});
 const texture=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw?.(c.getContext('2d'),w,h);return new T.CanvasTexture(c);};
 const lmSolid=(ring,key)=>solids.push({ring,key,h:14});
 const world={lmMasses:[]};
 if(name==='viettiep'){
  const a=source.indexOf('  function buildVietTiep('),b=source.indexOf('  // trước đây hardcode',a);
  if(a<0||b<a)throw Error('BASE palace source anchor absent');
  const code=source.slice(a,b)+'\nbuildVietTiep(1022.2,1042.65,Math.atan2(-.915,.402),53.45,18,0);';
  const localPt=(x,z,lx,lz,th)=>[x+lx*Math.cos(th)+lz*Math.sin(th),z-lx*Math.sin(th)+lz*Math.cos(th)];
  new Function('THREE','scene','world','LM_SIZE','LAND_H','makeTex','mat','speckle','localRandom','localPt','lmSolid',code)
   (T,scene,world,{viettiep:[76,75]},2,texture,mat,()=>{},()=>()=>.5,localPt,lmSolid);
 }else{
  const a=source.indexOf('  // Cung Văn hóa Thanh Niên —'),b=source.indexOf('  // W2-A: điểm (đĩa r, tâm + 4 điểm vành)',a);
  if(a<0||b<a)throw Error('BASE youth source anchor absent');
  new Function('THREE','scene','mat','sharedMats','groundHeightNoDeck','LAND_H','signTexture','addCollider',source.slice(a,b))
   (T,scene,mat,{window:mat(0x84a4b4)},()=>2,2,text=>{texts.push(text);return texture(1024,128);},(x,z,r)=>colliders.push([x,z,r]));
 }
 scene.updateMatrixWorld(true);
 const pend={builders:[],solids,colliders,plants:[],terraces:[]};
 // Actual BASE vertices/materials, including the misplaced emblem and old
 // radius-30 collider. Absence of a migration is an assertion, never an import.
 scene.traverse(m=>{if(!m.isMesh)return;const g=m.geometry,P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,p=[],n=[],c=[],u=[];
  for(let i=0;i<P.count;i++){
   const v=new T.Vector3().fromBufferAttribute(P,i).applyMatrix4(m.matrixWorld);p.push(...v.toArray());
   const normal=new T.Vector3().fromBufferAttribute(N,i).transformDirection(m.matrixWorld);n.push(...normal.toArray());
   const color=(Array.isArray(m.material)?m.material[0]:m.material).color;c.push(color.r,color.g,color.b);u.push(U?.getX(i)||0,U?.getY(i)||0);
  }
  const b={p,n,c,u,i:Array.from(g.index?.array||Array.from({length:P.count},(_,i)=>i)),mk:'legacy',bk:'core'};
  pend.builders.push({f:{ox:0,oz:0,th:0,y0:0},bufs:new Map([['legacy|core',b]]),custom:new Map()});
 });
 return {name,legacy:true,T,scene,pend,world,info:{parts:{},texts},k:null};
}
export async function build(name){
 const [T,index,kit,terrain,bridges]=await Promise.all(['lib/three.module.js','js/lm/index.js','js/lm/kit.js','js/terrain.js','js/bridges.js'].map(production));
 if(!exists('js/lm/'+name+'.js'))return legacy(name,T);
 const world={lmMasses:[],facadeMats:[],roadNet:null,decks:bridges.makeDeckIndex([])},scene=new T.Scene();kit.initKit(world);
 const c=index.makeCtx(name,index.TARGETS[name],{world,LAND_H:2,groundHeightNoDeck:terrain.groundHeightNoDeck},scene);
 const saved=new Map();for(const key of ['setTimeout','setInterval','requestAnimationFrame','requestIdleCallback']){saved.set(key,globalThis[key]);globalThis[key]=()=>{throw Error('builder scheduled work: '+key);};}
 let info;try{info=(await production('js/lm/'+name+'.js')).default.build(c.k);}finally{for(const [key,value]of saved)globalThis[key]=value;}
 for(const t of c.pend.terraces)world.decks.addTerrace(t);
 return {name,legacy:false,T,index,kit,scene,world,...c,info};
}
export async function hook(flag='all'){
 globalThis.location.search=flag===''?'?qa=1':'?qa=1&lmproc='+flag;
 const [T,index,bridges]=await Promise.all(['lib/three.module.js','js/lm/index.js','js/bridges.js'].map(production));
 const scene=new T.Scene(),world={lmMasses:[],facadeMats:[],farHideList:[],decks:bridges.makeDeckIndex([])},solids=[],colliders=[],plants=[];
 const state=await index.buildProcLandmarks(scene,{world,LAND_H:2,groundHeightNoDeck:()=>2,lmSolids:solids,colliders,
  lmSolid(ring,key){solids.push({ring,key});},addCollider(x,z,r){colliders.push({x,z,r});},veg:{plant(...a){plants.push(a);}}});
 state.releaseIdle?.();await state.done;
 return {T,index,scene,world,state,solids,colliders,plants};
}
export async function fullWorld(){
 globalThis.localStorage={getItem:()=>null,setItem(){},removeItem(){}};
 globalThis.matchMedia=()=>({matches:true});
 globalThis.fetch=async input=>{const u=new URL(input,'http://localhost/');if(!['file:','http:'].includes(u.protocol)||u.protocol==='http:'&&u.origin!=='http://localhost')throw Error('offline fixture');const p=u.protocol==='file:'?fileURLToPath(u):path.join(ROOT,u.pathname);try{return new Response(await fs.promises.readFile(p));}catch{return new Response('',{status:404});}};
 const create=document.createElement;document.createElementNS=(_ns,tag)=>({...create(tag),addEventListener(){},removeEventListener(){},setAttribute(){}});
 const T=await production('lib/three.module.js');
 const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');MeshoptDecoder.useWorkers=()=>{};
 const {buildWorld}=await import(pathToFileURL(path.join(ROOT,'js/world.js')).href+'?cvhkhu2-audit');
 if(typeof buildWorld!=='function')throw Error('world import was stubbed');
 const scene=new T.Scene(),world=await buildWorld(scene);world.lmProc?.releaseIdle?.();await world.lmProc?.done;
 return {T,scene,world};
}
