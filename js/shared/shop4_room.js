import {SHOP_KIT_TYPES as FOOD_TYPES,getShopKitLayout as foodLayout} from './shop4_food_data.js';
import {SHOP_KIT_TYPES as SERVICE_TYPES,getShopKitLayout as serviceLayout} from './shop4_service_data.js';
import {SHOP_KIT_TYPES as RETAIL_TYPES,getShopKitLayout as retailLayout} from './shop4_retail_data.js';

export const SHOP4_ROOM_VERSION=1;
const layouts=new Map([
 ...FOOD_TYPES.map(type=>[type,foodLayout]),
 ...SERVICE_TYPES.map(type=>[type,serviceLayout]),
 ...RETAIL_TYPES.map(type=>[type,retailLayout]),
]);
const cache=new Map(),edges=new WeakMap(),EMPTY=Object.freeze([]);
const EPS=1e-9,CLEARANCE=.3,SPACINGS=[.5,.6,.75,1];
const byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const active=(node,level)=>!!(node.activeMask&(1<<(level-1)));

export function encodeNode(n){
 if(!Number.isInteger(n)||n<0||n>383)throw TypeError('invalid_shop_node');
 return {x:n%24,z:Math.floor(n/24)};
}
export function decodeCell(x,z){
 if(!Number.isInteger(x)||!Number.isInteger(z)||x<0||x>23||z<0||z>15)throw TypeError('invalid_shop_cell');
 return z*24+x;
}
export function selectable(node,{isHolder=false}={}){
 if(!node)return false;
 if(node.who===undefined)return true;
 const who=node.who.split('|');
 return who.includes('customer')||who.includes('player')||isHolder&&who.includes('owner');
}

function geometry(layout){
 return {W:layout.room.W,D:layout.room.D,solids:layout.solids.map(r=>{
  const angle=r.yaw*Math.PI/180;
  return {x:r.x+r.w/2,z:r.z+r.d/2,hw:r.w/2+CLEARANCE,hd:r.d/2+CLEARANCE,
   cos:Math.cos(angle),sin:Math.sin(angle)};
 })};
}
// Inverse of rectMatrix's yaw about the rectangle centre. Exact tangency at
// 0.3 m is clear; EPS only absorbs floating-point noise at that boundary.
function inside(s,x,z){
 const dx=x-s.x,dz=z-s.z;
 return Math.abs(s.cos*dx-s.sin*dz)<s.hw-EPS&&Math.abs(s.sin*dx+s.cos*dz)<s.hd-EPS;
}
function inRoom(g,x,z){
 // The apron and room share one open floor: x=0 is deliberately no wall.
 return x>=-2+CLEARANCE-EPS&&x<=g.W-CLEARANCE+EPS&&z>=CLEARANCE-EPS&&z<=g.D-CLEARANCE+EPS;
}
const clear=(g,x,z)=>inRoom(g,x,z)&&!g.solids.some(s=>inside(s,x,z));
function intersects(s,a,b){
 const local=p=>{const dx=p.x-s.x,dz=p.z-s.z;return [s.cos*dx-s.sin*dz,s.sin*dx+s.cos*dz];};
 const start=local(a),end=local(b);let lo=0,hi=1;
 for(const [axis,half]of [[0,s.hw-EPS],[1,s.hd-EPS]]){
  const delta=end[axis]-start[axis];
  if(Math.abs(delta)<1e-12){if(Math.abs(start[axis])>=half)return false;}
  else{
   const t1=(-half-start[axis])/delta,t2=(half-start[axis])/delta;
   lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
  }
 }
 return hi-lo>EPS;
}
function swept(g,a,b){
 const blockers=g.solids.filter(s=>!(a.kind!=='lattice'&&inside(s,a.x,a.z))&&!(b.kind!=='lattice'&&inside(s,b.x,b.z)));
 // Clip as well as sampling: a very short diagonal corner crossing can fall
 // between the required <=0.1 m samples.
 if(blockers.some(s=>intersects(s,a,b)))return false;
 const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.1));
 for(let i=0;i<=steps;i++){
  const t=i/steps,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
  if(!inRoom(g,x,z)||blockers.some(s=>inside(s,x,z)))return false;
 }
 return true;
}
function candidate(shopType,all,gs,spacing){
 const top=all[3],nodes=[],grid=[],anchors=[top.entry,...top.points.filter(p=>p.id!==top.entry.id).sort(byId)];
 const add=(p,kind,field)=>{
  const activeMask=all.reduce((mask,l,i)=>mask|(l[field].some(row=>row.id===p.id)?1<<i:0),0);
  nodes.push(Object.freeze({n:nodes.length,id:p.id,kind,x:p.x,y:p.y,z:p.z,yaw:p.yaw,activeMask,who:p.o?.who}));
 };
 for(const p of anchors)add(p,p.id===top.entry.id?'entry':'point','points');
 for(const p of [...top.seats].sort(byId))add(p,'seat','seats');
 const anchorCount=nodes.length;
 for(let iz=0;iz*spacing<=top.room.D+EPS;iz++){
  const row=[];grid.push(row);
  for(let ix=0;-2+ix*spacing<=top.room.W+EPS;ix++){
   const x=-2+ix*spacing,z=iz*spacing,activeMask=gs.reduce((mask,g,i)=>mask|(clear(g,x,z)?1<<i:0),0);
   if(!activeMask)continue;
   const n=nodes.length;row[ix]=n;
   nodes.push(Object.freeze({n,id:`grid:${iz}:${ix}`,kind:'lattice',x,y:0,z,yaw:0,activeMask,who:undefined}));
  }
 }
 const diagnostics=[],adjacency=[];
 if(nodes.length>384)return {diagnostics:all.map(l=>({shopType,level:l.level,spacing,nodes:nodes.length,reason:'node_limit'}))};
 for(let level=1;level<=4;level++){
  const g=gs[level-1],neighbours=nodes.map(()=>[]);
  const connect=(a,b)=>{
   if(b===undefined||!active(nodes[a],level)||!active(nodes[b],level))return;
   if(Math.hypot(nodes[a].x-nodes[b].x,nodes[a].z-nodes[b].z)>spacing*Math.SQRT2+EPS||!swept(g,nodes[a],nodes[b]))return;
   neighbours[a].push(b);neighbours[b].push(a);
  };
  for(let a=0;a<anchorCount;a++)for(let b=a+1;b<nodes.length;b++)connect(a,b);
  for(let iz=0;iz<grid.length;iz++)for(let ix=0;ix<grid[iz].length;ix++){
   const a=grid[iz][ix];if(a===undefined)continue;
   for(const [dx,dz]of [[1,0],[-1,1],[0,1],[1,1]])connect(a,grid[iz+dz]?.[ix+dx]);
  }
  const seen=new Set([0]),queue=[0];
  for(let i=0;i<queue.length;i++)for(const n of neighbours[queue[i]])if(!seen.has(n)){seen.add(n);queue.push(n);}
  const missing=nodes.slice(0,anchorCount).filter(n=>active(n,level)&&!seen.has(n.n)).map(n=>({n:n.n,id:n.id}));
  if(missing.length)diagnostics.push({shopType,level,spacing,nodes:nodes.length,reason:'unreachable_anchors',missing});
  adjacency.push(Object.freeze(neighbours.map(ns=>Object.freeze(ns.sort((a,b)=>a-b)))));
 }
 return {nodes:Object.freeze(nodes),adjacency,diagnostics};
}
export function shop4RoomContract(shopType,level){
 if(!layouts.has(shopType)||!Number.isInteger(level)||level<1||level>4)throw TypeError('invalid_shop_room');
 if(!cache.has(shopType)){
  const all=[1,2,3,4].map(l=>layouts.get(shopType)(shopType,l)),gs=all.map(geometry),diagnostics=[];
  let built;
  for(const spacing of SPACINGS){
   const result=candidate(shopType,all,gs,spacing);diagnostics.push(...result.diagnostics);
   if(result.diagnostics.length)continue;
   built=Object.freeze(all.map((l,i)=>{
    const room=Object.freeze({version:SHOP4_ROOM_VERSION,shopType,level:l.level,spacing,nodes:result.nodes,entry:0});
    edges.set(room,result.adjacency[i]);return room;
   }));break;
  }
  if(!built)throw Object.assign(Error(`shop4_room_no_go: ${JSON.stringify(diagnostics)}`),{diagnostics});
  cache.set(shopType,built);
 }
 return cache.get(shopType)[level-1];
}
// Authority and client traversal consume this one cached geometric predicate.
// Permissions and live seat occupancy are intentionally checked by the caller.
export function shop4Neighbours(room,n){
 const graph=edges.get(room);if(!graph)throw TypeError('invalid_shop_room');
 return Number.isInteger(n)&&n>=0?graph[n]??EMPTY:EMPTY;
}
