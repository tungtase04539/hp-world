import {STREET_RULES} from './street_data.js';
import {WIRE_RADIUS} from './wires.js';
import {budgetFor} from '../budget.js';
export const CELL=300;
export const SESSION_LIMITS=Object.freeze(Object.fromEntries(['T3','T2','T2M','T1','T0'].map((p,i)=>[p,{calls:[28,24,13,10,6][i],ownerMainCalls:budgetFor(p).callsMain,triangles:[480000,320000,144000,80000,32000][i]}])));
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
}).map(([id,rows])=>[id,rows.map(([opaque,emit])=>({opaque,emit}))])));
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
  const tri=costs[item.item]?.[lod]?.[key]||0;if(!tri)continue;
  const g=key+':'+lod;groups.set(g,(groups.get(g)||0)+1);materials[key].triangles+=tri;materials[key].submittedTriangles+=costs.variants?.[lod]?.[key]||tri;
 }}
 for(const key of groups.keys())materials[key.split(':')[0]].calls++;
 const cells=new Map();for(const w of plan.wires){if(!cells.has(w.cell))cells.set(w.cell,{tri:0,b:[Infinity,Infinity,-Infinity,-Infinity]});const row=cells.get(w.cell);row.tri+=(w.pts.length/3-1)*2;for(let i=0;i<w.pts.length;i+=3){row.b[0]=Math.min(row.b[0],w.pts[i]);row.b[1]=Math.min(row.b[1],w.pts[i+2]);row.b[2]=Math.max(row.b[2],w.pts[i]);row.b[3]=Math.max(row.b[3],w.pts[i+2]);}}
 for(const [cell,{tri,b}]of cells)if(wireCellVisible(cell,camera,profile,b)){materials.wires.calls++;materials.wires.triangles+=tri;materials.wires.submittedTriangles+=tri;}
 return {profile,calls:Object.values(materials).reduce((s,m)=>s+m.calls,0),triangles:Object.values(materials).reduce((s,m)=>s+m.triangles,0),submittedTriangles:Object.values(materials).reduce((s,m)=>s+m.submittedTriangles,0),materials};
}
