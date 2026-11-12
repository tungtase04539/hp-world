// Private full-T3 reservations. Profile selection never releases planning blockers.
import {STREET_RULES, STREET_SIGN_SYSTEM} from './street_data.js';
import {CLEAR} from '../../clearance.js';
import {createCheckpoint,drain,stableSortSteps,arraySteps,mapSteps,filterSteps,freezeSteps,findSteps} from './slices.js';

const PROFILES=['T3','T2','T2M','T1','T0'];
const COLLECTIONS=['items','wires','facades','signs','bikes','bikeRows','decals','seats','groups'];
const PRIORITY={wires:0,poles:1,signs:2,awnings:3,bikes_near:4,bikes_mid:4,umbrellas:5,quan_items:6,facade_clutter:7,clutter:7,decals:8};
const PRIVATE=new WeakMap(),EPS=1e-8,GRID=8;
const compare=(a,b)=>a<b?-1:a>b?1:0;
const finiteList=x=>Array.isArray(x)&&x.every(Number.isFinite);
function clone(value){return drain(cloneSteps(value));}
function* cloneSteps(value,cp=createCheckpoint()){
 yield* cp();
 if(value===null||['string','boolean'].includes(typeof value))return value;
 if(typeof value==='number'){if(!Number.isFinite(value))throw Error('Nonfinite candidate');return Object.is(value,-0)?0:value;}
 if(Array.isArray(value)||ArrayBuffer.isView(value)){
  const out=[],method=value[Symbol.iterator],rows=typeof method!=='function'?Array.from(value):{[Symbol.iterator]:()=>method.call(value)};
  for(const v of rows)out.push(yield* cloneSteps(v,cp));return out;
 }
 if(value&&typeof value==='object'){
  const out={};for(const [k,v] of Object.entries(value)){if(v!==undefined)Object.defineProperty(out,k,{value:yield* cloneSteps(v,cp),writable:true,enumerable:true,configurable:true});yield* cp();}return out;
 }
 throw Error('Nonserializable candidate');
}
function frozen(x){if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(frozen);Object.freeze(x);}return x;}
function privateState(state){
 let p=PRIVATE.get(state);if(!p){p={proposals:new Map(),buckets:new Map(),groups:new Map(),accepted:new Set(),rejected:new Map(),invalidGroups:new Set(),prefix:new Map()};PRIVATE.set(state,p);state.privateOccupancy??=new Map();}return p;
}
// Arrays retain the public ABI. Only changed rows are spliced at a binary-searched
// position; reservations never rebuild/sort the world collections or diagnostics.
function position(rows,id,start=0,key=r=>r.id){
 let hi=rows.length;while(start<hi){const mid=(start+hi)>>>1;if(compare(key(rows[mid]),id)<0)start=mid+1;else hi=mid;}return start;
}
function rejection(state,p,id,value){
 const old=p.rejected.get(id);if(old){
  state.rejections.splice(position(state.rejections,id),1);
  if(!--state.rejectionCounts[old.reason])delete state.rejectionCounts[old.reason];
 }
 if(value){p.rejected.set(id,value);state.rejections.splice(position(state.rejections,id),0,value);state.rejectionCounts[value.reason]=(state.rejectionCounts[value.reason]||0)+1;}
 else p.rejected.delete(id);
}
function note(state,id,reason,detail=null){
 const p=privateState(state);rejection(state,p,id,{id,reason,...(detail?{detail}:{} )});return false;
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
function volume(source,pose,scale){return drain(volumeSteps(source,pose,scale));}
function* volumeSteps(source,pose,scale,cp=createCheckpoint()){
 if(!source)return null;
 const local=Array.isArray(source)?{polygon:source,space:'world',minY:pose.y,maxY:pose.y+1}:source;
 const points=local.polygon??local.points??local.footprint;
 let vertices=[];
 if(Array.isArray(local.min)&&Array.isArray(local.max)&&local.min.length===3&&local.max.length===3){
  if(!finiteList(local.min)||!finiteList(local.max)||local.min.some((v,i)=>v>local.max[i]))throw Error('Invalid bounds');
  for(const x of [local.min[0],local.max[0]])for(const y of [local.min[1],local.max[1]])for(const z of [local.min[2],local.max[2]]){vertices.push([x,y,z]);yield* cp();}
 }else if(Number.isFinite(local.x0)&&Number.isFinite(local.z0)&&Number.isFinite(local.x1)&&Number.isFinite(local.z1)){
  for(const x of [local.x0,local.x1])for(const z of [local.z0,local.z1])for(const y of [local.minY??pose.y,local.maxY??pose.y+1]){vertices.push([x,y,z]);yield* cp();}
 }else if(Array.isArray(points)&&points.length>=3){
  const lo=local.minY??0,hi=local.maxY??1;
  for(const point of points){
   yield* cp();
   if(!finiteList(point)||![2,3].includes(point.length))throw Error('Invalid footprint');
   if(point.length===3)vertices.push([...point]);else for(const y of [lo,hi])vertices.push([point[0],y,point[1]]);
  }
 }else throw Error('Missing bounds');
 for(const v of vertices){if(!finiteList(v))throw Error('Nonfinite bounds');yield* cp();}
 if(local.space!=='world')vertices=yield* mapSteps(vertices,v=>transform(v,pose,scale),cp);
 const sag=Math.max(0,local.sag??0),lean=Math.abs(local.lean??0);
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const v of vertices){for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);}yield* cp();}
 lo[1]-=sag;lo[0]-=lean;lo[2]-=lean;hi[0]+=lean;hi[2]+=lean;
 return {lo,hi,vertices,box:[lo[0],lo[2],hi[0],hi[2]]};
}
function samples(V){return drain(samplesSteps(V));}
function* samplesSteps(V,cp=createCheckpoint()){
 const [x0,z0,x1,z1]=V.box,points=[],nx=Math.ceil((x1-x0)/.2),nz=Math.ceil((z1-z0)/.2);
 if(nx>300||nz>300||(nx+1)*(nz+1)>16384)throw Error('Footprint exceeds bounded clearance grid');
 for(let i=0;i<=Math.max(1,nx);i++)for(let j=0;j<=Math.max(1,nz);j++){points.push([x0+(x1-x0)*i/Math.max(1,nx),z0+(z1-z0)*j/Math.max(1,nz)]);yield* cp();}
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
function accepted(state,p,v,on){
 const id=v.row.id;if(p.accepted.has(id)===on)return;
 const rows=state[v.target]??(state[v.target]=[]);
 if(!p.prefix.has(v.target))p.prefix.set(v.target,rows.length);
 const i=position(rows,id,p.prefix.get(v.target));
 if(on){p.accepted.add(id);rows.splice(i,0,v.row);}else{p.accepted.delete(id);rows.splice(i,1);}
 if(v.row.sign){
  const i=position(state.signs,id,0,s=>s.id); // descriptors share their placement ID
  if(on)state.signs.splice(i,0,v.row.sign);else state.signs.splice(i,1);
 }
 if(v.bucket!=='decals'){
  const i=position(state.occupancy,id);
  if(on)state.occupancy.splice(i,0,frozen({id,groupId:v.row.groupId,cell:v.row.cell,bounds:v.volumes.map(q=>[...q.lo,...q.hi])}));
  else state.occupancy.splice(i,1);
 }
}
function* publishGroupsSteps(state,p,groups,cp){
 for(const group of groups){
  const members=yield* filterSteps(p.groups.get(group),id=>p.accepted.has(id),cp);yield* stableSortSteps(members,compare,cp);
  const old=p.groupRows?.get(group);
  if(old)state.groups.splice(position(state.groups,old.members[0],0,g=>g.members[0]),1);
  p.groupRows??=new Map();p.groupRows.delete(group);
  if(members.some(id=>p.proposals.get(id).row.groupId)){
   const row={id:group,members};state.groups.splice(position(state.groups,members[0],0,g=>g.members[0]),0,row);p.groupRows.set(group,row);
  }
 }
}
// Resolve only the connected spatial component touched by a new reservation.
// The 8m cell index and group index include losing proposals, preserving order
// independence when a later higher-priority group displaces an earlier one.
function* resolveSteps(state,p,inserted,cp){
 const component=new Set(),queue=[inserted];
 while(queue.length){
  yield* cp();const v=queue.pop();if(component.has(v.row.id))continue;component.add(v.row.id);
  for(const id of p.groups.get(v.group)){if(!component.has(id))queue.push(p.proposals.get(id));yield* cp();}
  for(const key of keys(v.box))for(const id of p.buckets.get(key)||[]){const other=p.proposals.get(id);if(other&&!component.has(id)&&conflicts(v,other))queue.push(other);yield* cp();}
 }
 const groups=new Map();for(const id of component){const v=p.proposals.get(id);if(!groups.has(v.group))groups.set(v.group,[]);groups.get(v.group).push(v);rejection(state,p,id,null);yield* cp();}
 const order=yield* arraySteps(groups.entries(),cp);yield* stableSortSteps(order,([a,A],[b,B])=>Math.min(...A.map(v=>PRIORITY[v.bucket]))-Math.min(...B.map(v=>PRIORITY[v.bucket]))||Math.min(...A.map(v=>v.row.priority??0))-Math.min(...B.map(v=>v.row.priority??0))||compare(a,b),cp);
 const winners=[];
 for(const [group,rows] of order){
  let blocker=p.invalidGroups.has(group)?'atomic-group':null;
  if(!blocker)outer:for(const v of rows)for(const w of winners){const hit=conflicts(v,w);yield* cp();if(hit){blocker='private-occupancy';break outer;}}
  for(const row of rows){accepted(state,p,row,!blocker);if(blocker)rejection(state,p,row.row.id,{id:row.row.id,reason:blocker});yield* cp();}
  if(!blocker)winners.push(...rows);
 }
 yield* publishGroupsSteps(state,p,groups.keys(),cp);
}
function* geometricReasonSteps(state,row,volumes,wall,cp){
 const input=state.input,own=Number.isInteger(row.buildingIndex)?row.buildingIndex:(yield* findSteps(input.bays,B=>B.id===row.bayId,cp))?.buildingIndex;
 for(let i=0;i<volumes.length;i++){
  const V=volumes[i],canopy=i>0||row.canopy===true;
  for(const [x,z] of yield* samplesSteps(V,cp)){
   yield* cp();
   const ground=input.groundY(x,z);if(!Number.isFinite(ground))return 'nonfinite-surface';
   const body=V.hi[1]>ground+CLEAR.BODY_Y0+EPS&&V.lo[1]<ground+CLEAR.BODY_Y1-EPS;
   if(canopy&&V.lo[1]<ground+2.6-EPS)return 'canopy-low';
   if(body&&input.onCarriage(x,z))return 'carriageway';
   if(body&&input.nearPano(x,z,CLEAR.PANO_R))return 'pano';
   if(body){
    for(const door of input.nearDoors(x,z,.1))if(!door.isShop){
     yield* cp();
     const n=door.normal,dx=x-door.x,dz=z-door.z,lateral=dx*n[0]+dz*n[2],across=dx*n[2]-dz*n[0];
     if(Math.abs(across)<door.width/2-EPS&&lateral>-.3&&lateral<door.depth+EPS)return 'non-shop-door';
    }
    for(const S of input.nearSides(x,z,1)){
     yield* cp();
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

export function reservePlacement(state,candidate){return drain(reservePlacementSteps(state,candidate));}
export function* reservePlacementSteps(state,candidate,cp=createCheckpoint()){
 if(!state||!candidate||typeof candidate.id!=='string'||!candidate.id)return state?note(state,String(candidate?.id??''),'missing-id'):false;
 const p=privateState(state),id=candidate.id;
 if(p.proposals.has(id))return note(state,id,'duplicate-id');
 let row,bucket,volumes,pose;
 try{
  row=yield* cloneSteps(candidate,cp);bucket=category(row);if(!bucket)return note(state,id,'unknown-kind');
  if(!Number.isInteger(row.pass)||row.pass<1||row.pass>8)return note(state,id,'invalid-pass');
  const sourcePose=Array.isArray(row.pose)?{x:row.pose[0],y:row.pose[1],z:row.pose[2],yaw:row.pose[3]??0}:row.pose;
  if(!sourcePose||!['x','z'].every(k=>Number.isFinite(sourcePose[k])))return note(state,id,'invalid-pose');
  pose={...sourcePose,y:sourcePose.y??state.input.groundY(sourcePose.x,sourcePose.z),yaw:sourcePose.yaw??0};
  if(!Object.values(pose).every(Number.isFinite))return note(state,id,'invalid-pose');
  if(row.supportTop!==undefined){if(!Number.isFinite(row.supportTop)||!row.supportId)return note(state,id,'invalid-support');pose.y=row.supportTop;}
  row.pose=pose;row.scale=typeof row.scale==='number'?[row.scale,row.scale,row.scale]:row.scale??[1,1,1];
  if(!finiteList(row.scale)||row.scale.length!==3||row.scale.some(v=>v<=0))return note(state,id,'invalid-scale');
  const wall=row.wallAttachment===true||row.attachment==='wall';
  const body=yield* volumeSteps(row.body??row.bodyFootprint??row.footprint,pose,row.scale,cp);
  const canopy=yield* volumeSteps(row.canopyBounds,pose,row.scale,cp);
  volumes=[body,canopy].filter(Boolean);if(!volumes.length)return note(state,id,'missing-footprint');
  const reason=yield* geometricReasonSteps(state,row,volumes,wall,cp);if(reason){
   if(row.groupId){p.invalidGroups.add(row.groupId);for(const id of p.groups.get(row.groupId)||[]){accepted(state,p,p.proposals.get(id),false);rejection(state,p,id,{id,reason:'atomic-group'});}if(p.groups.has(row.groupId))yield* publishGroupsSteps(state,p,[row.groupId],cp);}
   return note(state,id,reason);
  }
  if(row.sign){
   if(p.descriptors!==state.signDescriptors){const signById=new Map();for(const s of state.signDescriptors){signById.set(s.id,s);yield* cp();}p.descriptors=state.signDescriptors;p.signById=signById;}
   const canonical=p.signById.get(row.sign.id);
   if(!canonical||JSON.stringify(canonical)!==JSON.stringify(row.sign))return note(state,id,'incompatible-sign');
   row.sign=canonical;
  }
  const cell=Math.floor(pose.x/300)+':'+Math.floor(pose.z/300);
  if(row.cell!==undefined&&row.cell!==cell)return note(state,id,'cell-mismatch');row.cell=cell;
  if(row.side&&!state.input.sides.some(S=>S.id===row.side))return note(state,id,'unknown-side');
  delete row.seq;row.bucket=bucket;row.count=row.count??1;
  if(!Number.isInteger(row.count)||row.count<1)return note(state,id,'invalid-count');
  const box=[Math.min(...volumes.map(V=>V.box[0])),Math.min(...volumes.map(V=>V.box[1])),Math.max(...volumes.map(V=>V.box[2])),Math.max(...volumes.map(V=>V.box[3]))];
  const item={row:yield* freezeSteps(row,cp),bucket,target:target(row,bucket),group:row.groupId??id,volumes,box};
  p.proposals.set(id,item);if(!p.groups.has(item.group))p.groups.set(item.group,new Set());p.groups.get(item.group).add(id);for(const k of keys(box)){if(!p.buckets.has(k))p.buckets.set(k,new Set());p.buckets.get(k).add(id);}
  state.privateOccupancy.set(id,frozen({id,groupId:item.group,cell:row.cell,bounds:volumes.map(V=>[...V.lo,...V.hi]),fullT3:true}));
  yield* resolveSteps(state,p,item,cp);return p.accepted.has(id);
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
export function trimDressing(state,profile='T3'){return drain(trimDressingSteps(state,profile));}
export function* trimDressingSteps(state,profile='T3',cp=createCheckpoint()){
 const stop=PROFILES.indexOf(profile);if(stop<0)throw Error('Unknown profile '+profile);
 const p=privateState(state),groups=new Map(),rejections=yield* arraySteps(state.rejections,cp),rejectionCounts={...state.rejectionCounts},capReasons=[];
 for(const key of COLLECTIONS)if(key!=='groups'&&key!=='signs')for(const row of state[key]||[]){
  const group=row.groupId??row.id;if(!groups.has(group))groups.set(group,[]);groups.get(group).push({key,row,bucket:bucketFor(row,key)});yield* cp();
 }
 let survivors=yield* arraySteps(groups.entries(),cp);yield* stableSortSteps(survivors,([a,A],[b,B])=>Math.min(...A.map(v=>PRIORITY[v.bucket]))-Math.min(...B.map(v=>PRIORITY[v.bucket]))||Math.min(...A.map(v=>v.row.priority??0))-Math.min(...B.map(v=>v.row.priority??0))||compare(a,b),cp);
 // Prefix selection avoids atomic bin packing reintroducing a smaller low-tier group.
 for(let tier=0;tier<=stop;tier++){
  const name=PROFILES[tier],used=new Map(),blocked=new Set(),kept=[];
  for(const [id,rows] of survivors){
   yield* cp();const costs=new Map();for(const {row,bucket} of rows){
    const cell=row.cell??Math.floor((row.pose?.x??row.x??0)/300)+':'+Math.floor((row.pose?.z??row.z??0)/300),key=cell+'|'+bucket;
    costs.set(key,(costs.get(key)||0)+(row.count??1));yield* cp();
   }
   const failures=[];
   for(const [key,n] of costs){const [cell,bucket]=key.split('|'),cap=capValue(name,bucket);if(blocked.has(key)||(cap!==null&&(used.get(key)||0)+n>cap))failures.push({cell,bucket,cap,count:n});yield* cp();}
   if(failures.length){for(const [key] of costs)blocked.add(key);capReasons.push({id,profile:name,reason:'cell-cap',failures});continue;}
   kept.push([id,rows]);for(const [key,n] of costs)used.set(key,(used.get(key)||0)+n);
  }
  survivors=kept;
 }
 const selected=Object.fromEntries(COLLECTIONS.map(k=>[k,[]]));
 for(const [id,rows] of survivors){
  const members=[];let grouped=false;
  for(const {key,row} of rows){selected[key].push(row);members.push(row.id);grouped||=!!row.groupId;yield* cp();}
  if(grouped){yield* stableSortSteps(members,compare,cp);selected.groups.push({id,members});}
 }
 selected.signs=yield* arraySteps(state.signs||[],cp);
 // Keep descriptor insertion order, including the first descriptor for an ID.
 const signIds=new Set();for(const s of selected.signs){signIds.add(s.id);yield* cp();}
 const bikes=[];
 for(const [,rows] of survivors)for(const v of rows){
  if(v.row.sign&&!signIds.has(v.row.sign.id)){selected.signs.push(v.row.sign);signIds.add(v.row.sign.id);}
  if(v.bucket==='bikes_mid'||v.bucket==='bikes_near')bikes.push(v.row);yield* cp();
 }
 let nearSurvivors=bikes;
 for(let i=0;i<=stop;i++){
  const used=new Map(),cap=STREET_RULES.caps.instances[PROFILES[i]].bikes_near,kept=[];
  for(const row of nearSurvivors){const n=(used.get(row.cell)||0)+(row.count??1);used.set(row.cell,n);if(n<=cap)kept.push(row);yield* cp();}nearSurvivors=kept;
 }
 const near=yield* mapSteps(nearSurvivors,row=>row.id,cp),mid=yield* mapSteps(bikes,row=>row.id,cp);
 selected.bikeLods={near:yield* stableSortSteps(near,compare,cp),mid:yield* stableSortSteps(mid,compare,cp)};
 selected.rejections=rejections;selected.rejectionCounts=rejectionCounts;selected.capReasons=capReasons;
 for(const key of COLLECTIONS)yield* stableSortSteps(selected[key],(a,b)=>compare(a.id,b.id),cp);
 return selected;
}
