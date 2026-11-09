// Decal-only visual ABI. The owner injects the page's existing XB3 resources.
import {Matrix4} from 'three';
import {budgetFor,SHARES} from '../budget.js';
import {SESSION_LIMITS} from './cull.js';
import {STREET_RULES} from './street_data.js';

// Same public XB3 boundary used by existing independent graphics consumers.
const {createDecalBatch}=await import(new URL('../materials/decal.js',import.meta.url).href);
const compare=(a,b)=>a<b?-1:a>b?1:0;
const collections=['items','wires','facades','bikes','bikeRows','seats'];
const BIAS=.002;
function limits(profile){
 const B=budgetFor(profile),street=Math.floor((B.callsMain??B.callsTotal)*STREET_RULES.caps.draw_calls_street_share[profile]);
 return {calls:street-SESSION_LIMITS[profile].calls,callsStreetTotal:street,
  triangles:SHARES[profile]?B.trisTotal*SHARES[profile].trisTotal.street-SESSION_LIMITS[profile].triangles:null,
  trianglesStreetTotal:SHARES[profile]?B.trisTotal*SHARES[profile].trisTotal.street:null};
}
function valid(d){
 if(typeof d.id!=='string'||typeof d.parentId!=='string'||typeof d.materialRow!=='string'||typeof d.hostId!=='string')return false;
 if(!Array.isArray(d.quad)||d.quad.length!==4||d.quad.some(p=>!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)))return false;
 if(!Array.isArray(d.normal)||d.normal.length!==3||!d.normal.every(Number.isFinite)||Math.abs(Math.hypot(...d.normal)-1)>.001||d.normal[1]<.98)return false;
 if(!Array.isArray(d.bounds)||d.bounds.length!==6||!d.bounds.every(Number.isFinite)||d.bounds.slice(0,3).some((v,i)=>v>d.bounds[i+3]))return false;
 const centre=[0,1,2].map(i=>d.quad.reduce((s,p)=>s+p[i],0)/4);
 if(d.cell!==Math.floor(centre[0]/300)+':'+Math.floor(centre[2]/300))return false;
 if(d.quad.some(p=>Math.floor(p[0]/300)+':'+Math.floor(p[2]/300)!==d.cell))return false;
 const X=d.quad[1].map((v,i)=>v-d.quad[0][i]),Y=d.quad[0].map((v,i)=>v-d.quad[3][i]);
 const cross=[X[1]*Y[2]-X[2]*Y[1],X[2]*Y[0]-X[0]*Y[2],X[0]*Y[1]-X[1]*Y[0]];
 return Math.hypot(...X)>.01&&Math.hypot(...Y)>.01&&Math.max(Math.hypot(...X),Math.hypot(...Y))<=4&&
  Math.abs(X.reduce((s,v,i)=>s+v*d.normal[i],0))<.001&&Math.abs(Y.reduce((s,v,i)=>s+v*d.normal[i],0))<.001&&
  d.quad.every(p=>p.every((v,i)=>v>=d.bounds[i]-1e-5&&v<=d.bounds[i+3]+1e-5))&&cross.reduce((s,v,i)=>s+v*d.normal[i],0)>.0001&&
  d.quad[2].every((v,i)=>Math.abs(v-d.quad[1][i]-d.quad[3][i]+d.quad[0][i])<.004);
}
function matrix(d){
 const x=d.quad[1].map((v,i)=>v-d.quad[0][i]),y=d.quad[0].map((v,i)=>v-d.quad[3][i]);
 const p=[0,1,2].map(i=>d.quad.reduce((s,q)=>s+q[i],0)/4+d.normal[i]*BIAS),n=d.normal;
 return new Matrix4().set(x[0],y[0],n[0],p[0],x[1],y[1],n[1],p[1],x[2],y[2],n[2],p[2],0,0,0,1);
}
function published(row,manifest){
 const source=manifest?.rows?.find(r=>r.uid===row.uid),files=new Set((manifest?.files??[]).map(f=>f.path));
 return !!source&&source.kind==='decal'&&['full','lite'].every(k=>source.maps?.albedo?.[k]&&files.has(source.maps.albedo[k]));
}
function worstWindow(groups,profile){
 const width=Math.ceil(2*STREET_RULES.caps.lod_radius_m[profile][2]/300)+1,cells=new Map();
 for(const g of groups){const n=cells.get(g.cell)??{calls:0,triangles:0};n.calls++;n.triangles+=g.rows.length*2;cells.set(g.cell,n);}
 let calls=0,triangles=0;
 for(const cell of cells.keys()){
  const [x,z]=cell.split(':').map(Number);
  for(let dx=0;dx<width;dx++)for(let dz=0;dz<width;dz++){
   let c=0,t=0;
   for(let i=x-dx;i<x-dx+width;i++)for(let j=z-dz;j<z-dz+width;j++){const n=cells.get(i+':'+j);if(n){c+=n.calls;t+=n.triangles;}}
   calls=Math.max(calls,c);triangles=Math.max(triangles,t);
  }
 }
 return {calls,triangles};
}
function bytes(mesh){
 const g=mesh.geometry,attributes=Object.values(g.attributes),instance=new Set([mesh.instanceMatrix,...attributes.filter(a=>a.isInstancedBufferAttribute)]);
 return {geometry:(g.index?.array.byteLength??0)+attributes.filter(a=>!instance.has(a)).reduce((n,a)=>n+a.array.byteLength,0),
  instances:[...instance].reduce((n,a)=>n+a.array.byteLength,0)};
}

export function buildStreetDecals(plan,options={}){
 const {library,tokens,renderer}=options,profile=options.profile??plan?.profile;
 if(!library||!tokens||!renderer||!renderer.domElement?.addEventListener||
  !['acquire','release','place','material','prepare','setInstance'].every(k=>typeof library[k]==='function')||typeof tokens.resolve!=='function')throw Error('Inject the shared library, tokens and renderer');
 if(library.catalog!==tokens.catalog||library.profile!==profile||plan?.profile!==profile)throw Error('Injected material/profile mismatch');
 const allocation=limits(profile),maxCalls=options.maxCalls??allocation.calls,maxTriangles=options.maxTriangles??allocation.triangles;
 if(!Number.isInteger(maxCalls)||maxCalls<0||maxCalls>allocation.calls||maxTriangles!==null&&(!Number.isFinite(maxTriangles)||maxTriangles<0||allocation.triangles!==null&&maxTriangles>allocation.triangles))throw Error('Invalid decal budget');
 const meshes=[],attachments=new Map();let disposed=false,lost=false,epoch=0,liveLease=null,camera=options.camera??null;
 let stats={planned:plan.decals?.length??0,retained:0,rendered:0,policyDisabled:0,missingArt:0,orphaned:0,invalid:0,capDisabled:0,
  poolSplits:0,cells:[],diagnostics:[],worstWindow:{calls:0,triangles:0},allocation,depthBiasM:BIAS};
 const canvas=renderer.domElement;
 function release(batchMeshes,lease){
  for(const m of batchMeshes){m.removeFromParent();m.geometry.dispose();m.dispose();}
  if(lease)library.release(lease);
 }
 function clear(remember=false){
  if(remember)for(const m of meshes)if(m.parent)attachments.set(m.name,m.parent);
  release(meshes.splice(0),liveLease);liveLease=null;
 }
 function update(nextCamera,view){
  if(disposed)return;camera=nextCamera??camera;
  const p=camera?.position??camera;
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return;
  const radius=STREET_RULES.caps.lod_radius_m[profile][2];
  for(const m of meshes){
   const b=m.userData.streetBounds,dx=Math.max(b[0]-p.x,0,p.x-b[3]),dz=Math.max(b[2]-p.z,0,p.z-b[5]);
   m.visible=!lost&&(camera?.isOrthographicCamera||dx*dx+dz*dz<radius*radius);
   if(m.visible&&typeof view?.intersectsBox==='function')m.visible=view.intersectsBox(m.boundingBox);
  }
 }
 async function build(){
  const generation=++epoch,local=[],diagnostics=[];let lease=null;
  const stale=()=>disposed||lost||generation!==epoch;
  const next={...stats,retained:0,policyDisabled:0,missingArt:0,orphaned:0,invalid:0,capDisabled:0,poolSplits:0,cells:[],diagnostics};
  const note=(id,reason)=>diagnostics.push({id,reason});
  try{
   await library.ready;if(stale())return;
   const parents=new Set([...collections.flatMap(k=>plan[k]??[]),...(plan.input?.bays??[])].map(r=>r.id));
   const candidates=[],seen=new Set(),used=new Map(),cap=STREET_RULES.caps.instances[profile].decals;
   for(const d of [...(plan.decals??[])].sort((a,b)=>compare(a.id,b.id))){
    if(!parents.has(d.parentId)){next.orphaned++;note(d.id,'parent-not-retained');continue;}
    if(profile==='T0'||profile==='T1'){next.policyDisabled++;continue;}
    if(seen.has(d.id)||!valid(d)){next.invalid++;note(d.id,'invalid-descriptor');continue;}seen.add(d.id);
    if((used.get(d.cell)??0)>=cap){next.capDisabled++;note(d.id,'cell-cap');continue;}used.set(d.cell,(used.get(d.cell)??0)+1);
    next.retained++;
    let row;
    try{row=tokens.resolve(d.materialRow);tokens.token(d.hostId);}catch{next.missingArt++;note(d.id,'unknown-material-row');continue;}
    if(row.kind!=='rgba'||row.renderClass!=='decal'||!row.use?.startsWith('ground')){next.invalid++;note(d.id,'unsupported-ground-row');continue;}
    if(!published(row,options.texManifest)){next.missingArt++;note(d.id,'unpublished-art');continue;}
    const place=library.place(row.uid);
    candidates.push({d,row,poolKey:place.poolKey});
   }
   const pools=new Map();
   for(const row of candidates){const key=row.d.cell+'|'+row.poolKey;if(!pools.has(key))pools.set(key,{cell:row.d.cell,poolKey:row.poolKey,rows:[]});pools.get(key).rows.push(row);}
   const groups=[...pools.values()].sort((a,b)=>compare(a.cell,b.cell)||compare(a.poolKey,b.poolKey));
   next.worstWindow=worstWindow(groups,profile);
   if(next.worstWindow.calls>maxCalls||maxTriangles!==null&&next.worstWindow.triangles>maxTriangles)throw Error('Street decal call/triangle budget exceeded');
   if(candidates.length){
    lease=await library.acquire([...new Set(candidates.map(c=>c.row.uid))].sort(compare));
    if(stale()){release(local,lease);lease=null;return;}
   }
   const fallback=new Set(library.info?.().fallbackPools??[]);
   const cells=new Map();
   for(const group of groups){
    if(fallback.has(group.poolKey)){
     next.missingArt+=group.rows.length;for(const {d} of group.rows)note(d.id,'library-token-fallback');continue;
    }
    const mesh=createDecalBatch({library,tokens,kind:'rgba',capacity:group.rows.length,profile});
    if(!mesh)throw Error('XB3 decal batch unavailable');local.push(mesh);
    mesh.name='street_decals_'+group.cell+'_'+group.poolKey;
    mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=true;mesh.renderOrder=0;
    mesh.userData={...mesh.userData,gfxSys:'street',gfx2:true,streetPass:8,cell:group.cell,poolKey:group.poolKey,streetCast:false};
    group.rows.forEach(({d,row},i)=>mesh.setDecal(i,{id:row.uid,hostId:d.hostId,matrix:matrix(d),opacity:1}));
    if(mesh.material.depthWrite||!mesh.material.polygonOffset)throw Error('XB3 decal depth policy mismatch');
    mesh.computeBoundingBox();mesh.computeBoundingSphere();
    const b=mesh.boundingBox;mesh.userData.streetBounds=[b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z];
    mesh.visible=groups.length<=maxCalls;
    const cell=cells.get(group.cell)??{cell:group.cell,pools:[],calls:0,instances:0};
    cell.pools.push(group.poolKey);cell.calls++;cell.instances+=mesh.count;cells.set(group.cell,cell);
   }
   if(stale()){release(local,lease);lease=null;return;}
   clear();meshes.push(...local);local.length=0;liveLease=lease;lease=null;
   for(const m of meshes)attachments.get(m.name)?.add(m);
   next.cells=[...cells.values()];next.poolSplits=next.cells.reduce((n,c)=>n+Math.max(0,c.pools.length-1),0);
   stats=next;update(camera);
  }catch(error){
   release(local,lease);lease=null;if(!stale()){next.diagnostics.push({id:'factory',reason:error.message});stats=next;}throw error;
  }
 }
 function onLost(event){event.preventDefault();lost=true;epoch++;clear(true);}
 function onRestored(){if(disposed)return;lost=false;api.ready=build();api.ready.catch(()=>{});}
 function frameStats(){
  const active=meshes.filter(m=>m.visible),count=active.reduce((n,m)=>n+m.count,0),sizes=meshes.map(bytes);
  return {...stats,diagnostics:stats.diagnostics.map(d=>({...d})),cells:stats.cells.map(c=>({...c,pools:[...c.pools]})),
   rendered:meshes.reduce((n,m)=>n+m.count,0),calls:active.length,triangles:count*2,submittedTriangles:count*2,active:count,
   cachedCalls:meshes.length,cachedTriangles:meshes.reduce((n,m)=>n+2*m.count,0),shadowCalls:0,shadowTriangles:0,
   ownedGeometryBytes:sizes.reduce((n,s)=>n+s.geometry,0),ownedInstanceBytes:sizes.reduce((n,s)=>n+s.instances,0),
   ownedTextureBytes:0,ownedCanvases:0,ownedMaterials:0,leaseSlots:liveLease?.slots.length??0,warmRegistrations:0,disposed,contextLost:lost};
 }
 function dispose(){if(disposed)return;disposed=true;epoch++;canvas.removeEventListener('webglcontextlost',onLost);canvas.removeEventListener('webglcontextrestored',onRestored);clear();attachments.clear();}
 const api={meshes,ready:null,update,frameStats,dispose};
 canvas.addEventListener('webglcontextlost',onLost);canvas.addEventListener('webglcontextrestored',onRestored);api.ready=build();
 return api;
}
