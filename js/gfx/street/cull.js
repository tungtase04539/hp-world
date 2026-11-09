import {STREET_RULES,STREET_KIT} from './street_data.js';
import {buildItemGeometry,triangleCount} from './parts.js';
import {dressingItems,dressingLod,buildDressingGeometry,dressingMatrix,dressingCamera} from './meshes.js';
import {WIRE_RADIUS} from './wires.js';
import {BUDGET,SHARES,budgetFor,evaluate} from '../budget.js';
export const CELL=300;
export const SESSION_LIMITS=Object.freeze(Object.fromEntries(['T3','T2','T2M','T1','T0'].map((p,i)=>[p,{calls:[28,24,13,10,6][i],ownerMainCalls:budgetFor(p).callsMain,triangles:[480000,320000,144000,80000,32000][i]}])));
export const DRESSING_LIMITS=Object.freeze(Object.fromEntries(Object.keys(SESSION_LIMITS).map(profile=>{
 const budget=budgetFor(profile),callsStreetTotal=Math.floor((budget.callsMain??budget.callsTotal)*STREET_RULES.caps.draw_calls_street_share[profile]);
 const trianglesStreetTotal=SHARES[profile]?BUDGET[profile].trisTotal*SHARES[profile].trisTotal.street:null;
 return [profile,Object.freeze({calls:callsStreetTotal-SESSION_LIMITS[profile].calls,callsStreetTotal,
  triangles:trianglesStreetTotal===null?null:trianglesStreetTotal-SESSION_LIMITS[profile].triangles,trianglesStreetTotal})];
})));
export function grid(items,size=50){const cells=new Map();for(const item of items){const key=`${Math.floor(item.x/size)}:${Math.floor(item.z/size)}`;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(item);}return {cells,size};}
export function nearby(index,x,z,r){const out=[],{cells,size}=index;for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++){const a=cells.get(`${i}:${j}`);if(a)out.push(...a);}return out;}
export function itemLod(item,camera,profile){
 const p=camera.position||camera,d=Math.hypot(item.x-p.x,item.z-p.z),r=STREET_RULES.caps.lod_radius_m[profile];
 if(d>r[2]&&!camera.isOrthographicCamera)return -1;
 const dir=camera.direction;
 if(dir&&d>12&&(item.x-p.x)*dir.x+(item.z-p.z)*dir.z < -8)return -1;
 // XD3 T0 pole cap explicitly says all (LOD1); one pole batch preserves its call share.
 return profile==='T0'?1:d<r[0]?0:d<r[1]?1:2;
}
export function wireCellVisible(cell,camera,profile,bounds){
 if(camera.isOrthographicCamera)return true;
 const [i,j]=cell.split(':').map(Number),p=camera.position||camera,r=WIRE_RADIUS[profile][1];
 const b=bounds||[i*CELL-50,j*CELL-50,(i+1)*CELL+50,(j+1)*CELL+50];
 const dx=Math.max(b[0]-p.x,0,p.x-b[2]),dz=Math.max(b[1]-p.z,0,p.z-b[3]);
 if(dx*dx+dz*dz>r*r)return false;
 // Whole-cell behind-camera rejection; shader handles precise radius and transitions.
 const dir=camera.direction;if(dir&&((b[0]+b[2])*.5-p.x)*dir.x+((b[1]+b[3])*.5-p.z)*dir.z < -Math.hypot(b[2]-b[0],b[3]-b[1])*.5)return false;
 return true;
}
// Geometry counts are supplied by the renderer or tests; active and submitted counts
// are both reported because collapsed variant triangles still enter the GPU pipeline.
// Pure cost ABI for the placed pass-1/2 kit. Verified against buildItemGeometry.
// Later passes must register their costs (or supply the renderer's full model).
const SESSION_KIT_COSTS = Object.freeze(Object.fromEntries(Object.entries({
 pole_round_85:[[224,0],[68,0],[24,0]],pole_round_10:[[224,0],[68,0],[24,0]],pole_round_12:[[224,0],[68,0],[24,0]],
 pole_square_85:[[108,0],[32,0],[24,0]],pole_h_75:[[96,0],[32,0],[24,0]],pole_twin_trafo:[[320,0],[60,0],[24,0]],
 pole_round_10_lamp:[[380,2],[92,0],[24,0]],meter_cluster_3x2:[[108,0],[2,0],[0,0]],meter_cluster_4x3:[[192,0],[2,0],[0,0]],
 meter_cluster_2x1:[[52,0],[2,0],[0,0]],telecom_box:[[24,0],[2,0],[0,0]],lamp_arm_led:[[24,2],[4,2],[0,0]],lamp_arm_sodium:[[24,2],[4,2],[0,0]],
}).map(([id,rows])=>[id,rows.map(([opaque,emit])=>({opaque,emit}))])));
const fullCosts={...SESSION_KIT_COSTS};
for(const item of STREET_KIT.items)if(!Object.hasOwn(fullCosts,item.id)){
 let rows;
 Object.defineProperty(fullCosts,item.id,{enumerable:true,get(){return rows??=Object.freeze([0,1,2].map(lod=>Object.freeze(Object.fromEntries(['opaque','emit'].map(key=>{
  const geometry=buildItemGeometry(item,lod,{materialKey:key});
  try{return [key,triangleCount(geometry)];}finally{geometry.dispose();}
 })))));}});
}
export const KIT_COSTS=Object.freeze(fullCosts);
export function planCosts(plan){
 const costs={variants:{}};
 for(const id of new Set(plan.items.map(p=>p.item))){
  if(!KIT_COSTS[id])throw new Error('Missing cost model for '+id);
  costs[id]=KIT_COSTS[id];for(let lod=0;lod<3;lod++){costs.variants[lod]||={opaque:0,emit:0};for(const key of ['opaque','emit'])costs.variants[lod][key]+=KIT_COSTS[id][lod][key];}
 }return costs;
}
export function countCost(plan,camera,profile=plan.profile,costs=planCosts(plan)){
 const groups=new Map(),materials={opaque:{calls:0,triangles:0,submittedTriangles:0},emit:{calls:0,triangles:0,submittedTriangles:0},wires:{calls:0,triangles:0,submittedTriangles:0}};
 for(const item of plan.items){const lod=itemLod(item,camera,profile);if(lod<0)continue;for(const key of ['opaque','emit']){
  const tri=costs[item.item]?.[lod]?.[key];if(!Number.isFinite(tri)||tri<0)throw Error('Missing cost model for '+item.item+':'+lod+':'+key);if(!tri)continue;
  const g=key+':'+lod;groups.set(g,(groups.get(g)||0)+1);materials[key].triangles+=tri;materials[key].submittedTriangles+=costs.variants?.[lod]?.[key]||tri;
 }}
 for(const key of groups.keys())materials[key.split(':')[0]].calls++;
 const cells=new Map();for(const w of plan.wires){if(!cells.has(w.cell))cells.set(w.cell,{tri:0,b:[Infinity,Infinity,-Infinity,-Infinity]});const row=cells.get(w.cell);row.tri+=(w.pts.length/3-1)*2;for(let i=0;i<w.pts.length;i+=3){row.b[0]=Math.min(row.b[0],w.pts[i]);row.b[1]=Math.min(row.b[1],w.pts[i+2]);row.b[2]=Math.max(row.b[2],w.pts[i]);row.b[3]=Math.max(row.b[3],w.pts[i+2]);}}
 for(const [cell,{tri,b}]of cells)if(wireCellVisible(cell,camera,profile,b)){materials.wires.calls++;materials.wires.triangles+=tri;materials.wires.submittedTriangles+=tri;}
 return {profile,calls:Object.values(materials).reduce((s,m)=>s+m.calls,0),triangles:Object.values(materials).reduce((s,m)=>s+m.triangles,0),submittedTriangles:Object.values(materials).reduce((s,m)=>s+m.submittedTriangles,0),materials};
}

// Rendering owns this metadata, not its plan. Separate instances can share a
// frozen plan without retaining each other or disposing a sibling's resources.
const costModels=new WeakMap();
export function bindDressingCosts(plan,model){
 let models=costModels.get(plan);if(!models)costModels.set(plan,models=new Set());models.add(model);
 return ()=>{models.delete(model);if(!models.size)costModels.delete(plan);};
}
const blank=()=>({calls:0,triangles:0,submittedTriangles:0,shadowCalls:0,shadowTriangles:0,shadowSubmittedTriangles:0,visible:0});
const add=(a,b)=>{for(const key of Object.keys(a))a[key]+=b[key]??0;return a;};

export function validateDressingCaps(plan){
 const profile=plan.profile,caps=STREET_RULES.caps.instances[profile];if(!caps)throw Error('Unknown dressing profile '+profile);
 const used=new Map();
 const count=(cell,bucket,n=1)=>{
  const cap=caps[bucket];if(cap===undefined)throw Error('Missing authored dressing cap '+bucket);
  const key=cell+'|'+bucket,total=(used.get(key)??0)+n;used.set(key,total);
  if(typeof cap==='number'&&total>cap)throw Error('Dressing cell cap exceeded '+profile+' '+key+' '+total+'>'+cap);
 };
 for(const r of dressingItems(plan))count(r.cell,r.bucket,r.row.count??1);
 for(const s of plan.signs??[])count(s.cell,'signs');
 for(const b of plan.bikes??[])count(b.cell,'bikes_mid',b.count??1);
 const byId=new Map((plan.bikes??[]).map(b=>[b.id,b])),rows=new Set((plan.bikeRows??[]).map(b=>b.id));
 for(const id of plan.bikeLods?.near??[]){const b=byId.get(id);if(!b){if(rows.has(id))continue;throw Error('Orphan near bike '+id);}count(b.cell,'bikes_near');}
 for(const d of plan.decals??[])count(d.cell,'decals');
 return used;
}

export function dressingAdmission(profile,session2,street,view={}){
 const limits=DRESSING_LIMITS[profile],B=budgetFor(profile);
 const checks=[['calls',session2.calls,limits.calls],['callsStreetTotal',street.calls,limits.callsStreetTotal],
  ['triangles',session2.submittedTriangles,limits.triangles],['trianglesStreetTotal',street.submittedTriangles,limits.trianglesStreetTotal]]
  .map(([key,value,limit])=>({key,value,limit,ok:limit===null?null:value<=limit}));
 // Missing whole-world samples stay incomplete. A street subtotal is never
 // presented as the whole world's budget certificate, including T0's 0.4M.
 const world=view.worldSample?evaluate(profile,view.worldSample):null;
 const pipelineLowerBound=street.submittedTriangles+street.shadowSubmittedTriangles;
 checks.push({key:'trianglesPipelineLowerBound',value:pipelineLowerBound,limit:B.trisTotal,ok:pipelineLowerBound<=B.trisTotal});
 const required=['callsTotal','trisTotal','gfx2TexMiB','programsOverBase',...(B.callsMain===null?[]:['callsMain'])];
 const complete=!!world&&required.every(key=>typeof world.rows.find(r=>r.key===key)?.ok==='boolean');
 return {ok:checks.every(c=>c.ok!==false)&&(!world||world.pass),complete,limits,checks,world,
  wholeWorldTriangleLimit:B.trisTotal,pending:complete?[]:['whole-world calls/triangles/programs/textures']};
}

/** Costs of the actual composed batches. Atlas/card topology requires the live
 * renderer's ready model; refusing unavailable costs prevents empty-world PASS.
 * Kit-only plans can be measured offline directly with the same real geometry. */
export function dressingCosts(plan,view,profile=plan.profile){
 if(profile!==plan.profile||!DRESSING_LIMITS[profile])throw Error('Dressing profile must match finished plan');
 const supplied=view?.camera??view,p=supplied?.position??supplied;
 if(!p||![p.x,p.z].every(Number.isFinite))throw Error('Finite dressing view required');
 const model=view?.costModel??[...(costModels.get(plan)??[])].at(-1);
 if(model)return model.measure(view);
 validateDressingCaps(plan);
 if(['signs','bikes','bikeRows','decals'].some(key=>plan[key]?.length))throw Error('Await buildStreetVisuals.ready for real atlas/card/decal costs');
 const camera=dressingCamera(supplied,view),passes=Object.fromEntries([3,4,5,6,7,8].map(pass=>[pass,blank()])),groups=new Map(),cellGroups=new Map(),visible={};
 const shadowPasses=view.shadowPasses??0;
 if(!Number.isSafeInteger(shadowPasses)||shadowPasses<0)throw Error('Explicit nonnegative shadowPasses required');
 const cellGroup=(cell,key,triangles,submittedTriangles,cast)=>{
  const id=cell+'|'+key,g=cellGroups.get(id)??{...blank(),cell,cast};
  g.triangles+=triangles;g.submittedTriangles+=submittedTriangles;
  if(cast){g.shadowTriangles+=triangles*shadowPasses;g.shadowSubmittedTriangles+=submittedTriangles*shadowPasses;}
  cellGroups.set(id,g);
 };
 for(const record of dressingItems(plan)){
  const geometries=[];let bounds;
  try{
   for(let lod=0;lod<3;lod++)for(const key of ['opaque','emit']){
    const geometry=buildDressingGeometry(record.row,lod,profile,key);geometry.applyMatrix4(dressingMatrix(record));geometry.computeBoundingBox();
    bounds?bounds.union(geometry.boundingBox):bounds=geometry.boundingBox.clone();geometries.push({geometry,lod,key,triangles:triangleCount(geometry)});
   }
   record.bounds=bounds;record.lodTriangles=[0,1,2].map(lod=>geometries.filter(g=>g.lod===lod).reduce((n,g)=>n+g.triangles,0));
   const lod=dressingLod(record,camera,profile);if(lod<0)continue;
   visible[record.row.id]=lod;
   const pass=passes[record.pass];if(!pass)throw Error('Unknown dressing pass '+record.pass);
   pass.visible++;
   for(const g of geometries)if(g.lod===lod&&g.triangles){
    const cast=lod===0&&g.key==='opaque'&&!['T0','T1'].includes(profile),key=record.cell+'|'+g.key+'|'+cast;
    const group=groups.get(key)??{passes:new Set(),cast};group.passes.add(record.pass);groups.set(key,group);
    cellGroup(record.cell,'dressing|'+g.key+'|'+cast,g.triangles,g.triangles,cast);
    pass.triangles+=g.triangles;pass.submittedTriangles+=g.triangles;
    if(cast){pass.shadowTriangles+=g.triangles*shadowPasses;pass.shadowSubmittedTriangles+=g.triangles*shadowPasses;}
   }
  }finally{for(const {geometry}of geometries)geometry.dispose();}
 }
 const total=blank();for(const pass of Object.values(passes))add(total,pass);
 total.calls=groups.size;total.shadowCalls=0;
 for(const group of groups.values()){
  if(group.cast)total.shadowCalls+=shadowPasses;
  for(const id of group.passes){passes[id].calls++;if(group.cast)passes[id].shadowCalls+=shadowPasses;}
 }
 const legacy={...plan,items:(plan.items??[]).filter(r=>(r.pass??(['pole','lamp','attachment','meter'].includes(r.kind)?1:7))<=2),wires:plan.wires??[]};
 const legacyCosts=planCosts(legacy),session1=countCost(legacy,camera,profile,legacyCosts);
 for(const row of legacy.items){
  const lod=itemLod(row,camera,profile);if(lod<0)continue;
  const cell=row.cell??Math.floor(row.x/CELL)+':'+Math.floor(row.z/CELL);
  for(const key of ['opaque','emit'])if(legacyCosts[row.item][lod][key])cellGroup(cell,'legacy|'+key+'|'+lod,
   legacyCosts[row.item][lod][key],legacyCosts.variants[lod][key],lod===0&&key==='opaque');
 }
 const wireCells=new Map();for(const wire of legacy.wires){const rows=wireCells.get(wire.cell)??[];rows.push(wire);wireCells.set(wire.cell,rows);}
 for(const [cell,wires]of wireCells){
  const costs=countCost({...legacy,items:[],wires},camera,profile,legacyCosts).materials.wires;
  if(costs.calls)cellGroup(cell,'wire',costs.triangles,costs.submittedTriangles,false);
 }
 const shadowItems=legacy.items.filter(row=>itemLod(row,camera,profile)===0&&legacyCosts[row.item][0].opaque>0);
 const shadows={shadowCalls:shadowItems.length?shadowPasses:0,
  shadowTriangles:shadowItems.reduce((n,row)=>n+legacyCosts[row.item][0].opaque,0)*shadowPasses,
  shadowSubmittedTriangles:(legacyCosts.variants[0]?.opaque??0)*shadowItems.length*shadowPasses};
 const street=add({...total},{...session1,...shadows});
 const {opaque,emit,wires}=session1.materials;
 passes[1]={...blank(),calls:opaque.calls+emit.calls,triangles:opaque.triangles+emit.triangles,submittedTriangles:opaque.submittedTriangles+emit.submittedTriangles,
  ...shadows,visible:legacy.items.filter(row=>itemLod(row,camera,profile)>=0).length};
 passes[2]={...blank(),...wires};street.visible=total.visible+passes[1].visible;
 const cells=new Map();
 for(const group of cellGroups.values()){
  const cell=cells.get(group.cell)??{...blank(),cell:group.cell,kitCalls:0,bikeCalls:0,decalCalls:0};
  for(const key of ['triangles','submittedTriangles','shadowTriangles','shadowSubmittedTriangles'])cell[key]+=group[key];
  cell.calls++;cell.kitCalls++;if(group.cast)cell.shadowCalls+=shadowPasses;cells.set(group.cell,cell);
 }
 const cellRows=[...cells.values()].sort((a,b)=>a.cell.localeCompare(b.cell)),budget=dressingAdmission(profile,total,street,view);
 budget.cellChecks=cellRows.map(c=>({cell:c.cell,kitCalls:c.kitCalls,bikeCalls:c.bikeCalls,decalCalls:c.decalCalls,ok:c.kitCalls<=13&&c.bikeCalls<=2&&c.decalCalls<=1}));
 budget.ok&&=budget.cellChecks.every(c=>c.ok);
 return {profile,...total,callsTotal:total.calls+total.shadowCalls,trianglesPipeline:total.submittedTriangles+total.shadowSubmittedTriangles,
  perPass:passes,visible,street,cells:cellRows,budget,complete:true};
}
