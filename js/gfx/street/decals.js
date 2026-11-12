// Surface descriptors only. Parents are the admitted records, never a rerun of
// another producer's placement stream.
import {STREET_RULES,STREET_SIGN_SYSTEM} from './street_data.js';
import {rng} from './seed.js';
import {reservePlacementSteps} from './layout.js';
import {finishDressingPlanSteps} from './context.js';
import {createCheckpoint,drain,stableSortSteps,arraySteps,filterSteps,freezeSteps,someSteps} from './slices.js';

const profiles=['T3','T2','T2M','T1','T0'];
const collections=['items','wires','facades','bikes','bikeRows','decals','seats'];
const compare=(a,b)=>a<b?-1:a>b?1:0;
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const poseOf=r=>r.pose??{x:r.x,y:r.y,z:r.z,yaw:r.yaw??0};
function active(state,B){
 const c=state.choices[B.id];
 return !!B.eligible&&!!c&&c.hour!==null&&!['gated','vacant'].includes(c.groundUse)&&
  (!c.gateOnly||c.gate)&&(B.family!=='pagoda'||c.gate)&&
  (!c.overlays.includes('PARK_EDGE')||!!c.parkGate)&&(c.groundUse==='residential'||c.hourFactor>0);
}
function polygon(row){
 const b=row.body??row.bodyFootprint??row.footprint,p=poseOf(row),s=row.scale??[1,1,1];
 if(Array.isArray(b)&&b.length>=3)return b.map(q=>[q[0],q.length===3?q[2]:q[1]]);
 if(b?.polygon||b?.points){
  const points=b.polygon??b.points;
  if(b.space==='world')return points.map(q=>[q[0],q.length===3?q[2]:q[1]]);
  return points.map(q=>{const x=q[0]*s[0],z=(q.length===3?q[2]:q[1])*s[2];return [p.x+x*Math.cos(p.yaw??0)+z*Math.sin(p.yaw??0),p.z-x*Math.sin(p.yaw??0)+z*Math.cos(p.yaw??0)];});
 }
 if(b?.min&&b?.max){
  const points=[];
  for(const x of [b.min[0],b.max[0]])for(const z of [b.min[2],b.max[2]])points.push(b.space==='world'?[x,z]:[
   p.x+x*s[0]*Math.cos(p.yaw??0)+z*s[2]*Math.sin(p.yaw??0),p.z-x*s[0]*Math.sin(p.yaw??0)+z*s[2]*Math.cos(p.yaw??0)]);
  return [points[0],points[2],points[3],points[1]];
 }
 if(Array.isArray(row.bounds)&&row.bounds.length===6){const b=row.bounds;return [[b[0],b[2]],[b[3],b[2]],[b[3],b[5]],[b[0],b[5]]];}
 return null;
}
function inside(P,x,z){
 let yes=false;
 for(let i=0,j=P.length-1;i<P.length;j=i++){
  const [ax,az]=P[i],[bx,bz]=P[j],cross=(x-ax)*(bz-az)-(z-az)*(bx-ax);
  if(Math.abs(cross)<1e-7&&x>=Math.min(ax,bx)-1e-7&&x<=Math.max(ax,bx)+1e-7&&z>=Math.min(az,bz)-1e-7&&z<=Math.max(az,bz)+1e-7)return true;
  if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)yes=!yes;
 }
 return yes;
}
const project=(S,x,z)=>[(x-S.ax)*S.ux+(z-S.az)*S.uz,(x-S.ax)*S.nx+(z-S.az)*S.nz];
const point=(S,a,l)=>[S.ax+S.ux*a+S.nx*l,S.az+S.uz*a+S.nz*l];
function ranges(S,P){
 const points=P.map(([x,z])=>project(S,x,z));
 return [Math.min(...points.map(q=>q[0])),Math.max(...points.map(q=>q[0])),Math.min(...points.map(q=>q[1])),Math.max(...points.map(q=>q[1]))];
}
function* patchSteps(state,S,source,cp){
 const I=state.input,p=poseOf(source.parent),[a,l]=project(S,source.x??p.x,source.z??p.z);
 // Clip in the pavement frame before surface sampling. This stays a rectangle,
 // so the supported XB3 unit-quad batch needs no custom shader or tessellator.
 const limit=source.limit?ranges(S,source.limit):[-Infinity,Infinity,-Infinity,Infinity];
 const a0=Math.max(0,a-source.width/2,limit[0]),a1=Math.min(S.L,a+source.width/2,limit[1]);
 const l0=Math.max(S.xs.curb+.015,l-source.depth/2,limit[2]),l1=Math.min(S.xs.fac-.015,l+source.depth/2,limit[3]);
 if(a1-a0<.12||l1-l0<.12)return {reason:'pavement'};
 const [x,z]=point(S,(a0+a1)/2,(l0+l1)/2),y=I.groundY(x,z),e=.03;
 const dx=(I.groundY(x+e,z)-I.groundY(x-e,z))/(2*e),dz=(I.groundY(x,z+e)-I.groundY(x,z-e))/(2*e);
 if(![x,z,y,dx,dz].every(Number.isFinite))return {reason:'surface'};
 if(Math.hypot(dx,dz)>.18)return {reason:'slope'};
 const nx=Math.max(2,Math.ceil((a1-a0)/.1)),nz=Math.max(2,Math.ceil((l1-l0)/.1));
 if(nx*nz>4096)return {reason:'footprint-size'};
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
  yield* cp();const [xx,zz]=point(S,a0+(a1-a0)*i/nx,l0+(l1-l0)*j/nz),yy=I.groundY(xx,zz);
  if(!Number.isFinite(yy)||Math.abs(yy-y-dx*(xx-x)-dz*(zz-z))>.0005)return {reason:'step'};
  if(source.limit&&!inside(source.limit,xx,zz)||source.limits&&!source.limits.some(P=>inside(P,xx,zz)))return {reason:'parent-footprint'};
  if(I.openReal(xx,zz)||I.featured(xx,zz))return {reason:'water-or-clear-zone'};
  if(I.inBuilding(xx,zz)||I.onCarriage(xx,zz))return {reason:'road-or-wall'};
  if(I.nearPano(xx,zz,3))return {reason:'pano'};
  if(source.source!=='pole_base'&&I.obstHit(xx,zz,.005,source.parent))return {reason:'obstacle'};
  for(const D of I.nearDoors(xx,zz,.1)){
   const [nx,,nz]=D.normal,vx=xx-D.x,vz=zz-D.z;
   if(Math.abs(vx*nz-vz*nx)<Math.max(1.2,D.width)/2&&vx*nx+vz*nz>-.3&&vx*nx+vz*nz<D.depth)return {reason:'door'};
  }
 }
 const footprint=[[a0,l0],[a1,l0],[a1,l1],[a0,l1]].map(([a,l])=>point(S,a,l));
 // SL uses opposite pavement normals for the two sides of one road. Keep
 // the public XB3 quad frame upward for either handedness of that side frame.
 if(S.ux*S.nz-S.uz*S.nx<0)footprint.reverse();
 const cell=Math.floor(x/300)+':'+Math.floor(z/300);
 if(footprint.some(([xx,zz])=>Math.floor(xx/300)+':'+Math.floor(zz/300)!==cell))return {reason:'cell-edge'};
 const quad=footprint.map(([xx,zz])=>[xx,y+dx*(xx-x)+dz*(zz-z),zz]),n=Math.hypot(dx,1,dz),normal=[-dx/n,1/n,-dz/n];
 const bounds=[Math.min(...quad.map(q=>q[0])),Math.min(...quad.map(q=>q[1])),Math.min(...quad.map(q=>q[2])),Math.max(...quad.map(q=>q[0])),Math.max(...quad.map(q=>q[1])),Math.max(...quad.map(q=>q[2]))];
 const hostId=source.parent.surface?.materialRow??source.parent.hostId??'ground.paver_concrete';
 return {descriptor:{id:source.id,pass:8,kind:'decal',bucket:'decals',collection:'decals',side:S.id,cell,
  bayId:source.bayId??source.parent.bayId,parentId:source.parent.id,parentCollection:source.collection,parentGroupId:source.parent.groupId??source.parent.id,
  groupId:source.id,source:source.source,probability:source.probability,materialRow:source.row,hostId,
  pose:{x,y,z,yaw:Math.atan2(-S.uz,S.ux)},scale:[1,1,1],normal,quad,footprint,bounds,
  surface:{y,normal,footprint,materialRow:hostId},bodyFootprint:{polygon:footprint,space:'world',minY:bounds[1],maxY:bounds[4]+.002}}};
}
function* rowStretchesSteps(state,S,row,cp){
 const P=polygon(row);if(!P)return [];
 const members=state.bikes.filter(b=>b.groupId&&b.groupId===row.groupId),polys=members.length?members.map(polygon).filter(Boolean):[P];
 if(members.length&&polys.length!==members.length)return [];
 const intervals=[];for(const p of polys){intervals.push({range:ranges(S,p),polygon:p});yield* cp();}yield* stableSortSteps(intervals,(a,b)=>a.range[0]-b.range[0],cp);
 const stretches=[];
 for(const {range:[a,b,l0,l1],polygon:P} of intervals){
  const prior=stretches.at(-1);
  if(prior&&a<=prior.b+.03&&Math.min(prior.l1,l1)-Math.max(prior.l0,l0)>.15){prior.b=Math.max(prior.b,b);prior.l0=Math.max(prior.l0,l0);prior.l1=Math.min(prior.l1,l1);prior.polys.push(P);}
  else stretches.push({a,b,l0,l1,polys:[P]});
 }
 return stretches;
}
function overlaps(A,B){
 if(A.bounds[3]<=B.bounds[0]||B.bounds[3]<=A.bounds[0]||A.bounds[5]<=B.bounds[2]||B.bounds[5]<=A.bounds[2]||Math.abs(A.pose.y-B.pose.y)>.015)return false;
 for(const P of [A.footprint,B.footprint])for(let i=0;i<P.length;i++){
  const a=P[i],b=P[(i+1)%P.length],axis=[b[1]-a[1],a[0]-b[0]];
  const ra=A.footprint.map(p=>p[0]*axis[0]+p[1]*axis[1]),rb=B.footprint.map(p=>p[0]*axis[0]+p[1]*axis[1]);
  if(Math.max(...ra)<=Math.min(...rb)+1e-7||Math.max(...rb)<=Math.min(...ra)+1e-7)return false;
 }
 return true;
}

export const decalsPass={id:8,name:'decals',run(state){return drain(decalsPass.steps(state));},*steps(state,cp=createCheckpoint()){
 const sources=[],sourceSkips=[],sides=new Map(state.input.sides.map(S=>[S.id,S])),usedSeats=new Set();
 const cells=state.visitCells?new Set(state.visitCells):null;
 const add=(parent,collection,row,source,probability,slot,more={})=>{
  if(!sides.has(parent.side))return;
  const id=parent.id+'/decal/'+source+'/'+slot;
  sources.push({id,parent,collection,row,source,probability,width:.65,depth:.5,...more});
 };
 for(const pole of yield* stableSortSteps(yield* filterSteps(state.items,p=>p.kind==='pole',cp),(a,b)=>compare(a.id,b.id),cp)){
  yield* cp();
  if(rng(pole.side,pole.id+':pole_base',8)()<.7)add(pole,'items','xd3_d_pole_base','pole_base',.7,'base',{width:.55,depth:.55});
 }
 for(const row of yield* stableSortSteps(yield* arraySteps(state.bikeRows,cp),(a,b)=>compare(a.id,b.id),cp)){
  yield* cp();
  const S=sides.get(row.side);if(!S)continue;
  const P=polygon(row);if(!P){sourceSkips.push({cell:row.cell,reason:'row-footprint-unavailable'});continue;}
  const stretches=yield* rowStretchesSteps(state,S,row,cp);
  if(!stretches.length)sourceSkips.push({cell:row.cell,reason:'row-members-unavailable'});
  for(const [index,stretch] of stretches.entries()){
   const count=Math.floor((stretch.b-stretch.a+1e-7)/4);
   for(let i=0;i<count;i++){
    const [x,z]=point(S,stretch.a+(i+.5)*(stretch.b-stretch.a)/count,(stretch.l0+stretch.l1)/2);
    add(row,'bikeRows','xd3_d_oil_drips','bike_oil',1,index+':'+i,{x,z,width:.5,depth:Math.min(.55,stretch.l1-stretch.l0-.04),limit:P,limits:stretch.polys});
   }
  }
 }
 for(const B of yield* stableSortSteps(yield* arraySteps(state.bays,cp),(a,b)=>compare(a.id,b.id),cp)){
  yield* cp();
  if(!active(state,B)){const C=state.choices[B.id];sourceSkips.push({cell:B.cell,reason:C?.overlays.includes('PARK_EDGE')&&!C.parkGate?'park-gate-unavailable':C?.hour===null?'clock-unavailable':'inactive-bay'});continue;}
  const C=state.choices[B.id],U=STREET_RULES.ground_uses[C.groundUse],S=sides.get(B.side);if(!S)continue;
  const table={...U.decals};
  // A shop's decal string is a reference to its authored use rule, not a new
  // probability or an alias to unrelated published artwork.
  const shopRow=STREET_SIGN_SYSTEM.shop_types[C.shopType]?.decal;
  if(shopRow&&!Object.hasOwn(table,shopRow))continue;
  const seats=yield* stableSortSteps(yield* filterSteps(state.seats,r=>r.bayId===B.id&&polygon(r),cp),(a,b)=>compare(a.id,b.id),cp);
  // An eligible seated source gets one authored trial, including when that
  // trial fails. The independent tea path must not give it another chance.
  if(Object.keys(table).length)for(const seat of seats)usedSeats.add(seat.groupId??seat.id);
  for(const [index,[row,p]] of Object.entries(table).entries()){
   if(rng(B.side,B.id+':ground:'+row,8)()>=p)continue;
   let parent=B,collection='bays',limit=null;
   if(row==='xd3_d_oil_drips'){
    // Workshop oil must also have a real admitted parking/work row.
    const actual=state.bikeRows.find(r=>r.bayId===B.id&&polygon(r));if(!actual)continue;
    parent=actual;collection='bikeRows';limit=polygon(actual);
   }else if(seats.length){parent=seats[0];collection='seats';limit=polygon(parent);}
   const P=poseOf(parent),depth=parent===B ? .55 : 0;
   add(parent,collection,row,'shop:'+C.groundUse,p,B.id+':'+index,{bayId:B.id,
    x:P.x+(parent===B?S.ux*(index-.5)*.7+B.normal[0]*depth:0),z:P.z+(parent===B?S.uz*(index-.5)*.7+B.normal[2]*depth:0),limit});
  }
  for(const overlay of C.overlays)for(const [index,[row,p]] of Object.entries(STREET_RULES.overlays[overlay].decals??{}).entries()){
   if(rng(B.side,B.id+':overlay:'+overlay+':'+row,8)()>=p)continue;
   add(B,'bays',row,'overlay:'+overlay,p,index,{x:B.pose.x+S.ux*(index-.5)*.8+B.normal[0]*1.2,z:B.pose.z+S.uz*(index-.5)*.8+B.normal[2]*1.2});
  }
 }
 for(const seat of yield* stableSortSteps(yield* arraySteps(state.seats,cp),(a,b)=>compare(a.id,b.id),cp)){
  yield* cp();
  if(usedSeats.has(seat.groupId??seat.id)||seat.quan!=='tra_da'||!polygon(seat)||state.hour===null)continue;
  usedSeats.add(seat.groupId??seat.id);
  const bay=state.input.bays.find(b=>b.id===seat.bayId);if(bay&&!active(state,bay))continue;
  const p=STREET_RULES.ground_uses.tea.decals.xd3_d_quan_spill;
  if(rng(seat.side,seat.id+':tea_spill',8)()<p)add(seat,'seats','xd3_d_quan_spill','seating:tea',p,'spill',{limit:polygon(seat)});
 }
 const stats={planned:0,sources:{},rejected:{}},bump=(o,k)=>{o[k]=(o[k]??0)+1;};
 // Evaluate against canonical parents first. No decision reads earlier worker
 // placements. Same-height overlap is avoided by a stable canonical winner.
 const candidates=[],failures=[...sourceSkips];
 for(const source of sources){
  yield* cp();const result=yield* patchSteps(state,sides.get(source.parent.side),source,cp);
  const p=poseOf(source.parent),cell=Math.floor(p.x/300)+':'+Math.floor(p.z/300);
  if(result.reason){failures.push({cell,reason:result.reason});continue;}
  candidates.push(result.descriptor);
 }
 for(const f of failures)if(!cells||cells.has(f.cell))bump(stats.rejected,f.reason);
 yield* stableSortSteps(candidates,(a,b)=>compare(a.id,b.id),cp);
 const byCell=new Map();for(const d of candidates){const rows=byCell.get(d.cell)??[];rows.push(d);byCell.set(d.cell,rows);}
 for(const d of candidates){
  yield* cp();if(cells&&!cells.has(d.cell))continue;
  if(state.decals.some(r=>r.id===d.id))continue;
  if(yield* someSteps(byCell.get(d.cell),other=>compare(other.id,d.id)<0&&overlaps(other,d),cp)){bump(stats.rejected,'surface-overlap');continue;}
  if(yield* reservePlacementSteps(state,d,cp)){stats.planned++;bump(stats.sources,d.source);}else bump(stats.rejected,'reservation');
 }
 state.stats.decals=stats;
}};

/** Parent selection is independent of child costs. Keep this finalizer at the
 * composition boundary; finishDressingPlan remains the sequence authority.
 * Child caps cannot remove a mandatory pole or an otherwise retained row. */
export function finishStreetDecalPlan(state,profile='T3'){return drain(finishStreetDecalPlanSteps(state,profile));}
export function* finishStreetDecalPlanSteps(state,profile='T3',cp=createCheckpoint()){
 const stop=profiles.indexOf(profile);if(stop<0)throw Error('Unknown profile '+profile);
 let allowed=state.decals,canonicalSeq=null,out;
 for(let i=0;i<=stop;i++){
  out=null;let parentPlan=yield* finishDressingPlanSteps({...state,decals:[]},profiles[i],cp);
  const ids=new Set();for(const k of collections)if(k!=='decals')for(const r of parentPlan[k]??[]){ids.add(r.id);yield* cp();}
  for(const r of parentPlan.input.bays){ids.add(r.id);yield* cp();}
  parentPlan=null;allowed=yield* filterSteps(allowed,d=>ids.has(d.parentId),cp);
  out=yield* finishDressingPlanSteps({...state,decals:allowed},profiles[i],cp);
  if(!canonicalSeq){canonicalSeq=new Map();for(const k of collections)for(const r of out[k]??[]){canonicalSeq.set(r.id,r.seq);yield* cp();}}
  allowed=out.decals;
 }
 // Copy the canonical T3 sequences emitted by finishDressingPlan; never create
 // a placement-order counter or renumber surviving child identities.
 const result={...out};
 for(const k of collections){result[k]=[];for(const r of out[k]){result[k].push({...r,seq:canonicalSeq.get(r.id)});yield* cp();}}
 return yield* freezeSteps(result,cp);
}
