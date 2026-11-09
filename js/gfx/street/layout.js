// Private full-T3 reservations. Profile selection never releases planning blockers.
import {STREET_RULES, STREET_SIGN_SYSTEM} from './street_data.js';
import {CLEAR} from '../../clearance.js';

const PROFILES=['T3','T2','T2M','T1','T0'];
const COLLECTIONS=['items','wires','facades','signs','bikes','bikeRows','decals','seats','groups'];
const PRIORITY={wires:0,poles:1,signs:2,awnings:3,bikes_near:4,bikes_mid:4,umbrellas:5,quan_items:6,facade_clutter:7,clutter:7,decals:8};
const PRIVATE=new WeakMap(),EPS=1e-8,GRID=8;
const compare=(a,b)=>a<b?-1:a>b?1:0;
const finiteList=x=>Array.isArray(x)&&x.every(Number.isFinite);
function clone(value){
 if(value===null||['string','boolean'].includes(typeof value))return value;
 if(typeof value==='number'){if(!Number.isFinite(value))throw Error('Nonfinite candidate');return Object.is(value,-0)?0:value;}
 if(Array.isArray(value)||ArrayBuffer.isView(value))return Array.from(value,clone);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined).map(([k,v])=>[k,clone(v)]));
 throw Error('Nonserializable candidate');
}
function frozen(x){if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(frozen);Object.freeze(x);}return x;}
function privateState(state){
 let p=PRIVATE.get(state);
 if(!p){
  p={proposals:new Map(),buckets:new Map(),byGroup:new Map(),byCell:new Map(),accepted:new Set(),rejected:new Map(),invalidGroups:new Set(),
   published:new Map(),positions:new Map(),groupRows:new Map(),dirtyReasons:true,dirtyGroups:true};
  PRIVATE.set(state,p);state.privateOccupancy??=new Map();
  const reasons=[];let groups=[];p.reasons=reasons;
  Object.defineProperty(state,'rejections',{enumerable:true,configurable:true,get(){
   return reasons;
  }});
  Object.defineProperty(state,'groups',{enumerable:true,configurable:true,get(){
   if(p.dirtyGroups){groups=[...p.groupRows].map(([id,members])=>({id,members:[...members].sort(compare)})).sort((a,b)=>compare(a.id,b.id));p.dirtyGroups=false;}return groups;
  }});
  state.rejectionCounts={};
 }
 return p;
}
function rejection(state,p,id,row){
 const old=p.rejected.get(id),rows=p.reasons;
 let lo=0,hi=rows.length;while(lo<hi){const mid=(lo+hi)>>>1;if(compare(rows[mid].id,id)<0)lo=mid+1;else hi=mid;}
 if(old){const n=--state.rejectionCounts[old.reason];if(!n)delete state.rejectionCounts[old.reason];rows.splice(lo,1);}
 if(row){p.rejected.set(id,row);state.rejectionCounts[row.reason]=(state.rejectionCounts[row.reason]||0)+1;rows.splice(lo,0,row);}else p.rejected.delete(id);
}
function note(state,id,reason,detail=null){
 const p=privateState(state);rejection(state,p,id,{id,reason,...(detail?{detail}:{} )});return false;
}
// O(1) append/swap removal. Producers can read the current arrays immediately;
// stable-ID ordering is applied by the existing finalizer, never per reservation.
function publishRow(state,p,v,on){
 const id=v.row.id;if(p.published.has(id)===on)return;
 const change=(key,row)=>{
  let positions=p.positions.get(key);if(!positions)p.positions.set(key,positions=new Map());
  const rows=state[key]??(state[key]=[]);
  if(on){positions.set(id,rows.length);rows.push(row);}
  else{const at=positions.get(id),last=rows.pop();positions.delete(id);
   if(at<rows.length){rows[at]=last;positions.set(key==='signs'?p.signPlacements.get(last):last.id,at);
   }
  }
 };
 change(v.target,v.row);
 if(v.row.sign){p.signPlacements??=new Map();p.signPlacements.set(v.row.sign,id);change('signs',v.row.sign);}
 if(v.bucket!=='decals')change('occupancy',v.occupancy);
 if(v.row.groupId){
  let members=p.groupRows.get(v.group);if(on){if(!members)p.groupRows.set(v.group,members=new Set());members.add(id);}
  else{members?.delete(id);if(!members?.size)p.groupRows.delete(v.group);}p.dirtyGroups=true;
 }
 if(on)p.published.set(id,v);else p.published.delete(id);
}
function category(c){
 if(c.bucket)return Object.hasOwn(PRIORITY,c.bucket)?c.bucket:null;
 const role=c.role??c.renderRole??c.kind;
 if(c.pass===2||role==='wire')return 'wires';
 if(c.pass===1||['pole','lamp','attachment','meter'].includes(role))return 'poles';
 if(role==='sign')return 'signs';if(role==='awning')return 'awnings';if(role==='umbrella')return 'umbrellas';
 if(['bike','bikeRow','bike_row'].includes(role))return 'bikes_mid';
 if(['quan','seat','seating','stool','table'].includes(role))return 'quan_items';
 if(role==='decal')return 'decals';if(role==='facade_clutter')return 'facade_clutter';if(role==='clutter')return 'clutter';return null;
}
function target(c,bucket){
 if(c.collection&&COLLECTIONS.includes(c.collection)&&c.collection!=='groups')return c.collection;
 if(bucket==='wires')return 'wires';if(bucket==='poles'||bucket==='clutter'||bucket==='awnings'||bucket==='umbrellas')return 'items';
 if(bucket==='signs'||bucket==='facade_clutter')return 'facades';if(bucket==='decals')return 'decals';
 if(bucket==='bikes_near'||bucket==='bikes_mid')return c.kind==='bikeRow'||c.kind==='bike_row'?'bikeRows':'bikes';return 'seats';
}
function transform(p,pose,scale){
 let [x,y,z]=p.map((v,i)=>v*scale[i]);
 const pitch=pose.pitch||0,roll=pose.roll||0,yaw=pose.yaw||0;
 [y,z]=[y*Math.cos(pitch)-z*Math.sin(pitch),y*Math.sin(pitch)+z*Math.cos(pitch)];
 [x,y]=[x*Math.cos(roll)-y*Math.sin(roll),x*Math.sin(roll)+y*Math.cos(roll)];
 return [pose.x+x*Math.cos(yaw)+z*Math.sin(yaw),pose.y+y,pose.z-x*Math.sin(yaw)+z*Math.cos(yaw)];
}
function volume(source,pose,scale){
 if(!source)return null;
 const local=Array.isArray(source)?{polygon:source,space:'world',minY:pose.y,maxY:pose.y+1}:source;
 const points=local.polygon??local.points??local.footprint;
 let vertices=[];
 if(Array.isArray(local.min)&&Array.isArray(local.max)&&local.min.length===3&&local.max.length===3){
  if(!finiteList(local.min)||!finiteList(local.max)||local.min.some((v,i)=>v>local.max[i]))throw Error('Invalid bounds');
  for(const x of [local.min[0],local.max[0]])for(const y of [local.min[1],local.max[1]])for(const z of [local.min[2],local.max[2]])vertices.push([x,y,z]);
 }else if(Number.isFinite(local.x0)&&Number.isFinite(local.z0)&&Number.isFinite(local.x1)&&Number.isFinite(local.z1)){
  for(const x of [local.x0,local.x1])for(const z of [local.z0,local.z1])for(const y of [local.minY??pose.y,local.maxY??pose.y+1])vertices.push([x,y,z]);
 }else if(Array.isArray(points)&&points.length>=3){
  const lo=local.minY??0,hi=local.maxY??1;
  for(const point of points){
   if(!finiteList(point)||![2,3].includes(point.length))throw Error('Invalid footprint');
   if(point.length===3)vertices.push([...point]);else for(const y of [lo,hi])vertices.push([point[0],y,point[1]]);
  }
 }else throw Error('Missing bounds');
 if(vertices.some(v=>!finiteList(v)))throw Error('Nonfinite bounds');
 if(local.space!=='world')vertices=vertices.map(v=>transform(v,pose,scale));
 const sag=Math.max(0,local.sag??0),lean=Math.abs(local.lean??0);
 const lo=[0,1,2].map(i=>Math.min(...vertices.map(v=>v[i]))),hi=[0,1,2].map(i=>Math.max(...vertices.map(v=>v[i])));
 lo[1]-=sag;lo[0]-=lean;lo[2]-=lean;hi[0]+=lean;hi[2]+=lean;
 return {lo,hi,vertices,box:[lo[0],lo[2],hi[0],hi[2]]};
}
function samples(V){
 const [x0,z0,x1,z1]=V.box,points=[],nx=Math.ceil((x1-x0)/.2),nz=Math.ceil((z1-z0)/.2);
 if(nx>300||nz>300||(nx+1)*(nz+1)>16384)throw Error('Footprint exceeds bounded clearance grid');
 for(let i=0;i<=Math.max(1,nx);i++)for(let j=0;j<=Math.max(1,nz);j++)points.push([x0+(x1-x0)*i/Math.max(1,nx),z0+(z1-z0)*j/Math.max(1,nz)]);
 return points;
}
function overlaps(a,b){return a.lo.every((v,i)=>v<b.hi[i]-EPS&&a.hi[i]>b.lo[i]+EPS);}
function keys(box){
 const out=[];for(let x=Math.floor(box[0]/GRID);x<=Math.floor(box[2]/GRID);x++)for(let z=Math.floor(box[1]/GRID);z<=Math.floor(box[3]/GRID);z++)out.push(x+':'+z);return out;
}
function conflicts(A,B){
 if(A.group===B.group)return false;
 if(A.row.supportId===B.row.id||B.row.supportId===A.row.id)return false;
 if(A.bucket==='decals'||B.bucket==='decals')return false;
 return A.volumes.some(a=>B.volumes.some(b=>overlaps(a,b)));
}
// Resolve only the connected spatial component touched by a new reservation. Retaining
// geometry-valid proposals makes later high-priority arrivals independent of visit order.
function resolve(state,p,inserted){
 const component=new Set(),queue=[inserted];
 while(queue.length){
  const v=queue.pop();if(component.has(v.row.id))continue;component.add(v.row.id);
  for(const id of p.byGroup.get(v.group)||[])if(!component.has(id))queue.push(p.proposals.get(id));
  for(const key of keys(v.box))for(const id of p.buckets.get(key)||[]){const other=p.proposals.get(id);if(other&&!component.has(id)&&conflicts(v,other))queue.push(other);}
 }
 const groups=new Map();for(const id of component){const v=p.proposals.get(id);if(!groups.has(v.group))groups.set(v.group,[]);groups.get(v.group).push(v);p.accepted.delete(id);rejection(state,p,id,null);}
 const order=[...groups.entries()].sort(([a,A],[b,B])=>Math.min(...A.map(v=>PRIORITY[v.bucket]))-Math.min(...B.map(v=>PRIORITY[v.bucket]))||Math.min(...A.map(v=>v.row.priority??0))-Math.min(...B.map(v=>v.row.priority??0))||compare(a,b));
 const winners=[];
 for(const [group,rows] of order){
  const blocker=p.invalidGroups.has(group)?'atomic-group':rows.some(v=>winners.some(w=>conflicts(v,w)))?'private-occupancy':null;
  for(const row of rows)if(blocker)rejection(state,p,row.row.id,{id:row.row.id,reason:blocker});else p.accepted.add(row.row.id);
  if(!blocker)winners.push(...rows);
 }
 for(const id of component)publishRow(state,p,p.proposals.get(id),p.accepted.has(id));
}
function geometricReason(state,row,volumes,wall){
 const input=state.input,p=privateState(state);p.bayById??=new Map(input.bays.map(B=>[B.id,B]));
 const own=Number.isInteger(row.buildingIndex)?row.buildingIndex:p.bayById.get(row.bayId)?.buildingIndex;
 for(let i=0;i<volumes.length;i++){
  const V=volumes[i],canopy=i>0||row.canopy===true;
  for(const [x,z] of samples(V)){
   const ground=input.groundY(x,z);if(!Number.isFinite(ground))return 'nonfinite-surface';
   const body=V.hi[1]>ground+CLEAR.BODY_Y0+EPS&&V.lo[1]<ground+CLEAR.BODY_Y1-EPS;
   if(canopy&&V.lo[1]<ground+2.6-EPS)return 'canopy-low';
   if(body&&input.onCarriage(x,z))return 'carriageway';
   if(body&&input.nearPano(x,z,CLEAR.PANO_R))return 'pano';
   if(body){
    for(const door of input.nearDoors(x,z,.1))if(!door.isShop){
     const n=door.normal,dx=x-door.x,dz=z-door.z,lateral=dx*n[0]+dz*n[2],across=dx*n[2]-dz*n[0];
     if(Math.abs(across)<door.width/2-EPS&&lateral>-.3&&lateral<door.depth+EPS)return 'non-shop-door';
    }
    for(const S of input.nearSides(x,z,1)){
     const along=(x-S.ax)*S.ux+(z-S.az)*S.uz,lat=(x-S.ax)*S.nx+(z-S.az)*S.nz;
     if(along<0||along>S.L||lat>S.xs.fac)continue;
     if(!['h','w'].includes(S.c)&&lat<S.xs.curb)continue;
     const lane=S.walkWidth??0,kerb=S.xs.curb+.7;
     if(['p','s','t'].includes(S.c)&&lat>kerb-EPS&&lat<kerb+lane+EPS)return 'walk-lane';
     // R reserves a canonical 0.8m cross-side gap every 10m, independently of placements.
     if(S.c==='r'&&((along%10)+10)%10<.8-EPS)return 'residential-gap';
     if(['h','w'].includes(S.c)&&lat>S.xs.fac-lane-EPS)return 'alley-walk-lane';
    }
   }
   if(input.inBuilding(x,z)){
    if(!wall)return 'building';
    const at=input.buildingAt(x,z);if(own!==undefined&&at>=0&&at!==own)return 'other-building';
   }
   // Wall faces do not invoke ground obstacle discs; supports/body still do.
   if(!wall&&!canopy&&input.obstHit(x,z,.1,row))return 'ground-obstacle';
   if(body&&!wall&&input.clearDisc&&!input.clearDisc(x,z,0))return 'clear-disc';
  }
 }
 return null;
}

export function reservePlacement(state,candidate){
 if(!state||!candidate||typeof candidate.id!=='string'||!candidate.id)return state?note(state,String(candidate?.id??''),'missing-id'):false;
 const p=privateState(state),id=candidate.id;
 if(p.proposals.has(id))return note(state,id,'duplicate-id');
 let row,bucket,volumes,pose;
 try{
  row=clone(candidate);bucket=category(row);if(!bucket)return note(state,id,'unknown-kind');
  if(!Number.isInteger(row.pass)||row.pass<1||row.pass>8)return note(state,id,'invalid-pass');
  const sourcePose=Array.isArray(row.pose)?{x:row.pose[0],y:row.pose[1],z:row.pose[2],yaw:row.pose[3]??0}:row.pose;
  if(!sourcePose||!['x','z'].every(k=>Number.isFinite(sourcePose[k])))return note(state,id,'invalid-pose');
  pose={...sourcePose,y:sourcePose.y??state.input.groundY(sourcePose.x,sourcePose.z),yaw:sourcePose.yaw??0};
  if(!Object.values(pose).every(Number.isFinite))return note(state,id,'invalid-pose');
  if(row.supportTop!==undefined){if(!Number.isFinite(row.supportTop)||!row.supportId)return note(state,id,'invalid-support');pose.y=row.supportTop;}
  row.pose=pose;row.scale=typeof row.scale==='number'?[row.scale,row.scale,row.scale]:row.scale??[1,1,1];
  if(!finiteList(row.scale)||row.scale.length!==3||row.scale.some(v=>v<=0))return note(state,id,'invalid-scale');
  const wall=row.wallAttachment===true||row.attachment==='wall';
  const body=volume(row.body??row.bodyFootprint??row.footprint,pose,row.scale);
  const canopy=volume(row.canopyBounds,pose,row.scale);
  volumes=[body,canopy].filter(Boolean);if(!volumes.length)return note(state,id,'missing-footprint');
  const reason=geometricReason(state,row,volumes,wall);if(reason){
   if(row.groupId){p.invalidGroups.add(row.groupId);for(const oldId of p.byGroup.get(row.groupId)||[]){p.accepted.delete(oldId);rejection(state,p,oldId,{id:oldId,reason:'atomic-group'});publishRow(state,p,p.proposals.get(oldId),false);}}
   return note(state,id,reason);
  }
  if(row.sign){
   if(p.descriptors!==state.signDescriptors){p.descriptors=state.signDescriptors;p.signById=new Map(p.descriptors.map(s=>[s.id,s]));}
   const canonical=p.signById.get(row.sign.id);
   if(!canonical||JSON.stringify(canonical)!==JSON.stringify(row.sign))return note(state,id,'incompatible-sign');
   row.sign=canonical;
  }
  const cell=Math.floor(pose.x/300)+':'+Math.floor(pose.z/300);
  if(row.cell!==undefined&&row.cell!==cell)return note(state,id,'cell-mismatch');row.cell=cell;
  p.sideIds??=new Set(state.input.sides.map(S=>S.id));
  if(row.side&&!p.sideIds.has(row.side))return note(state,id,'unknown-side');
  delete row.seq;row.bucket=bucket;row.count=row.count??1;
  if(!Number.isInteger(row.count)||row.count<1)return note(state,id,'invalid-count');
  const box=[Math.min(...volumes.map(V=>V.box[0])),Math.min(...volumes.map(V=>V.box[1])),Math.max(...volumes.map(V=>V.box[2])),Math.max(...volumes.map(V=>V.box[3]))];
  const item={row:frozen(row),bucket,target:target(row,bucket),group:row.groupId??id,volumes,box};
  item.occupancy=frozen({id,groupId:row.groupId,cell:row.cell,bounds:volumes.map(q=>[...q.lo,...q.hi])});
  p.proposals.set(id,item);
  for(const [index,k]of [[p.byGroup,item.group],[p.byCell,row.cell]]){if(!index.has(k))index.set(k,new Set());index.get(k).add(id);}
  for(const k of keys(box)){if(!p.buckets.has(k))p.buckets.set(k,new Set());p.buckets.get(k).add(id);}
  state.privateOccupancy.set(id,frozen({id,groupId:item.group,cell:row.cell,bounds:volumes.map(V=>[...V.lo,...V.hi]),fullT3:true}));
  resolve(state,p,item);return p.accepted.has(id);
 }catch(e){return note(state,id,'invalid-geometry',e.message);}
}
function capValue(profile,bucket){
 if(bucket==='wires')return STREET_RULES.caps.instances[profile].wire_strands_near;
 const value=STREET_RULES.caps.instances[profile][bucket];
 if(value===undefined)throw Error('Missing authored cap '+bucket);
 if(Number.isFinite(value))return value;
 if(typeof value==='string')return null;
 throw Error('Invalid authored cap '+bucket);
}
function bucketFor(row,key){
 if(row.bucket)return row.bucket;
 if(key==='wires')return 'wires';if(key==='signs')return 'signs';if(key==='decals')return 'decals';if(key==='seats')return 'quan_items';if(key==='facades')return row.kind==='awning'?'awnings':'facade_clutter';
 return category(row)||'clutter';
}
export function trimDressing(state,profile='T3'){
 const stop=PROFILES.indexOf(profile);if(stop<0)throw Error('Unknown profile '+profile);
 const groups=new Map(),rejections=[...state.rejections],rejectionCounts={...state.rejectionCounts},capReasons=[];
 for(const key of COLLECTIONS)if(key!=='groups'&&key!=='signs')for(const row of state[key]||[]){
  const group=row.groupId??row.id;if(!groups.has(group))groups.set(group,[]);groups.get(group).push({key,row,bucket:bucketFor(row,key)});
 }
 let survivors=[...groups.entries()].sort(([a,A],[b,B])=>Math.min(...A.map(v=>PRIORITY[v.bucket]))-Math.min(...B.map(v=>PRIORITY[v.bucket]))||Math.min(...A.map(v=>v.row.priority??0))-Math.min(...B.map(v=>v.row.priority??0))||compare(a,b));
 // Prefix selection avoids atomic bin packing reintroducing a smaller low-tier group.
 for(let tier=0;tier<=stop;tier++){
  const name=PROFILES[tier],used=new Map(),blocked=new Set(),kept=[];
  for(const [id,rows] of survivors){
   const costs=new Map();for(const {row,bucket} of rows){
    const cell=row.cell??Math.floor((row.pose?.x??row.x??0)/300)+':'+Math.floor((row.pose?.z??row.z??0)/300),key=cell+'|'+bucket;
    costs.set(key,(costs.get(key)||0)+(row.count??1));
   }
   const failures=[];
   for(const [key,n] of costs){const [cell,bucket]=key.split('|'),cap=capValue(name,bucket);if(blocked.has(key)||(cap!==null&&(used.get(key)||0)+n>cap))failures.push({cell,bucket,cap,count:n});}
   if(failures.length){for(const [key] of costs)blocked.add(key);capReasons.push({id,profile:name,reason:'cell-cap',failures});continue;}
   kept.push([id,rows]);for(const [key,n] of costs)used.set(key,(used.get(key)||0)+n);
  }
  survivors=kept;
 }
 const selected=Object.fromEntries(COLLECTIONS.map(k=>[k,[]]));
 for(const [id,rows] of survivors){for(const {key,row} of rows)selected[key].push(row);if(rows.some(v=>v.row.groupId))selected.groups.push({id,members:rows.map(v=>v.row.id).sort(compare)});}
 selected.signs=[...(state.signs||[])];
 for(const sign of survivors.flatMap(([,rows])=>rows.map(v=>v.row.sign).filter(Boolean)))if(!selected.signs.some(x=>x.id===sign.id))selected.signs.push(sign);
 const bikes=survivors.flatMap(([,rows])=>rows.filter(v=>v.bucket==='bikes_mid'||v.bucket==='bikes_near').map(v=>v.row)),near=[];
 let nearSurvivors=bikes;
 for(let i=0;i<=stop;i++){
  const used=new Map(),cap=STREET_RULES.caps.instances[PROFILES[i]].bikes_near;
  nearSurvivors=nearSurvivors.filter(row=>{const n=(used.get(row.cell)||0)+(row.count??1);used.set(row.cell,n);return n<=cap;});
 }
 near.push(...nearSurvivors.map(row=>row.id));
 selected.bikeLods={near:near.sort(compare),mid:bikes.map(row=>row.id).sort(compare)};
 selected.rejections=rejections;selected.rejectionCounts=rejectionCounts;selected.capReasons=capReasons;
 for(const key of COLLECTIONS)selected[key].sort((a,b)=>compare(a.id,b.id));
 return selected;
}
