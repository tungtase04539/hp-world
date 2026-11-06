// G12c deterministic, conservative pedestrian placement. Outputs only the two owned JSON files.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {LM,ROADS_DT,RAIL} from '../js/mapdata.js';
import {groundHeightNoDeck,waterSD} from '../js/terrain.js';
import {RB_B64} from '../js/buildings_real.js';
import {decodeRB} from '../js/buildings_data.js';
import {footprintIndex} from '../js/footprints.js';
import {makeCorridorGuard} from '../js/npc4_policy.js';
import {roadHW,sidewalkW} from '../js/xsection.js';
import {buildRoadGraph,edgePoint} from '../js/roadgraph.js';
import {fromInterim} from '../js/shared/v2/npc80/convert.js';
const ROOT=fileURLToPath(new URL('../',import.meta.url));
export const RADIUS=1588;
const ZONES={K1:['opera','quanhoa','lechan','dennghe','rap78','thptnq'],K2:['cathedral','museum','nhnn','postoffice','ubnd','bridge_hvt'],K3:['market','lake','dentamky','thcstp'],K4:['bridge_binh'],K5:['station','nhaken'],K6:['port'],K7:['dinhhk','chuahang'],K8:['viettiep']};
const NEAR={'Nhà hát lớn':'opera','Quán hoa':'quanhoa','Bưu điện':'postoffice','Bảo tàng':'museum','cầu Hoàng Văn Thụ':'bridge_hvt','hồ Tam Bạc':'lake','sông Tam Bạc':'lake','Chợ Sắt':'market','bến Bính':'bridge_binh','sông Cấm':'bridge_binh','Ga Hải Phòng':'station','Nhà Kèn':'nhaken','Cảng Hoàng Diệu':'port','cổng cảng':'port','cầu cảng':'port','Đình Hàng Kênh':'dinhhk','bệnh viện Việt Tiệp':'viettiep'};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const hash=s=>[...s].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
const round=n=>Math.round(n*10000)/10000;
let geometry;
export function safety(){
 if(geometry)return geometry;
 const footprints=footprintIndex({rbData:decodeRB(RB_B64)}),carriageway=makeCorridorGuard(ROADS_DT,RAIL,roadHW);
 const safe=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&Math.hypot(x,z)<RADIUS&&groundHeightNoDeck(x,z)>=-.8&&waterSD(x,z)>=1.2&&!footprints.blocked(x,z)&&!carriageway(x,z);
 const segment=(a,b)=>{const steps=Math.max(1,Math.ceil(dist(a,b)/.25));for(let i=0;i<=steps;i++){const t=i/steps;if(!safe(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false;}return true;};
 const edge=(p)=>{for(let i=0;i<16;i++){const a=i*Math.PI/8;if(footprints.blocked(p.x+Math.sin(a)*2.5,p.z+Math.cos(a)*2.5))return true;}return false;};
 return geometry={safe,segment,edge,footprints,carriageway};
}
let cachedNavigation;
function navigation(){
 if(cachedNavigation)return cachedNavigation;
 const {safe,segment,edge}=safety(),roadGraph=buildRoadGraph(ROADS_DT,{radius:RADIUS,margin:0,includeFootways:true});
 const nodes=[],adj=[],cells=new Map(),key=p=>`${Math.floor(p.x/4)}:${Math.floor(p.z/4)}`;
 const connect=(a,b)=>{const d=dist(nodes[a],nodes[b]);adj[a].push([b,d]);adj[b].push([a,d]);};
 for(let ei=0;ei<roadGraph.edges.length;ei++){
  const e=roadGraph.edges[ei],r=ROADS_DT[e.ri],foot=['w','h'].includes(e.c);
  for(const side of foot?[0]:[-1,1]){
   let prev=null;
   const count=Math.ceil(e.L/2);
   for(let i=0;i<=count;i++){
    const p=edgePoint(e,0,e.L*i/count,{}),offset=foot?0:roadHW(r??e)+Math.max(.9,sidewalkW(r??e)*.55);
    const q={x:round(p.x-p.tz*offset*side),z:round(p.z+p.tx*offset*side),face:round(Math.atan2(p.tx,p.tz)),edge:ei};
    if(!safe(q.x,q.z)){prev=null;continue;}
    const id=nodes.length;nodes.push(q);adj.push([]);
    if(prev!==null&&segment(nodes[prev],q))connect(prev,id);
    prev=id;
    const cell=key(q),list=cells.get(cell)??[];list.push(id);cells.set(cell,list);
   }
  }
 }
 // Join only physically certified access segments, never a centreline shortcut.
 for(let a=0;a<nodes.length;a++){
  const q=nodes[a],cx=Math.floor(q.x/4),cz=Math.floor(q.z/4);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const b of cells.get(`${cx+dx}:${cz+dz}`)??[]){
   if(b<=a||nodes[b].edge===q.edge||dist(q,nodes[b])>3)continue;
   if(segment(q,nodes[b]))connect(a,b);
  }
 }
 const components=[],seen=new Set();
 for(let n=0;n<nodes.length;n++)if(!seen.has(n)){
  const ids=[],queue=[n];seen.add(n);
  while(queue.length){const a=queue.pop();ids.push(a);for(const [b]of adj[a])if(!seen.has(b)){seen.add(b);queue.push(b);}}
  ids.sort((a,b)=>a-b);const c=components.length;for(const a of ids)nodes[a].component=c;
  components.push(ids);
 }
 const sheltered=nodes.map(p=>edge(p));
 const shelterFor=nodes.map((p,id)=>{
  const choices=[],cx=Math.floor(p.x/4),cz=Math.floor(p.z/4);
  for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++)for(const i of cells.get(`${cx+dx}:${cz+dz}`)??[])
   if(i!==id&&sheltered[i]&&nodes[i].component===p.component&&dist(nodes[i],p)<=12)choices.push(i);
  choices.sort((a,b)=>dist(nodes[a],p)-dist(nodes[b],p)||a-b);
  return choices[0]??(sheltered[id]?id:undefined);
 });
 return cachedNavigation={nodes,adj,components,sheltered,shelterFor,roadGraph};
}
function shortest(nav,a,b){
 if(a===b)return [a];
 const d=new Map([[a,0]]),prev=new Map(),open=[[0,a]];
 while(open.length){open.sort((a,b)=>b[0]-a[0]||b[1]-a[1]);const [cost,u]=open.pop();if(cost!==d.get(u))continue;if(u===b)break;
  for(const [v,w]of nav.adj[u])if(cost+w<(d.get(v)??Infinity)){d.set(v,cost+w);prev.set(v,u);open.push([cost+w,v]);}
 }
 if(!prev.has(b))return null;
 const ids=[b];while(ids[0]!==a)ids.unshift(prev.get(ids[0]));return ids;
}
function simplify(points){
 if(points.length<=2)return points;
 const a=points[0],b=points.at(-1),dx=b.x-a.x,dz=b.z-a.z,ll=dx*dx+dz*dz;
 let max=0,at=1;
 for(let i=1;i<points.length-1;i++){const p=points[i],t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(ll||1)));const d=Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz);if(d>max){max=d;at=i;}}
 if(max<=1&&safety().segment(a,b))return [a,b];
 return [...simplify(points.slice(0,at+1)).slice(0,-1),...simplify(points.slice(at))];
}
export function generate(root=ROOT){
 const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
 const index=read('content/v2/npc_index.json'),places=read('content/v2/places.json'),nav=navigation(),points={},npcAnchors={},routes={},npcBlocks={};
 const findings={ruleCounts:{1:0,2:0,3:0},zoneCounts:{},fallbacks:[],unresolved:[],fastRoutes:[],missingCommutes:[]},work=[];
 const placeKey=p=>JSON.stringify([p.kind,p.zone,p.near??null,p.label]);
 for(const row of index.rows){
  const record=fromInterim(read(row.interimFile),row);if(record.error)throw Error(JSON.stringify(record.error));
  const id=record.id,zone=record.zone,placeMap=new Map();let preferredComponent=null;
  const workPlace=record.schedule.find(b=>b.activity==='work')?.place??record.workAnchor;
  const resolve=(p,isWork=false)=>{
   const key=placeKey(p);if(placeMap.has(key))return placeMap.get(key);
   const lm=NEAR[p.near]??ZONES[p.zone][hash(id+key)%ZONES[p.zone].length],target={x:LM[lm][0],z:LM[lm][1]};
   const supplied=[...places.zones,...places.special,...places.interiors].find(r=>r.id===p.id||r.name?.vi===p.label.vi)?.pos;
   const origin=supplied??target;
   let candidates=nav.nodes.map((n,i)=>({i,n,d:dist(n,origin)})).filter(v=>nav.components[v.n.component].length>=15&&(!isWork||work.every(w=>dist(w,v.n)>=1.5))&&(preferredComponent===null||v.n.component===preferredComponent));
   // Work is selected beside a real footprint so its rain shelter is locally reachable.
   candidates=candidates.filter(v=>nav.shelterFor[v.i]!==undefined);
   if(p.kind==='home'&&preferredComponent!==null){const workAnchor=points[placeMap.get(placeKey(workPlace))];const separated=candidates.filter(v=>dist(workAnchor,v.n)>=8);candidates=separated.length?separated:candidates.filter(v=>dist(workAnchor,v.n)>=1.5);}
   candidates.sort((a,b)=>a.d-b.d||a.i-b.i);
   let rule=supplied?1:2;
   let pick=candidates.find(v=>v.d<=(supplied?12:60));
   if(!pick){rule=3;const pool=candidates.slice(0,Math.min(24,candidates.length));pick=pool[hash(id+key)%pool.length];}
   if(!pick)throw Error('no_safe_anchor:'+id+':'+key);
   if(isWork&&preferredComponent===null)preferredComponent=pick.n.component;
   const aid=`${id}.a${placeMap.size}`,n=pick.n;
   points[aid]={x:n.x,z:n.z,face:n.face,npcId:id,zone:p.zone,kind:p.kind,label:p.label,near:p.near??null,landmark:lm,rule,node:pick.i};
   if(isWork)work.push(n);
   findings.ruleCounts[rule]++;findings.zoneCounts[p.zone]=(findings.zoneCounts[p.zone]??0)+1;
   if(rule===3)findings.fallbacks.push({anchorId:aid,zone:p.zone,landmark:lm,distance:round(pick.d),reason:preferredComponent===n.component?'safe_connected_zone_fallback':'no_landmark_footway_within_60m'});
   placeMap.set(key,aid);return aid;
  };
  resolve(workPlace,true);
  const home=resolve(record.homeAnchor);
  const blocks=record.schedule.map(b=>{const dry=resolve(b.place,b.activity==='work');let wet=dry;
   if(b.rain==='home')wet=home;
   else if(['shelter','indoors'].includes(b.rain)){
    const main=points[dry],n=nav.shelterFor[main.node];
    if(n===undefined){findings.unresolved.push({npcId:id,anchorId:dry,reason:'no_building_edge_shelter_within_12m'});}
    else {wet=dry+'.rain';if(!points[wet])points[wet]={...main,x:nav.nodes[n].x,z:nav.nodes[n].z,face:nav.nodes[n].face,node:n,shelterFor:dry};}
   }
   return {dry,wet};
  });
  // A commute block's destination is its next stationary place, including day wrap.
  for(let i=0;i<blocks.length;i++)if(record.schedule[i].activity==='commute'){
   let j=(i+1)%blocks.length;while(record.schedule[j].activity==='commute')j=(j+1)%blocks.length;
   blocks[i]={...blocks[j]};
  }
  npcAnchors[id]={home,work:resolve(workPlace),blocks};npcBlocks[id]={dry:[],wet:[]};
  for(const weather of ['dry','wet'])for(let i=0;i<blocks.length;i++){
   const from=blocks[(i+blocks.length-1)%blocks.length][weather],to=blocks[i][weather],rid=from+'>'+to;
   npcBlocks[id][weather].push(rid);
   if(!routes[rid]){
    const route=shortest(nav,points[from].node,points[to].node);
    if(!route)throw Error('unresolvable_safe_route:'+rid);
    const simplified=simplify(route.map(i=>nav.nodes[i])),pts=simplified.map(p=>[p.x,p.z]),cum=[0];
    for(let j=1;j<pts.length;j++)cum.push(round(cum.at(-1)+Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1])));
    routes[rid]={from,to,points:pts,cum,length:cum.at(-1),roadEdges:[...new Set(route.map(i=>nav.nodes[i].edge))]};
   }
   const b=record.schedule[i],seconds=(b.to-b.from)*7175/24,speed=routes[rid].length/seconds;
   if(speed>2*1.3)findings.fastRoutes.push({npcId:id,block:i,weather,speed:round(speed),route:rid});
   if(b.activity!=='commute'&&routes[rid].length>0&&weather==='dry')findings.missingCommutes.push({npcId:id,block:i,activity:b.activity,length:routes[rid].length});
  }
 }
 for(const p of Object.values(points))delete p.node;
 const envelope={version:1,owner:'G12',generator:'tools/npc80_paths.mjs'};
 return {anchors:{...envelope,radius:RADIUS,points,npcs:npcAnchors,findings},paths:{...envelope,walkSpeed:1.3,rideSpeed:6,routes,npcBlocks}};
}
export function serialize(root=ROOT){const data=generate(root);return Object.fromEntries(Object.entries(data).map(([k,v])=>[k,JSON.stringify(v)+'\n']));}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const files=serialize();if(Buffer.byteLength(files.paths)>600*1024)throw Error('paths_exceed_600KB');
 const dir=path.join(ROOT,'content/v2/npc80');
 if(process.argv.includes('--check')){for(const [name,bytes]of Object.entries(files))if(fs.readFileSync(path.join(dir,name+'.json'),'utf8')!==bytes)throw Error('generated_drift:'+name);}
 else {fs.mkdirSync(dir,{recursive:true});for(const [name,bytes]of Object.entries(files))fs.writeFileSync(path.join(dir,name+'.json'),bytes);}
 console.log('NPC80 generated:',Object.fromEntries(Object.entries(files).map(([k,v])=>[k,Buffer.byteLength(v)])));
}
