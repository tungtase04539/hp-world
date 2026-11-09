import {STREET_RULES} from './street_data.js';
import {WIRE_RADIUS} from './wires.js';
import {BUDGET,SHARES,budgetFor,evaluate} from '../budget.js';
import {buildBoundedKitMeshes,dressingRows,dressingLod,dressingCell} from './meshes.js';
export const CELL=300;
export const SESSION_LIMITS=Object.freeze(Object.fromEntries(['T3','T2','T2M','T1','T0'].map((p,i)=>[p,{calls:[28,24,13,10,6][i],ownerMainCalls:budgetFor(p).callsMain,triangles:[480000,320000,144000,80000,32000][i]}])));
const PROFILES=Object.freeze(Object.keys(SESSION_LIMITS));
const streetTotals=Object.fromEntries(PROFILES.map(profile=>{
 const b=budgetFor(profile),share=STREET_RULES.caps.draw_calls_street_share[profile];
 const callsStreetTotal=Math.floor((b.callsMain??b.callsTotal)*share);
 const trianglesStreetTotal=SHARES[profile]?b.trisTotal*SHARES[profile].trisTotal.street:null;
 return [profile,Object.freeze({calls:callsStreetTotal-SESSION_LIMITS[profile].calls,callsStreetTotal,
  triangles:trianglesStreetTotal===null?null:trianglesStreetTotal-SESSION_LIMITS[profile].triangles,
  trianglesStreetTotal})];
}));
export const DRESSING_LIMITS=Object.freeze(streetTotals);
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
export const KIT_COSTS = Object.freeze(Object.fromEntries(Object.entries({
 pole_round_85:[[224,0],[68,0],[24,0]],pole_round_10:[[224,0],[68,0],[24,0]],pole_round_12:[[224,0],[68,0],[24,0]],
 pole_square_85:[[108,0],[32,0],[24,0]],pole_h_75:[[96,0],[32,0],[24,0]],pole_twin_trafo:[[320,0],[60,0],[24,0]],
 pole_round_10_lamp:[[380,2],[92,0],[24,0]],meter_cluster_3x2:[[108,0],[2,0],[0,0]],meter_cluster_4x3:[[192,0],[2,0],[0,0]],
 meter_cluster_2x1:[[52,0],[2,0],[0,0]],telecom_box:[[24,0],[2,0],[0,0]],lamp_arm_led:[[24,2],[4,2],[0,0]],lamp_arm_sodium:[[24,2],[4,2],[0,0]],
 sign_band:[[14,0],[2,0],[0,0]],sign_blade:[[26,0],[2,0],[0,0]],sign_lightbox:[[12,14],[2,0],[0,0]],
 sign_banner:[[34,0],[2,0],[0,0]],sign_standee:[[4,0],[2,0],[0,0]],sign_cube:[[12,2],[2,0],[0,0]],
 awn_canvas_fixed:[[40,0],[4,0],[0,0]],awn_canvas_retract:[[50,0],[2,0],[0,0]],awn_ton:[[48,0],[2,0],[0,0]],
 awn_polycarb:[[48,0],[2,0],[0,0]],awn_tarp_tied:[[50,0],[2,0],[0,0]],awn_dome_french:[[18,0],[2,0],[0,0]],
 umb_round_24:[[80,0],[32,0],[0,0]],umb_round_30:[[80,0],[32,0],[0,0]],umb_round_20_tilt:[[80,0],[32,0],[0,0]],umb_square_25:[[60,0],[6,0],[0,0]],
 stool_low_red:[[60,0],[12,0],[0,0]],stool_low_blue:[[60,0],[12,0],[0,0]],stool_mid_red:[[60,0],[12,0],[0,0]],chair_lowback_blue:[[72,0],[24,0],[0,0]],
 table_low_blue:[[60,0],[12,0],[0,0]],table_mid_inox:[[60,0],[12,0],[0,0]],bench_wood:[[36,0],[12,0],[0,0]],tea_kit:[[180,0],[12,0],[0,0]],ice_box:[[24,0],[2,0],[0,0]],stools_stack:[[2,0],[2,0],[0,0]],
 cart_glass:[[158,0],[12,0],[0,0]],cart_fruit:[[64,0],[4,0],[0,0]],ganh:[[94,0],[4,0],[0,0]],stall_table_umb:[[104,0],[32,0],[0,0]],stall_table:[[64,0],[12,0],[0,0]],seafood_basins:[[100,0],[4,0],[0,0]],cart_sugarcane:[[164,0],[12,0],[0,0]],kiosk_steel:[[38,0],[12,0],[0,0]],
 bin_240:[[88,0],[12,0],[0,0]],bin_120:[[88,0],[12,0],[0,0]],bin_pedal:[[40,0],[2,0],[0,0]],trash_bags:[[80,0],[20,0],[0,0]],plant_styro:[[14,0],[2,0],[0,0]],water_jugs:[[128,0],[12,0],[0,0]],tyre_stack:[[192,0],[8,0],[0,0]],compressor:[[84,0],[12,0],[0,0]],carton_stack:[[24,0],[2,0],[0,0]],burn_bin:[[40,0],[2,0],[0,0]],bollard:[[32,0],[2,0],[0,0]],helmet_rack:[[136,0],[24,0],[0,0]],goods_shelf:[[14,0],[2,0],[0,0]],flower_buckets:[[2,0],[2,0],[0,0]],
 ac_unit:[[36,0],[2,0],[0,0]],laundry_line:[[18,0],[2,0],[0,0]],bird_cage:[[18,0],[2,0],[0,0]],balcony_plants:[[2,0],[2,0],[0,0]],flag_holder:[[18,0],[2,0],[0,0]],inox_tank:[[60,0],[24,0],[0,0]],
}).map(([id,rows])=>[id,Object.freeze(rows.map(([opaque,emit])=>Object.freeze({opaque,emit})))])));
export function planCosts(plan){
 const costs={variants:{}};
 for(const id of new Set(plan.items.map(p=>p.item))){
  if(!KIT_COSTS[id])throw Error('Missing cost model for '+id);
  costs[id]=KIT_COSTS[id];
  for(let lod=0;lod<3;lod++){costs.variants[lod]||={opaque:0,emit:0};for(const key of ['opaque','emit'])costs.variants[lod][key]+=costs[id][lod][key];}
 }return costs;
}
export function countCost(plan,camera,profile=plan.profile,costs=planCosts(plan)){
 const groups=new Map(),materials={opaque:{calls:0,triangles:0,submittedTriangles:0},emit:{calls:0,triangles:0,submittedTriangles:0},wires:{calls:0,triangles:0,submittedTriangles:0}};
 for(const item of plan.items){const lod=itemLod(item,camera,profile);if(lod<0)continue;for(const key of ['opaque','emit']){
  const tri=costs[item.item]?.[lod]?.[key];if(!Number.isFinite(tri)||tri<0)throw Error('Missing cost model for '+item.item);if(!tri)continue;
  const g=key+':'+lod;groups.set(g,(groups.get(g)||0)+1);materials[key].triangles+=tri;materials[key].submittedTriangles+=costs.variants?.[lod]?.[key]||tri;
 }}
 for(const key of groups.keys())materials[key.split(':')[0]].calls++;
 const cells=new Map();for(const w of plan.wires){if(!cells.has(w.cell))cells.set(w.cell,{tri:0,b:[Infinity,Infinity,-Infinity,-Infinity]});const row=cells.get(w.cell);row.tri+=(w.pts.length/3-1)*2;for(let i=0;i<w.pts.length;i+=3){row.b[0]=Math.min(row.b[0],w.pts[i]);row.b[1]=Math.min(row.b[1],w.pts[i+2]);row.b[2]=Math.max(row.b[2],w.pts[i]);row.b[3]=Math.max(row.b[3],w.pts[i+2]);}}
 for(const [cell,{tri,b}]of cells)if(wireCellVisible(cell,camera,profile,b)){materials.wires.calls++;materials.wires.triangles+=tri;materials.wires.submittedTriangles+=tri;}
 return {profile,calls:Object.values(materials).reduce((s,m)=>s+m.calls,0),triangles:Object.values(materials).reduce((s,m)=>s+m.triangles,0),submittedTriangles:Object.values(materials).reduce((s,m)=>s+m.submittedTriangles,0),materials};
}

const measuredModels=new WeakMap();
const metrics=()=>({calls:0,activeTriangles:0,submittedTriangles:0,shadowCalls:0,shadowTriangles:0,shadowSubmittedTriangles:0,visible:0});
const metricKeys=Object.keys(metrics());
function add(target,source){for(const k of metricKeys)target[k]+=source[k]??0;return target;}
function geometryModel(plan,profile){
 let profiles=measuredModels.get(plan);if(!profiles){profiles=new Map();measuredModels.set(plan,profiles);}if(profiles.has(profile))return profiles.get(profile);
 const built=buildBoundedKitMeshes(plan,{profile});
 try{
  const result={records:built.records.map(r=>({row:r.row,id:r.id,pass:r.pass,cell:r.cell,bounds:r.bounds})),
   batches:built.batches.map(b=>({cell:b.cell,key:b.key,cast:b.cast,ranges:b.ranges.map(r=>({...r}))}))};
  profiles.set(profile,result);return result;
 }finally{built.dispose();}
}
function bucket(row){
 if(row.bucket)return row.bucket;
 const cat=STREET_RULES.caps.instances.T3;
 if(row.kind==='awning')return 'awnings';if(row.kind==='sign')return 'signs';
 if(row.kind==='umbrella')return 'umbrellas';if(row.pass===5)return 'quan_items';
 if(row.pass===3)return 'facade_clutter';if(row.pass===6)return 'bikes_mid';
 if(row.pass===8)return 'decals';if(row.pass<=2)return 'poles';
 if(cat.clutter!==undefined)return 'clutter';throw Error('Unknown dressing cap bucket');
}
/** Reject untrimmed plans; never silently discard a mandatory category. */
export function dressingAdmission(plan,profile=plan.profile){
 if(!BUDGET[profile]||plan.profile!==profile)throw Error('Dressing profile must match finished plan');
 const parts=dressingRows(plan),used=new Map(),violations=[];
 for(const row of [...parts.kit,...parts.signs.map(s=>({...s,bucket:'signs'})),...parts.bikes,...parts.decals]){
  const key=dressingCell(row)+'|'+bucket(row),n=row.count??1;if(!Number.isInteger(n)||n<0)throw Error('Invalid dressing count '+row.id);
  used.set(key,(used.get(key)??0)+n);
 }
 for(const [key,count] of [...used].sort(([a],[b])=>a.localeCompare(b))){const [cell,kind]=key.split('|'),cap=STREET_RULES.caps.instances[profile][kind];
  if(cap===undefined)throw Error('Missing authored dressing cap '+kind);
  if(typeof cap!=='string'&&count>cap)violations.push({cell,kind,count,cap});
 }
 const near=new Set(plan.bikeLods?.near??[]),nearCells=new Map();for(const b of parts.bikes)if(near.has(b.id))nearCells.set(b.cell,(nearCells.get(b.cell)??0)+1);
 for(const [cell,count] of nearCells)if(count>STREET_RULES.caps.instances[profile].bikes_near)violations.push({cell,kind:'bikes_near',count,cap:STREET_RULES.caps.instances[profile].bikes_near});
 return {ok:violations.length===0,violations,counts:[...used].map(([key,count])=>({key,count}))};
}
function shadowCount(view){
 const n=view.shadowPasses??0;if(!Number.isSafeInteger(n)||n<0)throw Error('An explicit nonnegative shadowPasses count is required');return n;
}
function factory(view,key,required){
 const value=view.factories?.[key];if(!value&&required)throw Error('Await buildStreetVisuals.ready and provide its costView: missing '+key+' factory measurements');
 const fields={signs:['callsMain','trianglesActive','trianglesSubmitted','near','cards'],bikes:['calls','activeTriangles','submittedTriangles','shadowCalls','shadowTriangles','shadowSubmittedTriangles'],decals:['calls','triangles','submittedTriangles','active']};
 if(value)for(const name of fields[key])if(!Number.isFinite(value[name])||value[name]<0)throw Error('Invalid factory measurement '+key+'.'+name);
 return value;
}
/**
 * Pure kit/legacy costs plus measurements from the actual specialized factories.
 * `view.factories` is obtained from visual.costView(); no atlas packing or bike
 * triangle estimates are invented before their asynchronous readiness barrier.
 */
export function dressingCosts(plan,view={},profile=plan?.profile){
 if(!BUDGET[profile])throw Error('Unknown dressing profile '+profile);
 const camera=view.camera??view,position=camera.position??camera;
 if(!Number.isFinite(position.x)||!Number.isFinite(position.z))throw Error('Invalid dressing cost view');
 if(view.factoryPosition&&(position.x!==view.factoryPosition.x||position.z!==view.factoryPosition.z))throw Error('Stale factory view: call visual.update before costView');
 const parts=dressingRows(plan),model=view.kitModel??geometryModel(plan,profile),shadows=shadowCount(view),perPass=Object.fromEntries([1,2,3,4,5,6,7,8].map(p=>[p,metrics()]));
 const cells=new Map(),session2=metrics(),legacy=metrics(),visible=new Map(),cellRow=cell=>{if(!cells.has(cell))cells.set(cell,{cell,...metrics(),kitCalls:0,bikeCalls:0,decalCalls:0});return cells.get(cell);};
 for(const r of model.records)visible.set(r.id,dressingLod(r.row,r.bounds,camera,profile));
 const seen=new Map();
 for(const b of model.batches){
  const selected=b.ranges.filter(r=>visible.get(r.id)===r.lod);if(!selected.length)continue;
  const n=selected.reduce((s,r)=>s+r.triangles,0),cast=b.cast&&view.castShadow!==false;
  const totals={...metrics(),calls:1,activeTriangles:n,submittedTriangles:n,shadowCalls:cast?shadows:0,shadowTriangles:cast?n*shadows:0,shadowSubmittedTriangles:cast?n*shadows:0};
  add(session2,totals);const cell=cellRow(b.cell);add(cell,totals);cell.kitCalls++;
  // callsTouched is intentionally non-additive: one physical batch can carry
  // several passes. Triangle and shadow attribution remains exactly additive.
  for(const pass of new Set(selected.map(r=>r.pass))){const p=perPass[pass],tri=selected.filter(r=>r.pass===pass).reduce((s,r)=>s+r.triangles,0);p.calls++;p.activeTriangles+=tri;p.submittedTriangles+=tri;if(cast){p.shadowCalls+=shadows;p.shadowTriangles+=tri*shadows;p.shadowSubmittedTriangles+=tri*shadows;}}
  for(const r of selected){if(!seen.has(r.pass))seen.set(r.pass,new Set());seen.get(r.pass).add(r.id);}
 }
 for(const [pass,ids] of seen){perPass[pass].visible=ids.size;session2.visible+=ids.size;}
 const sign=factory(view,'signs',parts.signs.length),bike=factory(view,'bikes',parts.bikes.length),decal=factory(view,'decals',parts.decals.length);
 if(sign){const p={...metrics(),calls:sign.callsMain,activeTriangles:sign.trianglesActive,submittedTriangles:sign.trianglesSubmitted,visible:sign.near+sign.cards};add(perPass[3],p);add(session2,p);
  if(sign.callsMain&&!view.signCells)throw Error('Missing sign page/cell measurements');
  for(const c of view.signCells??[]){const target=cellRow(c.cell);target.kitCalls+=c.calls;add(target,c);}
 }
 if(bike){const p={...metrics(),calls:bike.calls,activeTriangles:bike.activeTriangles,submittedTriangles:bike.submittedTriangles,shadowCalls:bike.shadowCalls,shadowTriangles:bike.shadowTriangles,shadowSubmittedTriangles:bike.shadowSubmittedTriangles,visible:Object.values(bike.visible).reduce((n,a)=>n+a.length,0)};add(perPass[6],p);add(session2,p);for(const c of bike.cells){const target=cellRow(c.cell);target.bikeCalls+=c.calls;target.calls+=c.calls;target.submittedTriangles+=c.submittedTriangles;target.activeTriangles+=c.activeTriangles;}}
 if(decal){const p={...metrics(),calls:decal.calls,activeTriangles:decal.triangles,submittedTriangles:decal.submittedTriangles,visible:decal.active};add(perPass[8],p);add(session2,p);for(const c of view.decalCells??[]){const target=cellRow(c.cell);target.decalCalls+=c.calls;add(target,c);}}
 const legacyPlan={items:parts.legacy,wires:plan.wires??[]},old=countCost(legacyPlan,camera,profile),oldCosts=planCosts(legacyPlan);
 legacy.calls=old.calls;legacy.activeTriangles=old.triangles;legacy.submittedTriangles=old.submittedTriangles;
 const oldCells=new Map();
 for(const item of parts.legacy){const lod=itemLod(item,camera,profile);if(lod<0)continue;legacy.visible++;
  const cell=dressingCell(item),target=cellRow(cell);if(!oldCells.has(cell))oldCells.set(cell,new Set());
  for(const key of ['opaque','emit'])if(oldCosts[item.item][lod][key]){oldCells.get(cell).add(key+':'+lod);target.activeTriangles+=oldCosts[item.item][lod][key];target.submittedTriangles+=oldCosts.variants[lod][key];}
  if(lod===0&&view.castShadow!==false){legacy.shadowTriangles+=oldCosts[item.item][lod].opaque*shadows;legacy.shadowSubmittedTriangles+=oldCosts.variants[lod].opaque*shadows;}
 }
 for(const [cell,groups] of oldCells){const target=cellRow(cell);target.kitCalls+=groups.size;target.calls+=groups.size;}
 const wireCells=new Map();for(const w of legacyPlan.wires){if(!wireCells.has(w.cell))wireCells.set(w.cell,[]);wireCells.get(w.cell).push(w);}
 for(const [cell,wires] of wireCells){const c=countCost({items:[],wires},camera,profile);if(c.calls){const target=cellRow(cell);target.kitCalls+=c.calls;target.calls+=c.calls;target.activeTriangles+=c.triangles;target.submittedTriangles+=c.submittedTriangles;}}
 if(legacy.shadowSubmittedTriangles)legacy.shadowCalls=shadows;
 Object.assign(perPass[2],{...metrics(),calls:old.materials.wires.calls,activeTriangles:old.materials.wires.triangles,submittedTriangles:old.materials.wires.submittedTriangles});
 Object.assign(perPass[1],legacy,{calls:legacy.calls-perPass[2].calls,activeTriangles:legacy.activeTriangles-perPass[2].activeTriangles,submittedTriangles:legacy.submittedTriangles-perPass[2].submittedTriangles});
 const total=add(add(metrics(),legacy),session2),limits=DRESSING_LIMITS[profile],admission=dressingAdmission(plan,profile);
 const failures=[];
 const gate=(name,actual,limit)=>{if(limit!==null&&actual>limit)failures.push({name,actual,limit});};
 gate('session2.calls',session2.calls,limits.calls);gate('street.calls',total.calls,limits.callsStreetTotal);
 gate('session2.submittedTriangles',session2.submittedTriangles,limits.triangles);gate('street.submittedTriangles',total.submittedTriangles,limits.trianglesStreetTotal);
 for(const c of cells.values()){gate(c.cell+'.kitCalls',c.kitCalls,13);gate(c.cell+'.bikeCalls',c.bikeCalls,2);gate(c.cell+'.decalCalls',c.decalCalls,1);}
 const missingArt=decal?.missingArt??0,incomplete=missingArt>0||(decal?.invalid??0)>0||(decal?.orphaned??0)>0||(decal?.capDisabled??0)>0;
 const world=view.worldSample?evaluate(profile,view.worldSample):null,worldComplete=!!world&&Number.isFinite(view.worldSample.n)&&view.worldSample.n>0&&['callsTotal','callsMain','trisTotal','gfx2TexMiB','programsOverBase'].every(k=>{const row=world.rows.find(r=>r.key===k);return row&&(row.limit===null||typeof row.ok==='boolean');});
 const minimumPipeline=total.submittedTriangles+total.shadowSubmittedTriangles;gate('world.pipeline.minimum',minimumPipeline,BUDGET[profile].trisTotal);
 gate('world.calls.minimum',total.calls+total.shadowCalls,BUDGET[profile].callsTotal);
 const budget={limits,ok:admission.ok&&failures.length===0&&!incomplete&&(!world||world.pass),complete:worldComplete&&!incomplete,failures,admission,missingArt,
  world,wholeWorldTriangles:BUDGET[profile].trisTotal,pending:[...(!worldComplete?['whole-world programs/textures/main/shadow measurements']:[]),...(incomplete?['required factory content unavailable']:[])]};
 return {profile,...total,triangles:total.activeTriangles,callsTotal:total.calls+total.shadowCalls,pipelineTriangles:minimumPipeline,
  session2,legacy,perPass,cells:[...cells.values()].sort((a,b)=>a.cell.localeCompare(b.cell)),budget,limits,
  callsAttribution:'perPass and per-cell calls touch shared batches; totals count each batch once',shadowPasses:shadows};
}
