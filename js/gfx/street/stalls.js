// Private, renderer-free expansion shared by passes 4/5. All source joins are XD3.
import {STREET_KIT,STREET_RULES,STREET_SIGN_SYSTEM} from './street_data.js';
import {rng} from './seed.js';
import {reservePlacement} from './layout.js';

const RAD=Math.PI/180,EPS=1e-7;
const KIT=new Map(STREET_KIT.items.map(I=>[I.id,I])),CACHE=new Map(),MEMORY=new WeakMap(),FACT_CACHE=new WeakMap();
const compare=(a,b)=>a<b?-1:a>b?1:0;
const copy=x=>JSON.parse(JSON.stringify(x));
const bounds=vertices=>({min:[0,1,2].map(i=>Math.min(...vertices.map(v=>v[i]))),max:[0,1,2].map(i=>Math.max(...vertices.map(v=>v[i])))});
const corners=B=>[B.min[0],B.max[0]].flatMap(x=>[B.min[1],B.max[1]].flatMap(y=>[B.min[2],B.max[2]].map(z=>[x,y,z])));
function memory(state){
 if(!MEMORY.has(state))MEMORY.set(state,{groups:new Map(),submitted:new Set(),denied:new Map()});
 return MEMORY.get(state);
}
// The root order is the XB5b1 layout order: pitch, roll, then yaw (radians).
export function transformPoint(point,pose,scale=[1,1,1]){
 let [x,y,z]=point.map((v,i)=>v*scale[i]);const p=pose.pitch||0,r=pose.roll||0,a=pose.yaw||0;
 [y,z]=[y*Math.cos(p)-z*Math.sin(p),y*Math.sin(p)+z*Math.cos(p)];
 [x,y]=[x*Math.cos(r)-y*Math.sin(r),x*Math.sin(r)+y*Math.cos(r)];
 return [pose.x+x*Math.cos(a)+z*Math.sin(a),pose.y+y,pose.z-x*Math.sin(a)+z*Math.cos(a)];
}
function childRotation(root,yaw){
 if(!root.pitch&&!root.roll)return {yaw:root.yaw+yaw};
 const origin={...root,x:0,y:0,z:0},c=Math.cos(yaw),s=Math.sin(yaw);
 const X=transformPoint([c,0,-s],origin),Y=transformPoint([0,1,0],origin),Z=transformPoint([s,0,c],origin);
 const roll=Math.asin(Math.max(-1,Math.min(1,X[1])));
 if(Math.abs(Math.cos(roll))<1e-8)return {pitch:0,roll,yaw:Math.atan2(Z[0],Z[2])};
 return {pitch:Math.atan2(-Z[1],Y[1]),roll,yaw:Math.atan2(-X[2],X[0])};
}
function partPoint(v,P){
 // Source degrees are converted once. Three's source Euler XYZ applies Z/Y/X.
 let [x,y,z]=v;const a=(P.rx||0)*RAD,b=(P.ry||0)*RAD,c=(P.rz||0)*RAD;
 [x,y]=[x*Math.cos(c)-y*Math.sin(c),x*Math.sin(c)+y*Math.cos(c)];
 [x,z]=[x*Math.cos(b)+z*Math.sin(b),-x*Math.sin(b)+z*Math.cos(b)];
 [y,z]=[y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)];
 return [x+P.p[0],y+P.p[1],z+P.p[2]];
}
function partVertices(P){
 const s=P.s;let vertices;
 if(P.t==='cone'){
  vertices=[[0,s[1],0]];for(let i=0;i<(P.seg||8);i++){const a=i/(P.seg||8)*Math.PI*2;vertices.push([s[0]*Math.cos(a),0,s[0]*Math.sin(a)]);}
 }else if(P.t==='pyr')vertices=[[0,s[1],0],[-s[0]/2,0,-s[0]/2],[s[0]/2,0,-s[0]/2],[s[0]/2,0,s[0]/2],[-s[0]/2,0,s[0]/2]];
 else {
  // A circumscribed box is conservative for cylinders/cards; no anchor-only test.
  const d=P.t==='c'?[Math.max(s[0],s[1])*2,s[2],Math.max(s[0],s[1])*2]:[s[0],s[1],s[2]||.02];
  vertices=corners({min:d.map(v=>-v/2),max:d.map(v=>v/2)});
 }
 if(P.cloth&&P.sag)vertices.push(...vertices.map(v=>[v[0],v[1]-P.sag,v[2]]));
 let out=vertices.map(v=>partPoint(v,P));
 if(P.billboard){const B=bounds(out),r=Math.max(Math.abs(B.min[0]),Math.abs(B.max[0]));out=corners({min:[-r,B.min[1],-r],max:[r,B.max[1],r]});}
 return out;
}
function sourceBounds(id){
 if(CACHE.has(id))return CACHE.get(id);
 const I=KIT.get(id);if(!I)throw Error('Unknown XD3 item '+id);
 const parts=I.parts.map(P=>({P,vertices:partVertices(P)}));
 const roofs=parts.filter(({P})=>P.m==='umbrella'),lift=roofs.length?Math.max(0,2.60001-Math.min(...roofs.flatMap(p=>p.vertices.map(v=>v[1])))):0;
 const body=[],canopy=[];
 for(const {P,vertices}of parts){
  if(roofs.some(p=>p.P===P))canopy.push(...vertices.map(v=>[v[0],v[1]+lift,v[2]]));
  else if(lift&&P.p[1]>2)body.push(...vertices.map(v=>[v[0],v[1]+lift,v[2]]));
  else if(lift&&P.t==='c'&&P.s[2]>1)body.push(...vertices.map(v=>[v[0],v[1]*(P.s[2]+lift)/P.s[2],v[2]]));
  else body.push(...vertices);
 }
 const value={body:bounds(body),canopy:canopy.length?bounds(canopy):null,lift};CACHE.set(id,value);return value;
}
export function worldBounds(row){
 const world=B=>B?corners(B).map(v=>B.space==='world'?v:transformPoint(v,row.pose,row.scale)):[];
 const bodyVertices=world(row.body),canopyVertices=world(row.canopyBounds);
 return {bodyVertices,canopyVertices,body:bounds(bodyVertices),canopy:canopyVertices.length?bounds(canopyVertices):null};
}
export function itemCandidate(state,{id,groupId,pass,item,pose,side,bayId=null,kind,bucket,scale=[1,1,1],...extra}){
 const I=KIT.get(item),B=sourceBounds(item),p={...pose};p.y??=state.input.groundY(p.x,p.z);p.yaw??=0;
 const body=copy(B.body);
 // Low stools/basins also obstruct walking; give their clearance prism a body-band slice.
 body.max[1]=Math.max(body.max[1],.30001);
 return {id,groupId,pass,item,kind:kind||(I.cat==='umbrella'?'umbrella':I.cat==='quan'?'quan':'clutter'),bucket:bucket||(I.cat==='umbrella'?'umbrellas':I.cat==='quan'?'quan_items':'clutter'),
  collection:I.cat==='quan'?'seats':'items',side,bayId,pose:p,scale:[...scale],body,canopyBounds:B.canopy?copy(B.canopy):null,
  canopyLift:B.lift,integratedUmbrella:item==='stall_table_umb',count:1,...extra};
}
const sid=P=>typeof P.S==='string'?P.S:P.S?.id;
export function anchorFacts(state){
 if(FACT_CACHE.has(state.input))return FACT_CACHE.get(state.input);
 const facts=new Map(),add=F=>{if(F&&typeof F.id==='string'&&Number.isFinite(F.x)&&Number.isFinite(F.z)&&['pole','tree','corner'].includes(F.kind))facts.set(F.id,{...F});};
 for(const [kind,list]of [['pole',state.input.poleI],['pole',state.input.poleLampI],['pole',state.input.trafoI]])for(const P of list||[])add({id:P.id||`${sid(P)}/pole@${P.x},${P.z}`,kind,x:P.x,z:P.z,side:sid(P),radius:P.kind===2?1.3:.22,height:12});
 for(const B of state.input.bays)for(const A of B.evidence?.anchors||[])add({...A,side:B.side});
 for(const S of state.input.sides)for(const N of state.input.nearSides(S.ax+S.ux*S.L/2,S.az+S.uz*S.L/2,S.L/2+4)){
  const cross=S.ux*N.uz-S.uz*N.ux;if(N.ri===S.ri||Math.abs(cross)<.2)continue;
  const dx=N.ax-S.ax,dz=N.az-S.az,t=(dx*N.uz-dz*N.ux)/cross,u=(dx*S.uz-dz*S.ux)/cross;
  if(t<0||t>S.L||u<0||u>N.L)continue;
  const setback=N.xs.curb/Math.abs(cross)+3,at=t+setback<=S.L-3?t+setback:t-setback;if(at<3||at>S.L-3)continue;
  const p=sidePose(state,S,at,S.xs.curb+.35);
  add({id:S.id+'/junction/'+N.ri+':'+N.si,kind:'corner',x:p.x,z:p.z,side:S.id});
 }
 const rows=Object.freeze([...facts.values()].sort((a,b)=>compare(a.id,b.id)).map(Object.freeze));FACT_CACHE.set(state.input,rows);return rows;
}
export function nearestBay(state,S,along){
 return state.input.bays.filter(B=>B.side===S.id).sort((a,b)=>Math.abs(a.along-along)-Math.abs(b.along-along)||compare(a.id,b.id))[0]||null;
}
export function owned(state,bay){return !bay||state.bays.some(B=>B.id===bay.id);}
export function chosen(state,B){return B?state.choices[B.id]:null;}
export function sidePose(state,S,along,lat){const x=S.ax+S.ux*along+S.nx*lat,z=S.az+S.uz*along+S.nz*lat;return {x,y:state.input.groundY(x,z),z,yaw:Math.atan2(-S.nx,-S.nz)};}
export function familyAllowed(B,C,{seating=false,umbrella=false,cart=false}={}){
 if(!B||!C)return !seating&&!cart;
 if(!B.eligible)return false;
 if(C.gateOnly&&!C.gate)return false;
 if(B.family==='french_villa')return false; // Yard anchors are not present in the ABI.
 if(B.family==='pagoda')return false; // No inferred sellers/calendar/gate-axis facts.
 if(B.family==='civic'&&(seating||cart)&&(!C.gate||!C.seatingAllowed))return false;
 if(umbrella&&!C.allowUmbrellas)return false;
 return !seating||C.seatingAllowed;
}
const hourFactor=(state,curve)=>state.hour===null?0:STREET_RULES.hours[curve][Math.floor(state.hour)];
const integer=(r,range)=>range[0]+Math.floor(r()*(range[1]-range[0]+1));
const union=B=>bounds(B.flatMap(corners));
function envelope(rows,pose,footprint,repeat,rowCount,pitch,repeatAxis='frontage'){
 const w=footprint[0]+(repeatAxis==='frontage'?(repeat-1)*pitch:0),d=footprint[1]*rowCount+(repeatAxis==='depth'?(repeat-1)*pitch:0);
 const declared=corners({min:[-w/2,0,0],max:[w/2,.30001,d]}).map(v=>transformPoint(v,pose));
 const furniture=rows.filter(r=>r.kind!=='umbrella').flatMap(r=>worldBounds(r).bodyVertices);
 return {...bounds([...declared,...furniture]),space:'world'};
}
function seatDescriptor(row,groupId,facing){
 const I=KIT.get(row.item);if(!/^(?:stool_|chair_|bench_)/.test(I.id))return null;
 const P=I.parts.find(P=>P.t==='b'),top=P.p[1]+P.s[1]/2,position=transformPoint([0,top,0],row.pose,row.scale);
 return {id:row.id+'/seat',parentGroupId:groupId,itemId:row.id,pose:{x:position[0],y:position[1],z:position[2],yaw:facing},capacity:1};
}
/** Private source expander. Options are used for deterministic geometry fixtures too. */
export function expandQuan(state,B,layout,options={}){
 const L=STREET_RULES.quan_sets[layout];if(!L)throw Error('Unknown XD3 quan layout '+layout);
 const S=state.input.sides.find(S=>S.id===B.side),C=chosen(state,B)||B.choice||{overlays:S.overlays||[]},id=options.groupId||B.id+'/quan',root={...B.pose};
 const rowCount=options.rows??(layout==='cafe_lowback'&&S.xs.sw>=3.5?2:1),pitch=L.repeat_pitch_m||0,repeatAxis=layout==='nhau'&&state.hour>=18?'depth':'frontage';
 const sourceRepeat=L.repeat?integer(rng(B.side,B.id+':repeat',5),L.repeat):1;
 const available=S.xs.fac-S.xs.curb-.7-S.walkWidth,maxDepthRepeat=Math.max(1,1+Math.floor((available-L.footprint_m[1]*rowCount)/pitch));
 const repeat=options.repeat??(repeatAxis==='depth'?Math.min(sourceRepeat,maxDepthRepeat):sourceRepeat);
 if(C.overlays?.includes('WATERFRONT'))root.yaw+=Math.PI;
 const facing=root.yaw,rows=[],curve=options.hourCurve||STREET_SIGN_SYSTEM.shop_types[C.shopType]?.hours||'tea';
 const umbrella=Object.hasOwn(options,'umbrella')?options.umbrella:
  (C.allowUmbrellas!==false&&(L.extra?.umb_round_20_tilt!==undefined?rng(B.side,B.id+':extra:umb_round_20_tilt',5)()<L.extra.umb_round_20_tilt:
   rng(B.side,B.id+':umbrella',4)()<STREET_RULES.classes[S.c.toUpperCase()].umbrellas*(C.multipliers?.umbrellas??1))?
   (L.extra?.umb_round_20_tilt!==undefined?'umb_round_20_tilt':STREET_KIT.items.filter(I=>I.cat==='umbrella')[Math.floor(rng(B.side,B.id+':umbrella-type',4)()*4)].id):null);
 function add(item,offset,suffix,more={}){
  const p=transformPoint(offset,root),rotation=childRotation(root,layout==='cafe_lowback'&&item==='chair_lowback_blue'?0:more.sourceYaw||0),pose={...root,x:p[0],y:p[1],z:p[2],...rotation};
  if(!root.pitch&&!root.roll&&offset[1]===0)pose.y=state.input.groundY(pose.x,pose.z);
  // The source layout prose explicitly calls for cafe-watching rows.
  if(layout==='cafe_lowback'&&item==='chair_lowback_blue')pose.yaw=facing;
  const row=itemCandidate(state,{id:id+'/'+suffix,groupId:id,pass:KIT.get(item).cat==='umbrella'?4:5,item,pose,side:B.side,bayId:B.id,
   layout,schedule:true,hourCurve:curve,...more});
  const seat=seatDescriptor(row,id,layout==='cafe_lowback'?facing:row.pose.yaw);if(seat)row.seat=seat;rows.push(row);return row;
 }
 for(let rowIndex=0;rowIndex<rowCount;rowIndex++)for(let repeatIndex=0;repeatIndex<repeat;repeatIndex++){
  const inRepeat=new Map();
  for(const [sourceIndex,[item,offset,degrees]]of L.items.entries()){
   const suffix=`r${rowIndex}/n${repeatIndex}/p${sourceIndex}`,meta={sourceIndex,sourceOffset:offset,sourceYaw:degrees*RAD,repeatIndex,repeatOffset:repeatIndex*pitch,rowIndex};let r;
   if(typeof offset==='string'){
    const table=inRepeat.get(offset.slice(3));if(!table)throw Error('Missing source table support');
    const top=sourceBounds(table.item).body.max[1],p=transformPoint([0,top,0],table.pose,table.scale);
    r=itemCandidate(state,{id:id+'/'+suffix,groupId:id,pass:5,item,pose:{...table.pose,x:p[0],y:p[1],z:p[2]},side:B.side,bayId:B.id,
     layout,schedule:true,hourCurve:curve,supportId:table.id,supportTop:p[1],...meta});rows.push(r);
   }else r=add(item,[offset[0]+(repeatAxis==='frontage'?(repeatIndex-(repeat-1)/2)*pitch:0),offset[1],offset[2]+rowIndex*L.footprint_m[1]+(repeatAxis==='depth'?repeatIndex*pitch:0)],suffix,meta);
   inRepeat.set(item,r);
  }
 }
 for(const [item,p]of Object.entries(L.extra||{}))if(!item.startsWith('umb_')&&rng(B.side,B.id+':extra:'+item,5)()<p)add(item,[item==='ice_box'?L.footprint_m[0]/2+.35:-L.footprint_m[0]/2-.3,0,.3],'extra/'+item,{extra:true});
 if(umbrella)add(umbrella,[-(L.footprint_m[0]+(repeatAxis==='frontage'?(repeat-1)*pitch:0))/2-.35,0,.75],'umbrella',{extra:!!L.extra?.[umbrella],umbrellaOwner:id});
 // Keep source offsets intact while moving the complete set away from its wall.
 // WATERFRONT reverses the set; its root is moved to keep it on the same pavement.
 const all=[...corners(envelope(rows,root,L.footprint_m,repeat,rowCount,pitch,repeatAxis)),...rows.flatMap(r=>{const W=worldBounds(r);return [...W.bodyVertices,...W.canopyVertices];})];
 const maxLat=Math.max(...all.map(v=>(v[0]-S.ax)*S.nx+(v[2]-S.az)*S.nz));
 const shift=Math.max(0,maxLat-S.xs.fac+.02);
 if(shift){root.x-=S.nx*shift;root.z-=S.nz*shift;for(const r of rows){r.pose.x-=S.nx*shift;r.pose.z-=S.nz*shift;if(r.seat){r.seat.pose.x-=S.nx*shift;r.seat.pose.z-=S.nz*shift;}}}
 if(!root.pitch&&!root.roll){
  root.y=state.input.groundY(root.x,root.z);
  for(const r of rows.filter(r=>!r.supportId)){
   const y=state.input.groundY(r.pose.x,r.pose.z),delta=y-r.pose.y;r.pose.y=y;if(r.seat)r.seat.pose.y+=delta;
  }
  for(const r of rows.filter(r=>r.supportId)){
   const table=rows.find(t=>t.id===r.supportId),p=transformPoint([0,sourceBounds(table.item).body.max[1],0],table.pose,table.scale);
   [r.pose.x,r.pose.y,r.pose.z]=p;r.supportTop=p[1];
  }
 }
 const body=envelope(rows,root,L.footprint_m,repeat,rowCount,pitch,repeatAxis);
 const primary=rows.find(r=>r.pass===5);primary.pieceBody=copy(primary.body);primary.body=copy(body);
 const umb=rows.find(r=>r.kind==='umbrella');if(umb){umb.pieceBody=copy(umb.body);umb.body={...union([body,worldBounds(umb).body]),space:'world'};}
 return {id,phase:5,side:B.side,bayId:B.id,layout,repeat,sourceRepeat,repeatAxis,rowCount,origin:root,rows,completeBody:body};
}
export function seatingGroups(state){
 const out=[];
 for(const B of state.bays){
  const C=chosen(state,B),shop=STREET_SIGN_SYSTEM.shop_types[C.shopType],S=state.input.sides.find(S=>S.id===B.side);
  if(!shop?.quan||!familyAllowed(B,C,{seating:true}))continue;
  const factor=hourFactor(state,shop.hours);if(state.hour===null)continue;
  if(factor===0){
   if(rng(B.side,B.id+':closed',5)()<.5){const pose={...B.pose},inset=sourceBounds('stools_stack').body.max[2]+.02;pose.x-=S.nx*inset;pose.z-=S.nz*inset;pose.y=state.input.groundY(pose.x,pose.z);
    out.push({id:B.id+'/quan',phase:5,side:B.side,bayId:B.id,layout:shop.quan,rows:[itemCandidate(state,{id:B.id+'/quan/closed',groupId:B.id+'/quan',pass:5,item:'stools_stack',pose,side:B.side,bayId:B.id,layout:shop.quan,schedule:true,hourCurve:shop.hours,closed:true})]});}
   continue;
  }
  const probability=STREET_RULES.ground_uses[C.groundUse].seating*STREET_RULES.classes[S.c.toUpperCase()].quan*(C.multipliers.quan??1)*factor;
  if(rng(B.side,B.id+':seating',5)()<probability)out.push(expandQuan(state,B,shop.quan));
 }
 // Tea uses real immutable anchors, never a random roadside point.
 for(const F of anchorFacts(state)){
  const S=state.input.sides.find(S=>S.id===F.side);if(!S)continue;
  const along=(F.x-S.ax)*S.ux+(F.z-S.az)*S.uz,B=nearestBay(state,S,along),C=chosen(state,B);
  if((B&&(!owned(state,B)||!familyAllowed(B,C,{seating:true})))||!hourFactor(state,'tea')||rng(S.id,F.id+':tea',5)()>=STREET_RULES.classes[S.c.toUpperCase()].quan*.15)continue;
  const L=STREET_RULES.quan_sets.tra_da,p=sidePose(state,S,along+L.footprint_m[0]/2+(F.radius||0)+.4,S.xs.curb+.7+S.walkWidth+L.footprint_m[1]+.05);
  // A real pole may have no wall/bay. This creates a tea group, never a frontage.
  const group=expandQuan(state,{...B,id:F.id,side:S.id,pose:p},'tra_da',{groupId:F.id+'/tea',hourCurve:'tea'});
  group.bayId=B?.id??null;for(const r of group.rows){r.bayId=B?.id??null;r.anchorKind=F.kind;r.anchorFact={id:F.id,kind:F.kind,x:F.x,z:F.z};}
  out.push(group);
 }
 return out.sort((a,b)=>compare(a.id,b.id));
}
function sidewalkReason(state,group){
 for(const r of group.validationRows||group.rows){
  const S=state.input.sides.find(S=>S.id===r.side);if(!S)return 'unknown-side';const W=worldBounds(r);
  const alongs=W.bodyVertices.map(v=>(v[0]-S.ax)*S.ux+(v[2]-S.az)*S.uz),lo=Math.max(0,Math.floor((Math.min(...alongs)-S.off)/state.input.CELL)),hi=Math.min(S.n-1,Math.floor((Math.max(...alongs)-S.off-EPS)/state.input.CELL));
  for(let k=lo;k<=hi;k++){
   if(!S.ok[k])return 'unavailable-sidewalk';
   // Legacy bit 1 is the known pole, whose real disc is checked below. Other
   // occupied source cells lack precise bodies and remain conservatively blocked.
   if((S.occ[k]||0)&~1)return 'source-occupancy';
  }
  for(const v of W.bodyVertices){
   const t=(v[0]-S.ax)*S.ux+(v[2]-S.az)*S.uz,lat=(v[0]-S.ax)*S.nx+(v[2]-S.az)*S.nz;
   if(t<-EPS||t>S.L+EPS||lat<S.xs.curb-EPS||lat>S.xs.fac+EPS)return 'outside-sidewalk';
  }
  for(const v of W.canopyVertices){
   const along=(v[0]-S.ax)*S.ux+(v[2]-S.az)*S.uz,lat=(v[0]-S.ax)*S.nx+(v[2]-S.az)*S.nz;
   if(along<-.3-EPS||along>S.L+.3+EPS||lat<S.xs.curb-.3-EPS||lat>S.xs.fac+EPS)return 'canopy-overhang';
  }
  if(W.canopy){
   // Pano protection applies above the body band too. A bounded grid covers
   // the complete canopy; the half-cell diagonal keeps gaps conservative.
   const V=W.canopy,nx=Math.max(1,Math.ceil((V.max[0]-V.min[0])/.2)),nz=Math.max(1,Math.ceil((V.max[2]-V.min[2])/.2));
   if(nx>300||nz>300||(nx+1)*(nz+1)>16384)return 'canopy-footprint-too-large';
   const dx=(V.max[0]-V.min[0])/nx,dz=(V.max[2]-V.min[2])/nz;
   for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const x=V.min[0]+i*dx,z=V.min[2]+j*dz;
    if(state.input.nearPano(x,z,3+Math.hypot(dx,dz)/2))return 'canopy-pano';
    if(state.input.onCarriage(x,z))for(const N of state.input.nearSides(x,z,1)){
     const t=(x-N.ax)*N.ux+(z-N.az)*N.uz,lat=(x-N.ax)*N.nx+(z-N.az)*N.nz;
     if(t>=0&&t<=N.L&&Math.abs(lat)<N.xs.curb-.3-EPS)return 'canopy-overhang';
    }
   }
  }
  for(const F of anchorFacts(state).filter(F=>F.kind==='pole'||F.kind==='tree')){
   for(const V of [W.body,W.canopy].filter(Boolean)){
    const x=Math.max(V.min[0],Math.min(F.x,V.max[0])),z=Math.max(V.min[2],Math.min(F.z,V.max[2]));
    if(Math.hypot(x-F.x,z-F.z)<(F.radius??.22)+.1-EPS)return F.kind+'-footprint';
   }
  }
 }
 return null;
}
/** Atomic complete-footprint reservations; rejected proposals never trigger a reroll. */
export function reserveGroups(state,groups){
 const M=memory(state);
 for(const g of [...groups].sort((a,b)=>a.phase-b.phase||compare(a.id,b.id))){
  const key=g.phase+'|'+g.id;if(M.groups.has(key))continue;M.groups.set(key,copy(g));
  const reason=sidewalkReason(state,g);
  if(reason){M.denied.set(key,{groupId:g.id,phase:g.phase,reason});continue;}
  for(const row of g.rows){
   if(M.submitted.has(row.id))continue;M.submitted.add(row.id);reservePlacement(state,row);
   state.ownership.push({id:row.id,groupId:row.groupId,owner:row.pass===4?'kerb':'seating'});
  }
 }
 state.ownership.sort((a,b)=>compare(a.id,b.id));refreshDiagnostics(state);
}
export function proposedGroups(state){return [...memory(state).groups.values()].sort((a,b)=>a.phase-b.phase||compare(a.id,b.id)).map(copy);}
function intervalUnion(rows){
 let length=0,end=-Infinity;for(const [a,b]of [...rows].sort((A,B)=>A[0]-B[0])){length+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b);}return length;
}
function refreshDiagnostics(state){
 const M=memory(state),groups=[...M.groups.values()],present=new Set([...state.items,...state.seats].map(r=>r.id));
 const rejected=new Map([...M.denied].map(([k,v])=>[k,v]));
 for(const g of groups)if(g.rows.length&&g.rows.some(r=>!present.has(r.id))&&!rejected.has(g.phase+'|'+g.id)){
  const reason=state.rejections.find(r=>g.rows.some(p=>p.id===r.id))?.reason||'atomic-group';rejected.set(g.phase+'|'+g.id,{groupId:g.id,phase:g.phase,reason});
 }
 const market=[];
 for(const G of groups.filter(g=>g.marketAccount)){
  const {side,freeM}=G.marketAccount,offers=groups.filter(g=>g.marketRun&&g.side===side),geometry=offers.filter(g=>!M.denied.has(g.phase+'|'+g.id)&&!state.rejections.some(r=>g.rows.some(p=>p.id===r.id)&&r.reason!=='private-occupancy'));
  const available=geometry.filter(g=>g.rows.every(r=>present.has(r.id)));
  const admissibleM=intervalUnion(available.map(g=>g.marketRun)),placedM=intervalUnion(offers.filter(g=>g.rows.every(r=>present.has(r.id))).map(g=>g.marketRun));
  market.push({side,freeM,targetM:freeM*.5,candidateM:intervalUnion(offers.map(g=>g.marketRun)),geometryAdmissibleM:intervalUnion(geometry.map(g=>g.marketRun)),admissibleM,placedM,rejectedM:Math.max(0,intervalUnion(offers.map(g=>g.marketRun))-admissibleM),shortfallM:Math.max(0,freeM*.5-placedM)});
 }
 state.stats.xb5b3={groups:groups.filter(g=>g.rows.length).length,attemptedPieces:groups.reduce((n,g)=>n+g.rows.length,0),
  acceptedPieces:[...state.items,...state.seats].filter(r=>r.pass===4||r.pass===5).length,
  rejected:[...rejected.values()].sort((a,b)=>a.phase-b.phase||compare(a.groupId,b.groupId)),market:market.sort((a,b)=>compare(a.side,b.side)),
  facts:{trees:anchorFacts(state).filter(F=>F.kind==='tree').length,corners:anchorFacts(state).filter(F=>F.kind==='corner').length,parkGates:state.input.sides.filter(S=>Number.isFinite(S.parkGate?.x)&&Number.isFinite(S.parkGate?.z)).length}};
}
export function umbrellaPhase(group){const rows=group.rows.filter(r=>r.pass===4);return rows.length?{...group,phase:4,rows,validationRows:group.rows}:null;}
export function furniturePhase(group){return {...group,phase:5,rows:group.rows.filter(r=>r.pass===5),validationRows:group.rows};}
export const cartCurve=(id,shop=null)=>shop?.spill?.includes(id)?shop.hours:id==='cart_glass'?'breakfast_lunch':id==='ganh'||id==='seafood_basins'||id.startsWith('stall_')?'morning_market':id==='cart_sugarcane'?'afternoon_evening':id==='kiosk_steel'?'always':'shop_day';
export const presence=(state,side,id,curve,pass=4)=>hourFactor(state,curve)>rng(side,id+':open',pass)();
export function cartGroup(state,S,B,item,id,pose,anchorFact=null,extra={}){
 const C=chosen(state,B);if(!familyAllowed(B,C,{cart:true,umbrella:item==='stall_table_umb'}))return null;
 const curve=C.marketMorning?'morning_market':cartCurve(item,STREET_SIGN_SYSTEM.shop_types[C.shopType]);
 const r=itemCandidate(state,{id:id+'/item',groupId:id,pass:4,item,pose,side:S.id,bayId:B.id,kind:item.startsWith('stall_')||item==='ganh'||item==='seafood_basins'?'stall':'cart',
  // The integrated canopy remains owned by pass 4, but the source cart/table
  // must trim as clutter so T0 cannot retain a hidden seating/table component.
  bucket:'clutter',schedule:true,hourCurve:curve,anchorFact,...extra});
 return {id,phase:4,side:S.id,bayId:B.id,rows:[r]};
}
export function kerbGroups(state){
 const out=[],active=state.bays.map(B=>B.id),allBays=state.input.bays;
 for(const S of state.input.sides){
  if(['p','s','t'].includes(S.c)){
   let t=rng(S.id,'bin:start',4)()*60;
   for(let slot=0;t<S.L;slot++){
    const B=nearestBay(state,S,t);if(!B||active.includes(B.id)){
     const id=S.id+'/bin/'+slot,item=rng(S.id,id,4)()<.5?'bin_120':'bin_240',pose=sidePose(state,S,t,S.xs.curb+.35);pose.yaw+=Math.PI/2;
     out.push({id,phase:4,side:S.id,bayId:B?.id??null,rows:[itemCandidate(state,{id:id+'/item',groupId:id,pass:4,item,pose,side:S.id,bayId:B?.id??null,schedule:false})]});
    }
    t+=60+rng(S.id,'bin:pitch:'+slot,4)()*30;
   }
  }
  const sideBays=allBays.filter(B=>B.side===S.id),marketBays=sideBays.filter(B=>chosen(state,B)?.marketMorning&&familyAllowed(B,chosen(state,B),{cart:true}));
  const freeRuns=[];
  for(let k=0;k<S.n;k++)if(S.ok[k]&&!((S.occ[k]||0)&~1)){
   const a=S.off+k*state.input.CELL,b=Math.min(S.L,a+state.input.CELL);
   for(const B of marketBays){const lo=Math.max(a,B.along-B.width/2),hi=Math.min(b,B.along+B.width/2);if(hi>lo)freeRuns.push([lo,hi]);}
  }
  if(marketBays.length&&active.includes(marketBays[0].id))out.push({id:S.id+'/market-account',phase:4,side:S.id,rows:[],marketAccount:{side:S.id,freeM:intervalUnion(freeRuns)}});
  if(marketBays.length){
   let t=1.4,previousPitch=3.5;for(let k=0;t<S.L-1;k++){
    const B=nearestBay(state,S,t),C=chosen(state,B),pitch=2.5+rng(S.id,'market:pitch:'+k,4)(),id=S.id+'/market/'+k;
    if(B&&owned(state,B)&&C.marketMorning&&B.eligible){
     // Morning free-kerb coverage uses full-size trestles; umbrella is integral or absent.
     const integrated=C.allowUmbrellas&&Math.min(pitch,previousPitch)>=2.6&&rng(S.id,id+':integral',4)()<.5,item=integrated?'stall_table_umb':'stall_table';
     const lat=S.xs.fac-(integrated?1.32:.62),g=cartGroup(state,S,B,item,id,sidePose(state,S,t,lat));
     if(g){
      if(!integrated&&C.allowUmbrellas&&rng(S.id,id+':umbrella',4)()<STREET_RULES.classes[S.c.toUpperCase()].umbrellas*(C.multipliers.umbrellas??1)){
       const types=STREET_KIT.items.filter(I=>I.cat==='umbrella'&&sourceBounds(I.id).canopy.max[0]-sourceBounds(I.id).canopy.min[0]<=Math.min(pitch,previousPitch));
       const type=types[Math.floor(rng(S.id,id+':umbrella-type',4)()*types.length)];
       if(type){const radius=Math.max(-sourceBounds(type.id).canopy.min[2],sourceBounds(type.id).canopy.max[2]),pose=sidePose(state,S,t,S.xs.fac-radius-.02);
        g.rows.push(itemCandidate(state,{id:id+'/umbrella',groupId:id,pass:4,item:type.id,pose,side:S.id,bayId:B.id,schedule:true,hourCurve:'morning_market',umbrellaOwner:id}));}
      }
      g.marketRun=[Math.max(0,t-.9),Math.min(S.L,t+.9)];out.push(g);
     }
    }
    t+=pitch;previousPitch=pitch;
   }
  }
  // A non-morning market retains its authored gánh/basins/trestle mix and curve.
  for(const B of sideBays)if(owned(state,B)){
   const C=chosen(state,B),shop=STREET_SIGN_SYSTEM.shop_types[C.shopType];
   if(C.overlays.includes('MARKET')&&!C.marketMorning&&familyAllowed(B,C,{cart:true})){
    const choices=(shop?.spill||STREET_SIGN_SYSTEM.shop_types.sap_cho.spill).filter(id=>KIT.get(id)?.cat==='cart'&&(C.allowUmbrellas||id!=='stall_table_umb'));
    const item=choices[Math.floor(rng(S.id,B.id+':market-item',4)()*choices.length)];
    if(item&&presence(state,S.id,B.id+':market',cartCurve(item,shop))){const extent=sourceBounds(item),depth=Math.max(...[extent.body,extent.canopy].filter(Boolean).map(V=>V.max[2])),id=B.id+'/market';
     const g=cartGroup(state,S,B,item,id,sidePose(state,S,B.along,S.xs.fac-depth-.02));if(g)out.push(g);}
   }
   if((C.groundUse==='office'||C.shopType==='ngan_hang')&&familyAllowed(B,C)){
    const id=B.id+'/lobby-bollards',rows=[];
    for(let t=B.along-B.width/2+.75,k=0;t<B.along+B.width/2;t+=1.5,k++)rows.push(itemCandidate(state,{id:id+'/'+k,groupId:id,pass:4,item:'bollard',pose:sidePose(state,S,t,S.xs.curb+.35),side:S.id,bayId:B.id,schedule:false}));
    out.push({id,phase:4,side:S.id,bayId:B.id,rows});
   }
  }
  const facts=anchorFacts(state).filter(F=>F.side===S.id&&F.kind==='corner');
  if(Number.isFinite(S.parkGate?.x)&&Number.isFinite(S.parkGate?.z))facts.push({...S.parkGate,id:S.parkGate.id||S.id+'/park-gate',kind:'park-gate'});
  for(const B of sideBays)if(['highrise','kiosk_temp'].includes(B.family)&&chosen(state,B)?.groundUse==='office')facts.push({id:B.id+'/lobby',kind:'lobby',x:B.pose.x,z:B.pose.z});
  const slots=new Map(),along=F=>(F.x-S.ax)*S.ux+(F.z-S.az)*S.uz;let previous=-Infinity;
  for(const F of facts.filter(F=>!chosen(state,nearestBay(state,S,along(F)))?.overlays.includes('PARK_EDGE')||F.kind==='park-gate').sort((a,b)=>along(a)-along(b)||compare(a.id,b.id))){
   const t=along(F),slot=Math.floor(t/40);if(t<0||t>S.L||t-previous<40)continue;slots.set(slot,F);previous=t;
  }
  for(const [slot,F]of slots){
   const t=(F.x-S.ax)*S.ux+(F.z-S.az)*S.uz,B=nearestBay(state,S,t),C=chosen(state,B);if(!B||!owned(state,B)||!familyAllowed(B,C,{cart:true})||C.marketMorning)continue;
   const id=S.id+'/cart/'+slot;let item;
   if(C.overlays.includes('PARK_EDGE')){
    if(F.kind!=='park-gate')continue;
    const weights=STREET_RULES.overlays.PARK_EDGE.items,total=weights.cart_sugarcane+weights.cart_fruit,draw=rng(S.id,id+':park',4)();if(draw>=total)continue;
    item=draw<weights.cart_sugarcane?'cart_sugarcane':'cart_fruit';
   }else if(F.kind==='lobby'){
    const p=B.family==='highrise'?.2:STREET_RULES.families.kiosk_temp.items.kiosk_steel;if(rng(S.id,id+':kiosk',4)()>=p)continue;item='kiosk_steel';
   }else {
    const shop=STREET_SIGN_SYSTEM.shop_types[C.shopType],source=(shop?.spill||[]).filter(id=>KIT.get(id)?.cat==='cart'&&(C.allowUmbrellas||id!=='stall_table_umb'));
    const choices=source.length?source:['grocery','retail'].includes(C.groundUse)?['cart_fruit']:['food','cafe','tea'].includes(C.groundUse)?['cart_glass','cart_fruit','cart_sugarcane']:[];
    if(!choices.length)continue;item=choices[Math.floor(rng(S.id,id+':item',4)()*choices.length)];
   }
   if(!presence(state,S.id,id,cartCurve(item,STREET_SIGN_SYSTEM.shop_types[C.shopType])))continue;
   const V=sourceBounds(item).body,lat=C.overlays.includes('PARK_EDGE')?S.xs.curb+.35+(V.min[2]+V.max[2])/2:F.kind==='lobby'?S.xs.fac-V.max[2]-.02:S.xs.curb+.7+S.walkWidth-V.min[2]+.02;
   const g=cartGroup(state,S,B,item,id,sidePose(state,S,t,lat),{id:F.id,kind:F.kind,x:F.x,z:F.z});if(g)out.push(g);
  }
 }
 const seats=seatingGroups(state),seatOwners=new Set(seats.filter(g=>!g.rows.some(r=>r.anchorKind)).map(g=>g.bayId));
 for(const g of seats){const phase=umbrellaPhase(g);if(phase)out.push(phase);}
 for(const B of state.bays){
  const C=chosen(state,B),S=state.input.sides.find(S=>S.id===B.side),shop=STREET_SIGN_SYSTEM.shop_types[C.shopType];
  if(seatOwners.has(B.id)||C.marketMorning||!shop||!familyAllowed(B,C,{umbrella:true})||!presence(state,S.id,B.id+':umbrella',shop.hours))continue;
  const parkExtra=C.overlays.includes('PARK_EDGE')&&rng(S.id,B.id+':park-umbrella',4)()<STREET_RULES.overlays.PARK_EDGE.items.umb_round_24;
  if(!parkExtra&&rng(S.id,B.id+':umbrella-density',4)()>=STREET_RULES.classes[S.c.toUpperCase()].umbrellas*(C.multipliers.umbrellas??1))continue;
  const types=STREET_KIT.items.filter(I=>I.cat==='umbrella'),I=parkExtra?KIT.get('umb_round_24'):types[Math.floor(rng(S.id,B.id+':umbrella-type',4)()*types.length)],V=sourceBounds(I.id).canopy;
  const id=B.id+'/quan',pose=sidePose(state,S,B.along,S.xs.fac-Math.max(-V.min[2],V.max[2])-.02);
  out.push({id,phase:4,side:S.id,bayId:B.id,rows:[itemCandidate(state,{id:id+'/umbrella',groupId:id,pass:4,item:I.id,pose,side:S.id,bayId:B.id,schedule:true,hourCurve:shop.hours,umbrellaOwner:id})]});
 }
 return out.sort((a,b)=>compare(a.id,b.id));
}
