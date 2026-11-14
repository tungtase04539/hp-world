import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
export const ROOT=path.resolve(process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../../../',import.meta.url)));
export const read=p=>fs.readFileSync(path.join(ROOT,p),'utf8').replace(/\r\n/g,'\n');
export const production=p=>import(pathToFileURL(path.join(ROOT,p)).href);
export const exists=p=>fs.existsSync(path.join(ROOT,p));
export const names=['nhahat','trienlam','lechan','quanhoa'];
export async function landmarks(){
 const [T,index,kit,terrain]=await Promise.all([production('lib/three.module.js'),production('js/lm/index.js'),production('js/lm/kit.js'),production('js/terrain.js')]);
 const world={lmMasses:[],facadeMats:[],roadNet:null};kit.initKit(world);
 const result={T,index,kit,world};
 for(const name of names){const mod=(await production('js/lm/'+name+'.js')).default,c=index.makeCtx(name,index.TARGETS[name],{world,LAND_H:2,groundHeightNoDeck:terrain.groundHeightNoDeck},null);c.info=await mod.build(c.k);result[name]=c;}
 return result;
}
export function buffers(c){return c.pend.builders.flatMap(b=>[...b.bufs.values()]);}
export function budget(c){return {tris:buffers(c).reduce((n,b)=>n+b.i.length/3,0),calls:buffers(c).filter(b=>b.i.length).length};}
export async function environment(v2=false){
 const T=await production('lib/three.module.js'),scene=new T.Scene(),world={},colliders=[];
 const addCollider=(x,z,r)=>colliders.push({x,z,r});
 if(exists('js/lm/centralstrip.js')){
  const mod=await production('js/lm/centralstrip.js'),plan=mod.centralstripPlan();
  const info=mod.buildCentralStrip(scene,{world,plan,groundHeightNoDeck:()=>2,addCollider,v2});
  return {T,scene,world,colliders,info,plan,mod,legacy:false};
 }
 // Execute the BASE's real legacy fuel producer, rather than inventing a
 // "missing module" setup failure. Three geometry/colliders remain live.
 const s=read('js/world.js'),a=s.indexOf('  // ---------- TRẠM XĂNG MÉP ĐÔNG'),b=s.indexOf('  // ---------- CHỮ 3D "HẢI PHÒNG"',a);
 if(a<0||b<0)throw Error('cannot locate real BASE fuel producer');
 const mat=color=>new T.MeshLambertMaterial({color}),texture=()=>new T.CanvasTexture(document.createElement('canvas'));
 new Function('THREE','scene','mat','groundHeight','LAND_H','isWater','addCollider','signTexture',s.slice(a,b))(T,scene,mat,()=>2,2,()=>false,addCollider,texture);
 const info={environment:{triangles:scene.children.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0),calls:scene.children.length}};
 return {T,scene,world,colliders,info,plan:null,mod:null,legacy:true};
}
export function parts(f,kind){
 if(f.legacy)return f.scene.children.filter(m=>m.name===({fuel_support:'gas_column',fuel_pump:'gas_pump',fuel_canopy:'gas_canopy'}[kind]||kind)).map(m=>({mesh:m,points:points(f.T,m),kind}));
 const out=[];
 f.scene.updateMatrixWorld(true);
 f.scene.traverse(mesh=>{for(const p of mesh.userData.centralstripParts||[])if(p.kind===kind){const a=mesh.geometry.attributes.position,I=mesh.geometry.index.array,v=[];for(let i=p.start;i<p.start+p.count;i++){const q=new f.T.Vector3().fromBufferAttribute(a,I[i]).applyMatrix4(mesh.matrixWorld);v.push(q.toArray());}out.push({mesh,points:v,kind,span:p});}});
 return out;
}
function points(T,m){m.updateMatrixWorld(true);const a=m.geometry.attributes.position;return Array.from({length:a.count},(_,i)=>new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld).toArray());}
export function bounds(points){const min=[0,1,2].map(i=>Math.min(...points.map(p=>p[i]))),max=[0,1,2].map(i=>Math.max(...points.map(p=>p[i])));return {min,max,size:max.map((v,i)=>v-min[i]),centre:max.map((v,i)=>(v+min[i])/2)};}
export function capsuleFree(colliders,x,z,r=.35){return colliders.every(c=>Math.hypot(c.x-x,c.z-z)>=c.r+r-1e-6);}
export const close=(a,b,e=1e-5)=>Math.abs(a-b)<=e;
export function badGeometry(T,g){
 const P=g.attributes.position,N=g.attributes.normal,I=g.index?.array||Array.from({length:P.count},(_,i)=>i);let nan=0,badNormals=0,degenerate=0;
 for(const a of Object.values(g.attributes))for(const x of a.array)if(!Number.isFinite(x))nan++;
 if(N)for(let i=0;i<N.count;i++)if(Math.abs(Math.hypot(N.getX(i),N.getY(i),N.getZ(i))-1)>.02)badNormals++;
 for(let i=0;i<I.length;i+=3){const p=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(P,I[i+j]));if(new T.Vector3().subVectors(p[1],p[0]).cross(new T.Vector3().subVectors(p[2],p[0])).length()/2<1e-6)degenerate++;}
 return {nan,badNormals,degenerate};
}
export function mutate(f,kind){
 if(process.env.CENTRALSTRIP_MUTATION===kind){
  if(kind==='canopy-doubled'){const m=parts(f,'fuel_canopy')[0]?.mesh;if(m)f.scene.add(m.clone());}
  if(kind==='path-blocked')f.colliders.push({x:209.5,z:20.1,r:1});
 }
}
