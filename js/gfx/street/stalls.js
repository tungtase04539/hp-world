// Private expansion shared by passes 4/5. All dimensions and parts come from XD3.
import {STREET_KIT, STREET_RULES, STREET_SIGN_SYSTEM} from './street_data.js';
import {reservePlacementSteps} from './layout.js';
import {createCheckpoint,drain,stableSortSteps,arraySteps,filterSteps,mapSteps,findSteps,someSteps} from './slices.js';
import {rng} from './seed.js';

const KIT=new Map(STREET_KIT.items.map(i=>[i.id,i])),RAD=Math.PI/180,EPS=1e-7;
const CACHE=new WeakMap(),LEDGER=new WeakMap(),SIDE_BAYS=new WeakMap(),OWNED_BAYS=new WeakMap();
export const compare=(a,b)=>a<b?-1:a>b?1:0;
export const at=(S,t,l)=>({x:S.ax+S.ux*t+S.nx*l,z:S.az+S.uz*t+S.nz*l});
export const yawOf=S=>Math.atan2(-S.nx,-S.nz);
export const pick=(r,values)=>values[Math.floor(r()*values.length)];
export const classOf=S=>STREET_RULES.classes[S.c.toUpperCase()];
export function nearestBay(state,S,along){return drain(nearestBaySteps(state,S,along));}
export function* sideBaysSteps(state,S,cp=createCheckpoint()){
 const rows=state.input.bays;
 if(!Object.isFrozen(rows))return yield* filterSteps(rows,B=>B.side===S.id,cp);
 let index=SIDE_BAYS.get(rows);
 if(!index){
  index=new Map();let immutable=true;for(const B of rows){if(!index.has(B.side))index.set(B.side,[]);index.get(B.side).push(B);immutable&&=Object.isFrozen(B)&&Object.hasOwn(B,'side')&&!Object.getOwnPropertyDescriptor(B,'side').get;yield* cp();}
  if(immutable){for(const bays of index.values()){Object.freeze(bays);yield* cp();}SIDE_BAYS.set(rows,index);}
 }
 return index.get(S.id)??[];
}
export function* nearestBaySteps(state,S,along,cp=createCheckpoint()){
 const bays=yield* arraySteps(yield* sideBaysSteps(state,S,cp),cp);
 yield* stableSortSteps(bays,(a,b)=>Math.abs(a.along-along)-Math.abs(b.along-along)||compare(a.id,b.id),cp);return bays[0]??null;
}
export function owns(state,B){return drain(ownsSteps(state,B));}
export function* ownsSteps(state,B,cp=createCheckpoint()){
 if(!B)return true;const rows=state.bays;
 if(!Object.isFrozen(rows))return yield* someSteps(rows,b=>b.id===B.id,cp);
 let ids=OWNED_BAYS.get(rows);
 if(!ids){ids=new Set();let immutable=true;for(const b of rows){ids.add(b.id);immutable&&=Object.isFrozen(b)&&Object.hasOwn(b,'id')&&!Object.getOwnPropertyDescriptor(b,'id').get;yield* cp();}if(immutable)OWNED_BAYS.set(rows,ids);}
 return ids.has(B.id);
}
export function choiceOf(state,B){return B?state.choices[B.id]:null;}
export function permitted(B,C,hour){
 if(!B?.eligible||!C||C.groundUse==='vacant'||C.groundUse==='gated')return false;
 if(B.family==='french_villa'||B.family==='pagoda')return false;
 if(B.family==='civic')return C.gate&&hour!==null&&((hour>=7&&hour<8)||(hour>=11&&hour<12));
 return true;
}
function rotate([x,y,z],pitch=0,yaw=0,roll=0){
 // THREE's source Euler XYZ: apply Z, then Y, then X. Source angles convert once.
 [x,y]=[x*Math.cos(roll)-y*Math.sin(roll),x*Math.sin(roll)+y*Math.cos(roll)];
 [x,z]=[x*Math.cos(yaw)+z*Math.sin(yaw),-x*Math.sin(yaw)+z*Math.cos(yaw)];
 return [x,y*Math.cos(pitch)-z*Math.sin(pitch),y*Math.sin(pitch)+z*Math.cos(pitch)];
}
function localVertices(p){
 const s=p.s;
 if(p.t==='cone'){const points=[[0,s[1],0]];for(let j=0;j<(p.seg||16);j++){const a=j*2*Math.PI/(p.seg||16);points.push([s[0]*Math.cos(a),0,s[0]*Math.sin(a)]);}return points;}
 if(p.t==='pyr')return [[0,s[1],0],...[-1,1].flatMap(x=>[-1,1].map(z=>[x*s[0]/2,0,z*s[0]/2]))];
 let half;
 if(p.t==='c'){const r=Math.max(s[0],s[1]);half=[r,s[2]/2,r];}
 else if(p.t==='p')half=[s[0]/2,s[1]/2,p.billboard?s[0]/2:.005];
 else if(p.t==='b')half=s.map(x=>x/2);
 else throw Error('Unsupported floor primitive '+p.t);
 return [-1,1].flatMap(x=>[-1,1].flatMap(y=>[-1,1].map(z=>[x*half[0],y*half[1],z*half[2]])));
}
function bounds(points){return {min:[0,1,2].map(i=>Math.min(...points.map(p=>p[i]))),max:[0,1,2].map(i=>Math.max(...points.map(p=>p[i])))};}
function corners(b){return [b.min[0],b.max[0]].flatMap(x=>[b.min[1],b.max[1]].flatMap(y=>[b.min[2],b.max[2]].map(z=>[x,y,z])));}
function partPoints(p,t){return localVertices(p).map(v=>rotate(v.map((n,i)=>n*t.scale[i]),t.pitch,t.yaw,t.roll).map((n,i)=>n+t.position[i]));}
function geometry(item,indices){
 const source=KIT.get(item);if(!source)throw Error('Unknown street item '+item);
 const parts=source.parts.map((p,index)=>({p,index,transform:{index,position:[...p.p],scale:[1,1,1],pitch:(p.rx||0)*RAD,yaw:(p.ry||0)*RAD,roll:(p.rz||0)*RAD}})).filter(p=>!indices||indices.includes(p.index));
 const upper=parts.filter(({p})=>p.t==='cone'||p.t==='pyr');
 // The authored silhouettes predate the 2.6m clearance rule. Raise only their
 // upper assembly; extend the shaft from its grounded foot, never lift the base.
 if(upper.length){
  const low=Math.min(...upper.flatMap(({p,transform:t})=>partPoints(p,t).map(v=>v[1]))),lift=Math.max(0,2.6-low);
  for(const {transform:t} of upper)t.position[1]+=lift;
  for(const {p,transform:t} of parts)if(p.t==='c'&&p.s[2]>1){
   const oldMin=Math.min(...partPoints(p,t).map(v=>v[1]));
   const oldSpan=Math.max(...partPoints(p,t).map(v=>v[1]))-oldMin;
   t.scale[1]=1+lift/Math.max(.1,oldSpan);t.position[1]+=lift/2-oldMin;
  }
 }
 const body=parts.filter(({p})=>p.t!=='cone'&&p.t!=='pyr').flatMap(({p,transform:t})=>partPoints(p,t));
 const canopy=upper.flatMap(({p,transform:t})=>partPoints(p,t));
 return {body:body.length?bounds(body):null,canopy:canopy.length?bounds(canopy):null,partTransforms:parts.map(v=>v.transform)};
}
const GEOMETRY=new Map();
export function shape(item,indices){const key=item+':'+(indices?.join(',')??'all');if(!GEOMETRY.has(key))GEOMETRY.set(key,geometry(item,indices));return GEOMETRY.get(key);}
export function piece(state,{id,item,groupId,pass=4,kind='clutter',S,B,pose,indices,...meta}){
 const G=shape(item,indices),P={...pose,y:pose.y??state.input.groundY(pose.x,pose.z),yaw:pose.yaw??yawOf(S)};
 return {id,item,groupId,parentGroupId:groupId,pass,kind,side:S.id,...(B?{bayId:B.id}:{}),pose:P,scale:[1,1,1],count:1,
  groundUse:B?state.choices[B.id].groundUse:null,shopType:B?state.choices[B.id].shopType:null,hourCurve:B?state.choices[B.id].hourCurve:null,
  body:G.body,geometryBody:G.body,...(G.canopy?{canopyBounds:G.canopy}:{}),partTransforms:G.partTransforms,...(indices?{partIndices:indices}:{}),...meta};
}
function worldPoints(row,b){return corners(b).map(([x,y,z])=>[row.pose.x+x*Math.cos(row.pose.yaw)+z*Math.sin(row.pose.yaw),row.pose.y+y,row.pose.z-x*Math.sin(row.pose.yaw)+z*Math.cos(row.pose.yaw)]);}
function worldBounds(row,b){return bounds(worldPoints(row,b));}
function ledger(state){let d=LEDGER.get(state);if(!d){d={groups:new Map(),proposals:new Map(),market:new Map(),missingParkGates:new Set()};LEDGER.set(state,d);}return d;}
function samples(b){return drain(sampleSteps(b));}
function* sampleSteps(b,cp=createCheckpoint()){const out=[],nx=Math.max(1,Math.ceil((b.max[0]-b.min[0])/.2)),nz=Math.max(1,Math.ceil((b.max[2]-b.min[2])/.2));if((nx+1)*(nz+1)>16384)return null;for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){out.push([b.min[0]+(b.max[0]-b.min[0])*i/nx,b.min[2]+(b.max[2]-b.min[2])*j/nz]);yield* cp();}return out;}
function extentReason(state,group,body,canopy){return drain(extentReasonSteps(state,group,body,canopy));}
function* extentReasonSteps(state,group,body,canopy,cp=createCheckpoint()){
 const S=group.S,I=state.input;
 for(const [b,isCanopy] of [[body,false],[canopy,true]])if(b){
  // Sample the complete envelope in the street frame. A world AABB's empty
  // corners must not invent pavement intrusions on a rotated street.
  const vertices=group.rows.flatMap(row=>{const v=isCanopy?row.canopyBounds:row.body;return v?worldPoints(row,v):[];});
  if(!isCanopy&&group.floorPoints)vertices.push(...group.floorPoints);
  const aligned=bounds(vertices.map(([x,y,z])=>[(x-S.ax)*S.ux+(z-S.az)*S.uz,y,(x-S.ax)*S.nx+(z-S.az)*S.nz]));
  const local=yield* sampleSteps(aligned,cp);if(!local)return 'footprint-too-large';
  const points=yield* mapSteps(local,([t,l])=>{const p=at(S,t,l);return [p.x,p.z];},cp);
  // Conservative broad phase in the sampled world envelope. Keep the original
  // subtraction order (including pole offsets) and the exact distance test.
  const area=bounds(points.map(([x,z])=>[x,0,z]));
  const poles=[];
  for(const rows of [I.poleI,I.poleLampI,I.trafoI])for(const P of rows){
   const T=P.S||S;let hit=false;
   for(const d of P.kind===2?[-1.1,0,1.1]:[0]){
    hit=area.min[0]-P.x-d*T.ux<=.22+EPS&&area.max[0]-P.x-d*T.ux>=-.22-EPS&&
     area.min[2]-P.z-d*T.uz<=.22+EPS&&area.max[2]-P.z-d*T.uz>=-.22-EPS;
    yield* cp();if(hit)break;
   }
   if(hit)poles.push(P);
  }
  for(const [x,z] of points){
   yield* cp();
   const along=(x-S.ax)*S.ux+(z-S.az)*S.uz,lat=(x-S.ax)*S.nx+(z-S.az)*S.nz;
   if(along<0||along>S.L||lat>S.xs.fac+EPS||lat<S.xs.curb-(isCanopy?.3:0)-EPS)return 'pavement-edge';
   const slot=Math.max(0,Math.min(S.n-1,Math.floor((along-S.off)/I.CELL)));
   if(!S.ok[slot])return 'ineligible-bay';
   if(!isCanopy&&S.occ[slot])return 'canonical-occupancy';
   if(!isCanopy){
    if(['p','s','t'].includes(S.c)&&lat>S.xs.curb+.7-EPS&&lat<S.xs.curb+.7+S.walkWidth+EPS)return 'walk-lane';
    if(['h','w'].includes(S.c)&&lat>S.xs.fac-S.walkWidth-EPS)return 'alley-walk-lane';
    if(S.c==='r'&&((along%10)+10)%10<.8-EPS)return 'residential-gap';
    if(S.c==='t'&&state.hour>=18&&group.rows.some(r=>r.layout==='nhau')&&((along%10)+10)%10<.8-EPS)return 'evening-gap';
    if(I.onCarriage(x,z))return 'carriageway';
   }
   // Tall trunks/poles can also pierce a canopy; ABI body tests alone miss that.
   if(I.obstHit(x,z,.1,group.rows[0]))return isCanopy?'canopy-obstacle':'ground-obstacle';
   for(const P of poles){
    const offsets=P.kind===2?[-1.1,0,1.1]:[0],T=P.S||S;
    for(const d of offsets){const hit=Math.hypot(x-P.x-d*T.ux,z-P.z-d*T.uz)<.22+EPS;yield* cp();if(hit)return isCanopy?'canopy-pole':'pole';}
   }
   // world.streetTree reserves a 0.55m trunk; include the 0.1m sampling margin.
   for(const T of I.treeAnchors||[]){const hit=Math.hypot(x-T.x,z-T.z)<.55+.1+EPS;yield* cp();if(hit)return isCanopy?'canopy-tree':'tree';}
  }
 }
 return null;
}
export function reserveGroup(state,group,pass){return drain(reserveGroupSteps(state,group,pass));}
export function* reserveGroupSteps(state,group,pass,cp=createCheckpoint()){
 const emitted=group.rows.filter(r=>r.pass===pass);if(!emitted.length)return false;
 const bodies=group.rows.filter(r=>r.body).flatMap(r=>corners(worldBounds(r,r.body)));
 if(group.floor)bodies.push(...corners(group.floor));
 const body=bounds(bodies);body.max[1]=Math.max(body.max[1],body.min[1]+.31);
 const tops=group.rows.filter(r=>r.canopyBounds).flatMap(r=>corners(worldBounds(r,r.canopyBounds))),canopy=tops.length?bounds(tops):null;
 const reason=yield* extentReasonSteps(state,group,body,canopy,cp),d=ledger(state);
 const record=d.groups.get(group.id)??{id:group.id,side:group.S.id,admissible:true,reason:null};d.groups.set(group.id,record);
 if(reason){record.admissible=false;record.reason=reason;return false;}
 // One complete envelope per emitted phase. Every member shares its atomic ID;
 // a later failed ABI geometry check invalidates the earlier umbrella as well.
 for(let i=0;i<emitted.length;i++){
  const row={...emitted[i]};if(i===0){row.body={...body,space:'world'};if(canopy)row.canopyBounds={...canopy,space:'world'};}
  d.proposals.set(row.id,row);yield* reservePlacementSteps(state,row,cp);
 }
 const ids=new Set(emitted.map(r=>r.id));
 const geometryFailure=yield* findSteps(state.rejections,r=>ids.has(r.id)&&!['private-occupancy','atomic-group'].includes(r.reason),cp);
 if(geometryFailure){record.admissible=false;record.reason=geometryFailure.reason;}
 return (yield* someSteps(state.items,r=>r.groupId===group.id,cp))||(yield* someSteps(state.seats,r=>r.groupId===group.id,cp));
}
// Worker handoff retains losing full-T3 proposals too: a canonical merge may
// displace their blocker. Returning only worker winners loses that information.
export function collectProposals(state){return drain(collectProposalSteps(state));}
function* collectProposalSteps(state,cp=createCheckpoint()){return yield* stableSortSteps(yield* arraySteps(ledger(state).proposals.values(),cp),(a,b)=>compare(a.id,b.id),cp);}
// Serializable diagnostics accompany worker proposals; membership/occupancy is
// resolved again centrally, while geometry and source facts remain canonical.
export function collectDiagnostics(state){
 const d=ledger(state);
 return {groups:[...d.groups.values()].map(r=>({...r})),market:[...d.market.values()].map(m=>({...m,attempts:m.attempts.map(a=>({...a,intervals:a.intervals.map(p=>[...p])}))})),missingParkGates:[...d.missingParkGates]};
}
export function mergeDiagnostics(state,shards){
 const d=ledger(state);
 for(const shard of shards){
  for(const row of shard.groups)d.groups.set(row.id,{...row});
  for(const side of shard.missingParkGates)d.missingParkGates.add(side);
  for(const m of shard.market){
   if(!d.market.has(m.side))d.market.set(m.side,{...m,attempts:[]});
   const target=d.market.get(m.side),attempts=new Map([...target.attempts,...m.attempts].map(a=>[a.id,a]));target.attempts=[...attempts.values()];
  }
 }
 refreshAccounting(state);
}
function localPose(state,base,offset,yaw=0){const [x,y,z]=offset,px=base.x+x*Math.cos(base.yaw)+z*Math.sin(base.yaw),pz=base.z-x*Math.sin(base.yaw)+z*Math.cos(base.yaw);return {x:px,y:state.input.groundY(px,pz)+y,z:pz,yaw:base.yaw+yaw};}
function topOf(item){return shape(item).body.max[1];}
function expandQuan(state,S,B,C,layout,base,id,anchorKind='facade'){return drain(expandQuanSteps(state,S,B,C,layout,base,id,anchorKind));}
function* expandQuanSteps(state,S,B,C,layout,base,id,anchorKind='facade',cp=createCheckpoint()){
 const Q=STREET_RULES.quan_sets[layout],r=rng(S.id,id+':layout',5),available=Math.max(0,S.xs.sw-.7-S.walkWidth),evening=layout==='nhau'&&state.hour>=18&&['r','t'].includes(S.c);
 const maximum=Q.repeat?Math.max(0,Math.min(Q.repeat[1],1+Math.floor(((evening?available:(B?.width??Q.footprint_m[0]))-Q.footprint_m[evening?1:0])/Q.repeat_pitch_m))):1;
 if(!maximum)return null;
 const repeats=Q.repeat?Math.min(maximum,Q.repeat[0]+Math.floor(r()*(Q.repeat[1]-Q.repeat[0]+1))):1;
 const rowCount=layout==='cafe_lowback'&&S.xs.sw>=3.5?2:1,rows=[];
 for(let rowIndex=0;rowIndex<rowCount;rowIndex++)for(let repeatIndex=0;repeatIndex<repeats;repeatIndex++){
  const dx=evening?0:(repeatIndex-(repeats-1)/2)*(Q.repeat_pitch_m||0),dz=(evening?repeatIndex*(Q.repeat_pitch_m||0):0)+rowIndex*Q.footprint_m[1];
  for(let partIndex=0;partIndex<Q.items.length;partIndex++){
   const [item,offset,angle]=Q.items[partIndex],sourceYaw=angle*RAD,partId=`${id}/r${rowIndex}/n${repeatIndex}/p${partIndex}`;
   const support=typeof offset==='string'?rows.findLast(row=>row.item===offset.slice(3)&&row.rowIndex===rowIndex&&row.repeatIndex===repeatIndex):null;
   const pose=support?{...support.pose,y:support.pose.y+topOf(support.item)}:localPose(state,base,[offset[0]+dx,offset[1],offset[2]+dz],sourceYaw);
   const isSeat=/^(stool_|chair_|bench_)/.test(item);
   if(item.startsWith('chair_')||(isSeat&&C.overlays.includes('WATERFRONT')))pose.yaw=C.overlays.includes('WATERFRONT')?Math.atan2(S.nx,S.nz):base.yaw;
   const candidate=piece(state,{id:partId,item,groupId:id,pass:5,kind:'quan',collection:'seats',bucket:'quan_items',S,B,pose,layout,sourceYaw,partIndex,repeatIndex,rowIndex,anchorKind,hourCurve:anchorKind==='facade'?C.hourCurve:'tea',
    ...(support?{supportId:support.id,supportTop:pose.y}:{}),
   });
   if(isSeat)candidate.seatSlots=[{id:partId+'/seat',parentId:partId,groupId:id,pose:{...pose,y:pose.y+(item.startsWith('chair_')?.35:topOf(item))}}];
   rows.push(candidate);yield* cp();
  }
 }
 let extraIndex=0;
 for(const [item,probability] of Object.entries(Q.extra||{})){
  yield* cp();
  if(rng(S.id,id+':extra:'+item,item.startsWith('umb_')?4:5)()>=probability)continue;
  if(item.startsWith('umb_')&&!C.allowUmbrellas)continue;
  const width=Q.footprint_m[0]+(evening?0:(repeats-1)*(Q.repeat_pitch_m||0));
  const pose=localPose(state,base,[-width/2-.35-extraIndex*.7,0,item.startsWith('umb_')?1.1:.7]);
  // Leave the entire canopy in front of the wall, preserving the set's offsets.
  if(item.startsWith('umb_')){const g=shape(item);const depth=Math.max(1.1,-g.canopy.min[2]+.02);Object.assign(pose,localPose(state,base,[width/2+.35,0,depth]));}
  rows.push(piece(state,{id:id+'/extra/'+item,item,groupId:id,pass:item.startsWith('umb_')?4:5,kind:item.startsWith('umb_')?'umbrella':'quan',collection:item.startsWith('umb_')?'items':'seats',bucket:item.startsWith('umb_')?'umbrellas':'quan_items',S,B,pose,layout,extra:true,anchorKind}));
  if(!item.startsWith('umb_'))extraIndex++;
 }
 const w=Q.footprint_m[0]+(evening?0:(repeats-1)*(Q.repeat_pitch_m||0)),depth=Q.footprint_m[1]*rowCount+(evening?(repeats-1)*Q.repeat_pitch_m:0);
 const floorPoints=worldPoints({pose:base},{min:[-w/2,0,0],max:[w/2,.31,depth]}),floor=bounds(floorPoints);
 return {id,S,B,rows,floor,floorPoints};
}
export function cornerFacts(input,S){return drain(cornerFactsSteps(input,S));}
export function* cornerFactsSteps(input,S,cp=createCheckpoint()){
 const out=[];
 for(const [end,t] of [['start',0],['end',S.L]]){
  const p=at(S,t,0);
  let cross=false;for(let i=0;i<input.sides.length;i++){const O=input.sides[i];const hit=O.ri!==S.ri&&Math.abs(S.ux*O.uz-S.uz*O.ux)>.2&&[at(O,0,0),at(O,O.L,0)].some(q=>Math.hypot(p.x-q.x,p.z-q.z)<.25);yield* cp();if(hit){cross=true;break;}}
  if(cross)out.push({id:S.id+'/corner/'+end,along:t===0?4:S.L-4,kind:'corner'});
 }
 return out;
}
export function gateFacts(S){
 const rows=Array.isArray(S.parkGate)?S.parkGate:S.parkGate?[S.parkGate]:[];
 return rows.filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)).map(p=>({id:typeof p.id==='string'?p.id:S.id+'/gate/'+p.x+':'+p.z,along:(p.x-S.ax)*S.ux+(p.z-S.az)*S.uz,kind:'park-gate'})).filter(p=>p.along>=0&&p.along<=S.L);
}
function treeFacts(input,S){return drain(treeFactsSteps(input,S));}
function* treeFactsSteps(input,S,cp=createCheckpoint()){
 const out=[];
 for(const T of input.treeAnchors||[]){
  yield* cp();const along=(T.x-S.ax)*S.ux+(T.z-S.az)*S.uz,lateral=(T.x-S.ax)*S.nx+(T.z-S.az)*S.nz;
  if(along<0||along>S.L||lateral<S.xs.curb||lateral>S.xs.fac||input.inBuilding(T.x,T.z)||input.onCarriage(T.x,T.z)||input.nearPano(T.x,T.z))continue;
  out.push({id:S.id+'/tree/'+T.id,sourceId:T.id,along,lateral,kind:'tree'});
 }return out;
}
export function quanGroups(state){return drain(quanGroupsSteps(state));}
export function* quanGroupsSteps(state,cp=createCheckpoint()){
 if(CACHE.has(state))return CACHE.get(state);
 const groups=[],sides=new Map(state.input.sides.map(S=>[S.id,S]));
 for(const B of yield* stableSortSteps(yield* arraySteps(state.bays,cp),(a,b)=>compare(a.id,b.id),cp)){
  yield* cp();
  const C=state.choices[B.id],S=sides.get(B.side),shop=STREET_SIGN_SYSTEM.shop_types[C.shopType],layout=shop?.quan;
  if(!layout||!permitted(B,C,state.hour)||!C.seatingAllowed||state.hour===null)continue;
  const id=B.id+'/quan',base={...B.pose,yaw:yawOf(S)};
  if(C.hourFactor===0){
   if(rng(B.side,B.id+':closed',5)()<.5){const pose=localPose(state,base,[0,0,.25]);groups.push({id,S,B,rows:[piece(state,{id:id+'/closed',item:'stools_stack',groupId:id,pass:5,kind:'quan',collection:'seats',bucket:'quan_items',S,B,pose,layout,closed:true})]});}
   continue;
  }
  const probability=STREET_RULES.ground_uses[C.groundUse].seating*classOf(S).quan*(C.multipliers.quan??1)*C.hourFactor;
  if(rng(B.side,B.id+':open',5)()>=probability)continue;
  const g=yield* expandQuanSteps(state,S,B,C,layout,base,id,'facade',cp);if(g)groups.push(g);
 }
 // Enumerate source coordinates only; collision callbacks can reject facts,
 // never create them. Ownership still uses the nearest canonical bay.
 for(const S of state.input.sides){
  yield* cp();const corners=yield* cornerFactsSteps(state.input,S,cp),poles=yield* filterSteps(state.input.poleI,p=>p.S?.id===S.id,cp);
  const poleFacts=yield* mapSteps(poles,p=>({id:S.id+'/pole/'+p.x+':'+p.z,along:(p.x-S.ax)*S.ux+(p.z-S.az)*S.uz,lateral:(p.x-S.ax)*S.nx+(p.z-S.az)*S.nz,kind:'pole'}),cp),trees=yield* treeFactsSteps(state.input,S,cp);
  const facts=[...corners,...poleFacts,...trees];
  for(const fact of facts){
   const B=yield* nearestBaySteps(state,S,fact.along,cp),C=choiceOf(state,B)??{overlays:S.overlays||[],allowUmbrellas:true,hourCurve:'tea'};
   if(!(yield* ownsSteps(state,B,cp))||(B&&!permitted(B,C,state.hour))||state.hour===null||C.overlays.includes('PARK_EDGE'))continue;
   if(rng(S.id,fact.id+':tea',5)()>=classOf(S).quan*.15)continue;
   const factor=STREET_RULES.hours.tea[Math.floor(state.hour)];if(rng(S.id,fact.id+':hour',5)()>=factor)continue;
   const nearTrunk=fact.kind==='pole'||fact.kind==='tree';
   // A tree's trunk is wider than a pole. Leave another source footprint depth
   // behind it; the unchanged full-envelope checks still decide admissibility.
   const lateralGap=1.4+(fact.kind==='tree'?STREET_RULES.quan_sets.tra_da.footprint_m[1]:0);
   const P=at(S,fact.along+(nearTrunk?1.5:0),nearTrunk?fact.lateral+lateralGap:S.xs.fac),base={...P,y:state.input.groundY(P.x,P.z),yaw:yawOf(S)},id=fact.id+'/quan';
   const g=yield* expandQuanSteps(state,S,B,C,'tra_da',base,id,fact.kind,cp);if(g){for(const row of g.rows){row.groundUse='tea';row.shopType='tra';row.hourCurve='tea';if(fact.kind==='tree')row.anchorId=fact.sourceId;}groups.push(g);}
  }
 }
 yield* stableSortSteps(groups,(a,b)=>compare(a.id,b.id),cp);CACHE.set(state,groups);return groups;
}
export function markMissingGate(state,S){ledger(state).missingParkGates.add(S.id);}
export function marketRecord(state,S,freeMetres){const d=ledger(state);if(!d.market.has(S.id))d.market.set(S.id,{side:S.id,freeMetres,targetMetres:freeMetres*.5,attempts:[]});return d.market.get(S.id);}
function* unionSteps(intervals,cp){let length=0,end=-Infinity;yield* stableSortSteps(intervals,(x,y)=>x[0]-y[0],cp);for(const [a,b] of intervals){length+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b);yield* cp();}return length;}
export function refreshAccounting(state){return drain(refreshAccountingSteps(state));}
export function* refreshAccountingSteps(state,cp=createCheckpoint()){
 const d=ledger(state),accepted=new Set();for(const rows of [state.items,state.seats])for(const r of rows){accepted.add(r.groupId);yield* cp();}
 const market=[];
 for(const m of yield* stableSortSteps(yield* arraySteps(d.market.values(),cp),(a,b)=>compare(a.side,b.side),cp)){
  const attempted=[],admissible=[],kept=[];
  for(const a of m.attempts){for(const interval of a.intervals){attempted.push(interval);if(d.groups.get(a.id)?.admissible)admissible.push(interval);if(accepted.has(a.id))kept.push(interval);yield* cp();}}
  const attemptedMetres=yield* unionSteps(attempted,cp),admissibleMetres=yield* unionSteps(admissible,cp),acceptedMetres=yield* unionSteps(kept,cp);
  market.push({side:m.side,freeMetres:m.freeMetres,targetMetres:m.targetMetres,attemptedMetres,admissibleMetres,acceptedMetres,rejectedMetres:attemptedMetres-acceptedMetres,shortfallMetres:Math.max(0,m.targetMetres-acceptedMetres)});
 }
 state.stats.kerb={planningProfile:'T3',missingParkGates:d.missingParkGates.size,market};
 const groups=new Set();let seatSlots=0;for(const r of state.seats){groups.add(r.groupId);seatSlots+=r.seatSlots?.length||0;yield* cp();}
 state.stats.seating={...(!Array.isArray(state.input.treeAnchors)?{treeAnchorsUnavailable:true}:{}),groups:groups.size,seatSlots};
 const rejections=[];for(const g of d.groups.values()){if(!g.admissible){const {id,reason}=g;rejections.push({id,reason});}yield* cp();}
 state.stats.dressingRejections=yield* stableSortSteps(rejections,(a,b)=>compare(a.id,b.id),cp);
}

export function singleGroup(state,S,B,id,item,along,lateral,meta={}){
 const p=at(S,along,lateral),{rotation=0,...details}=meta,rows=[piece(state,{id:id+'/body',item,groupId:id,S,B,pose:{...p,yaw:yawOf(S)+rotation},along,...details})];return {id,S,B,rows};
}
export function cartGroup(state,S,B,id,item,along,umbrella=null){
 const p=at(S,along,S.xs.fac-1.55),pose={...p,yaw:yawOf(S)},rows=[];
 if(item==='stall_table_umb'){
  rows.push(piece(state,{id:id+'/body',item,groupId:id,S,B,pose,indices:[0,1,2,3,4,5,6],kind:'stall',bucket:'clutter',along,groundUse:'market',shopType:'sap_cho',hourCurve:'morning_market'}));
  rows.push(piece(state,{id:id+'/umbrella',item,groupId:id,S,B,pose,indices:[7,8],kind:'umbrella',bucket:'umbrellas',along}));
 }else{
  rows.push(piece(state,{id:id+'/body',item,groupId:id,S,B,pose,kind:'stall',bucket:'clutter',along,groundUse:'market',shopType:'sap_cho',hourCurve:'morning_market'}));
  if(umbrella)rows.push(piece(state,{id:id+'/umbrella',item:umbrella,groupId:id,S,B,pose,kind:'umbrella',bucket:'umbrellas',along}));
 }
 return {id,S,B,rows};
}
