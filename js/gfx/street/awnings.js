// Pure XD3 geometry envelopes and facade proposals. Angles in poses are radians.
import {STREET_KIT,STREET_RULES} from './street_data.js';
import {rng,uniform,weighted} from './seed.js';

const KIT=new Map(STREET_KIT.items.map(item=>[item.id,item])),RAD=Math.PI/180;
const compare=(a,b)=>a<b?-1:a>b?1:0;
export function freeze(value){
 if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(freeze);Object.freeze(value);}return value;
}
export function world(pose,v){
 const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
 return [pose.x+c*v[0]+s*v[2],pose.y+v[1],pose.z-s*v[0]+c*v[2]];
}
const merge=boxes=>({min:[0,1,2].map(i=>Math.min(...boxes.map(b=>b.min[i]))),max:[0,1,2].map(i=>Math.max(...boxes.map(b=>b.max[i])))});
function partBounds(part,sag=false){
 const p=part.p,s=part.s;
 let lo,hi;
 if(part.t==='qcyl'){lo=[-s[0]/2,-s[1],0];hi=[s[0]/2,0,s[1]];}
 else if(part.t==='c'){const r=Math.max(s[0],s[1]);lo=[-r,-s[2]/2,-r];hi=[r,s[2]/2,r];}
 else {const d=part.t==='p'||part.face||part.card?[s[0],s[1],0]:s;lo=d.map(v=>-v/2);hi=d.map(v=>v/2);}
 if(sag&&part.cloth)lo[1]-=part.sag||0;
 const vertices=[];
 for(const xx of [lo[0],hi[0]])for(const yy of [lo[1],hi[1]])for(const zz of [lo[2],hi[2]]){
  let x=xx,y=yy,z=zz;
  // Kit parts use Three's XYZ Euler convention: Z, then Y, then X.
  const rz=(part.rz||0)*RAD,ry=(part.ry||0)*RAD,rx=(part.rx||0)*RAD;
  let a=x*Math.cos(rz)-y*Math.sin(rz),b=x*Math.sin(rz)+y*Math.cos(rz);
  x=a;y=b;a=x*Math.cos(ry)+z*Math.sin(ry);b=-x*Math.sin(ry)+z*Math.cos(ry);x=a;z=b;
  a=y*Math.cos(rx)-z*Math.sin(rx);b=y*Math.sin(rx)+z*Math.cos(rx);y=a;z=b;
  vertices.push([x+p[0],y+p[1],z+p[2]]);
 }
 return {min:[0,1,2].map(i=>Math.min(...vertices.map(v=>v[i]))),max:[0,1,2].map(i=>Math.max(...vertices.map(v=>v[i])))};
}
const canopyPart=(item,p)=>['fabric','tarp','translucent','umbrella'].includes(p.m)||(item.cat==='awning'&&p.m==='metal_rust');
const geometry=new Map();
export function kitGeometry(id){
 if(geometry.has(id))return geometry.get(id);
 const source=KIT.get(id);if(!source)throw Error('Unknown facade kit '+id);
 const item=JSON.parse(JSON.stringify(source));
 const raw=item.parts.map(p=>partBounds(p)),canopies=item.parts.map((p,i)=>canopyPart(item,p)?i:-1).filter(i=>i>=0);
 // Match parts.js' existing native canopy lift; instance scaling follows this lift.
 const lift=item.cat==='awning'&&canopies.length?Math.max(0,2.60001-Math.min(...canopies.map(i=>raw[i].min[1]))):0;
 const bounds=item.parts.map((p,i)=>{
  const box=partBounds(p,true);
  if(lift&&(canopies.includes(i)||p.p[1]>2)){box.min[1]+=lift;box.max[1]+=lift;}
  else if(lift&&p.t==='c'&&p.s[2]>1){box.min[1]*=(p.s[2]+lift)/p.s[2];box.max[1]*=(p.s[2]+lift)/p.s[2];}
  return box;
 });
 const result=freeze({item,bounds,canopies,lift,full:merge(bounds)});geometry.set(id,result);return result;
}
export function baseCandidate(B,id,kind,pose,scale,body){
 return {id,pass:3,kind,side:B.side,bayId:B.id,buildingIndex:B.buildingIndex,groupId:B.id+'/shop',pose,scale,body,
  x:pose.x,y:pose.y,z:pose.z,yaw:pose.yaw,cell:Math.floor(pose.x/300)+':'+Math.floor(pose.z/300)};
}
const probability=n=>Math.max(0,Math.min(1,n));
function boundWorld(box,pose,scale){
 const pts=[];for(const x of [box.min[0],box.max[0]])for(const y of [box.min[1],box.max[1]])for(const z of [box.min[2],box.max[2]])pts.push(world(pose,[x*scale[0],y*scale[1],z*scale[2]]));return merge(pts.map(p=>({min:p,max:p})));
}

export function awningCandidates(state,B,S,note){
 const C=state.choices[B.id],U=STREET_RULES.ground_uses[C.groundUse],F=STREET_RULES.families[B.family];
 if(!C.allowAwning)return [];
 const p=probability(U.awning*STREET_RULES.classes[S.c.toUpperCase()].awnings*(C.multipliers.awnings??1));
 if(rng(B.side,B.id+':awning-presence',3)()>=p)return [];
 const weights={...F.awning_types},typeRandom=rng(B.side,B.id+':awning-type',3);
 let item;
 if(C.overlays.includes('MARKET')&&C.groundUse==='market'){
  const tarp=STREET_RULES.overlays.MARKET.tarp_tied;
  item=typeRandom()<tarp?'awn_tarp_tied':weighted(typeRandom,Object.fromEntries(Object.entries(weights).filter(([id])=>id!=='awn_tarp_tied')));
 }else item=weighted(typeRandom,weights);
 if(!item){note(B.id,'awning-type-unavailable');return [];}
 const width=B.width-.1,depth=Math.min(uniform(rng(B.side,B.id+':awning-depth',3),[.8,2.4]),S.xs.sw-.6);
 if(width<=0||depth<.8){note(B.id,'awning-space-unavailable');return [];}
 const G=kitGeometry(item),posts=G.item.parts.map((p,i)=>p.t==='c'&&p.s[2]>1&&p.p[1]<2?i:-1).filter(i=>i>=0);
 const indices=G.bounds.map((_,i)=>i).filter(i=>!posts.includes(i)),roof=merge(G.canopies.map(i=>G.bounds[i]));
 const sx=width/(roof.max[0]-roof.min[0]),sz=depth/(roof.max[2]-roof.min[2]);
 // Keeping Y/Z proportional preserves authored tilt and sag under actual scaling.
 const scale=[sx,sz,sz],origin=world(B.pose,[-(roof.min[0]+roof.max[0])/2*sx,0,-roof.min[2]*sz]);
 const pose={x:origin[0],y:B.pose.y,z:origin[2],yaw:B.pose.yaw};
 const xy=boundWorld(roof,pose,scale);let highest=-Infinity;
 const nx=Math.max(1,Math.ceil((xy.max[0]-xy.min[0])/.2)),nz=Math.max(1,Math.ceil((xy.max[2]-xy.min[2])/.2));
 if((nx+1)*(nz+1)>16384){note(B.id,'awning-bounds-unavailable');return [];}
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
  const h=state.input.groundY(xy.min[0]+(xy.max[0]-xy.min[0])*i/nx,xy.min[2]+(xy.max[2]-xy.min[2])*j/nz);
  if(!Number.isFinite(h)){note(B.id,'awning-support-ground-unavailable');return [];}highest=Math.max(highest,h);
 }
 const body=merge(indices.map(i=>G.bounds[i]));
 pose.y+=highest+2.60002-Math.min(xy.min[1],boundWorld(body,pose,scale).min[1]);
 if(B.family==='french_shophouse'){
  const top=boundWorld(body,pose,scale).max[1];
  if(!Number.isFinite(B.archImpost)||top>B.pose.y+B.archImpost-.1){note(B.id,'awning-arch-clearance');return [];}
 }
 const id=B.id+'/awning';
 const main={...baseCandidate(B,id,'awning',pose,scale,body),collection:'items',item,partIndices:indices,canopyBounds:roof,canopy:true,wallAttachment:true,
  width,depth,clothSag:Math.max(0,...G.item.parts.map(p=>(p.sag||0)*scale[1])),nativeLift:G.lift};
 const result=[main];
 for(const index of posts){
  const P=G.item.parts[index],box=G.bounds[index],root=world(pose,[P.p[0]*sx,0,P.p[2]*sz]),ground=state.input.groundY(root[0],root[2]);
  const top=pose.y+box.max[1]*scale[1],height=top-ground;
  if(!Number.isFinite(ground)||height<=0){note(B.id,'awning-support-ground-unavailable');return [];}
  const supportPose={...pose,y:ground},supportScale=[sx,height/(box.max[1]-box.min[1]),sz];
  result.push({...baseCandidate(B,id+'/support-'+index,'awning_support',supportPose,supportScale,box),collection:'items',role:'awning',bucket:'awnings',item,partIndices:[index],ownerId:id,supportFor:id});
 }
 return result;
}

const upperKinds={ac:['ac_unit',.35,'ac'],laundry:['laundry_line',.25,'laundry'],plants:['balcony_plants',.30,'plants'],cage:['bird_cage',.06,'cages']};
const aliases={ac_unit:'ac',laundry_line:'laundry',balcony_plants:'plants',bird_cage:'cage',flag_holder:'flag',inox_tank:'roof'};
const gateOnly=new Set(['french_villa','pagoda']);
export function upperCandidates(state,B,anchors,note){
 if(!B.eligible||gateOnly.has(B.family))return [];
 const result=[],C=state.choices[B.id];
 const holidays=Array.isArray(state.events)?state.events.filter(e=>e?.kind==='holiday'&&e.active===true):[];
 const ordinary=anchors.filter(A=>!['roof','flag'].includes(aliases[A.kind]||A.kind));
 if(B.floors>1&&!ordinary.length)note(B.id,'upper-anchor-unavailable');
 for(const A of anchors){
  const kind=aliases[A.kind]||A.kind||'upper',p=A.pose;
  if(typeof A.id!=='string'||!A.id||!p||!['x','y','z'].every(k=>Number.isFinite(p[k]))||(p.yaw!==undefined&&!Number.isFinite(p.yaw))){note(B.id,'invalid-upper-anchor');continue;}
  if(kind==='flag'&&!holidays.length){note(A.id,'holiday-event-unavailable');continue;}
  if(kind==='flag'&&state.hour===null){note(A.id,'holiday-clock-unavailable');continue;}
  if(!['flag','roof'].includes(kind)&&(B.floors<=1||(Number.isInteger(A.floor)&&(A.floor<1||A.floor>=B.floors)))){note(A.id,'upper-floor-unavailable');continue;}
  const specs=kind==='roof'?[['inox_tank',1,null]]:kind==='flag'?[['flag_holder',1,null]]:kind==='upper'?Object.values(upperKinds):upperKinds[kind]?[upperKinds[kind]]:[];
  if(!specs.length){note(A.id,'upper-kind-unavailable');continue;}
  for(const [item,rate,mult] of specs){
   if(rng(B.side,A.id+':'+item,3)()>=probability(rate*(mult?C.multipliers[mult]??1:1)))continue;
   const G=kitGeometry(item),box=G.full,sx=Math.min(1,(B.width-.1)/(box.max[0]-box.min[0]));
   if(!(sx>0)){note(A.id,'upper-space-unavailable');continue;}
   const anchorPose={x:p.x,y:p.y,z:p.z,yaw:p.yaw??B.pose.yaw};
   const origin=world(anchorPose,[-(box.min[0]+box.max[0])/2*sx,item==='ac_unit'?-3.2:0,0]),pose={x:origin[0],y:origin[1],z:origin[2],yaw:anchorPose.yaw};
   const id=B.id+'/upper/'+A.id+'/'+item;
   result.push({...baseCandidate(B,id,'facade_clutter',pose,[sx,1,1],box),collection:'facades',groupId:id,item,anchorId:A.id,wallAttachment:true,partIndices:G.item.parts.map((_,i)=>i),
    ...(kind==='flag'?{eventId:holidays[0].id??null}:{}),...(kind==='roof'?{roofAnchor:true}:{})});
  }
 }
 return result;
}

export function anchorsByBay(input,note){
 const map=new Map(input.bays.map(B=>[B.id,[]])),seen=new Set();
 const put=(A,B)=>{if(!B)return;if(A.id&&seen.has(A.id)){note(B.id,A.id,'duplicate-upper-anchor');return;}if(A.id)seen.add(A.id);map.get(B.id).push(A);};
 for(const B of input.bays)for(const A of B.upperAnchors)put(A,B);
 for(const F of input.frontages){
  const bays=F.bays;
  for(const A of F.upperAnchors){
   let B=A.bayId?bays.find(B=>B.id===A.bayId):null;
   if(!A.bayId&&A.pose&&['x','z'].every(k=>Number.isFinite(A.pose[k])))B=[...bays].sort((a,b)=>Math.hypot(a.pose.x-A.pose.x,a.pose.z-A.pose.z)-Math.hypot(b.pose.x-A.pose.x,b.pose.z-A.pose.z)||compare(a.id,b.id))[0];
   if(!B){if(bays[0])note(bays[0].id,A.id??F.id,'upper-bay-unavailable');continue;}put(A,B);
  }
 }
 for(const rows of map.values())rows.sort((a,b)=>compare(String(a.id),String(b.id)));
 return map;
}
