// Pass 6 is an inactive, deterministic producer. Geometry belongs to parked_render.
import {prepareStreetInput} from './input.js';
import {reservePlacement} from './layout.js';
import {STREET_KIT, STREET_RULES} from './street_data.js';
import {rng, weighted, uniform} from './seed.js';
import {HAS_VIEW_EV, evDensity, EV_BIKE} from '../../viewev.js';

const RULE=STREET_KIT.bike_row, EPS=1e-7;
// props.js EV_BIKE_ROW is a measured reference density, not a second probability.
// Kept local to avoid importing the world/legacy props composition into a pure pass.
const EV_BIKE_ROW=.5, PEAK=1.3;
const compare=(a,b)=>a<b?-1:a>b?1:0;
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const known=x=>Number.isFinite(x)&&x>=0;
const cellAt=(x,z)=>Math.floor(x/300)+':'+Math.floor(z/300);
const finished=new WeakSet();

/** Enrich XB5b1 input without changing caller sides, evidence, callbacks or RB data.
 * Explicit evidence (including zero) wins over vb and an injected/real view query.
 * Call before createDressingState; a raw XB5b1 input remains a diagnosed fallback.
 */
export function prepareParkedInput(input={},ctx={}){
 const base=prepareStreetInput(input,ctx),raw=input.sides??input.SL?.sides??[];
 const originals=new Map(raw.map(S=>[S.id??`${S.ri}:${S.si}:${S.side}`,S]));
 const query=input.bikeDensity??ctx.bikeDensity??(HAS_VIEW_EV?((x,z)=>evDensity(x,z,EV_BIKE)):null);
 const evidence=new Map();
 const sides=base.sides.map(S=>{
  const original=originals.get(S.id),ev=S.ev.map((old,k)=>{
   const supplied=old&&!Array.isArray(old)?old.bikesPerM:null;
   let value=known(supplied)?supplied:original?.vb?.[k],source=known(supplied)?'supplied':'legacy-vb';
   if(!known(value)&&query){
    const t=S.off+(k+.5)*base.CELL,lat=S.xs.park??S.xs.curb+RULE.row_depth_m/2;
    value=query(S.ax+S.ux*t+S.nx*lat,S.az+S.uz*t+S.nz*lat,S,k);source='view-density';
   }
   const result=known(value)?{bikesPerM:value,source,legacy:old??null}:old;
   evidence.set(S.id+'|'+k,result);return result;
  });
  return {...S,ev};
 });
 const bays=base.bays.map(B=>({...B,evidence:evidence.get(B.side+'|'+B.streetSlot)??null}));
 const byBay=new Map(bays.map(B=>[B.id,B]));
 const frontages=base.frontages.map(F=>({...F,bays:F.bays.map(B=>byBay.get(B.id))}));
 const obstacles=(input.parkedObstacles??ctx.parkedObstacles??[]).map(o=>{
  if(!['pole','tree','umbrella'].includes(o.kind)||!['x','z','radius'].every(k=>Number.isFinite(o[k]))||o.radius<0)throw Error('Invalid parked obstacle');
  return {id:String(o.id),kind:o.kind,x:o.x,z:o.z,radius:o.radius};
 }).sort((a,b)=>compare(a.id,b.id));
 return Object.freeze({...base,sides:freeze(sides),bays:freeze(bays),frontages:freeze(frontages),parkedObstacles:freeze(obstacles)});
}

function density(B,S,hour){
 const C=B.choice,U=STREET_RULES.ground_uses[C.groundUse];
 const evidencePerM=known(B.evidence?.bikesPerM)?B.evidence.bikesPerM:null;
 const coverage=evidencePerM===null?null:evidencePerM/EV_BIKE_ROW;
 const night=hour!==null&&(hour>=22||hour<5);
 const nightFactor=night&&C.groundUse!=='drink_night'&&C.hourCurve!=='always'?.15:1;
 let activity=hour===null?0:C.hourFactor??0;
 if(C.groundUse==='residential')activity=hour!==null&&hour>=7&&hour<22?1-STREET_RULES.hours.residential[Math.floor(hour)]:0;
 const sourcePerM=STREET_RULES.bikes_per_m[S.c.toUpperCase()]*U.bikes*(C.multipliers.bikes??1);
 // Measured density already includes the use/family/overlay at the observation site.
 const reference=evidencePerM===null?sourcePerM:EV_BIKE_ROW*coverage;
 return {bayId:B.id,cell:B.cell,evidencePerM,coverage,sourcePerM,activity,nightFactor,
  perM:Math.min(PEAK,Math.max(0,reference*activity*nightFactor)),source:evidencePerM===null?'source-fallback':B.evidence.source??'supplied'};
}
function pitch(r){
 const {min:a,mode:c,max:b}=RULE.pitch_m,u=r(),f=(c-a)/(b-a);
 return u<f?a+Math.sqrt(u*(b-a)*(c-a)):b-Math.sqrt((1-u)*(b-a)*(b-c));
}
function rectangle(pose){
 const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
 return [[-.3,-.95],[.3,-.95],[.3,.95],[-.3,.95]].map(([x,z])=>[pose.x+x*c+z*s,pose.z-x*s+z*c]);
}
function overlap(A,B){
 for(const P of [A,B])for(let i=0;i<P.length;i++){
  const a=P[i],b=P[(i+1)%P.length],nx=a[1]-b[1],nz=b[0]-a[0];
  const ap=A.map(p=>p[0]*nx+p[1]*nz),bp=B.map(p=>p[0]*nx+p[1]*nz);
  if(Math.max(...ap)<=Math.min(...bp)+EPS||Math.max(...bp)<=Math.min(...ap)+EPS)return false;
 }
 return true;
}
function distanceToPolygon(x,z,P){
 let result=Infinity,inside=true,sign=0;
 for(let i=0;i<P.length;i++){
  const a=P[i],b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],cross=dx*(z-a[1])-dz*(x-a[0]);
  if(Math.abs(cross)>EPS){if(sign&&Math.sign(cross)!==sign)inside=false;sign=Math.sign(cross);}
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
  result=Math.min(result,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz));
 }
 return inside?0:result;
}
function probe(state,candidate){
 const trial={input:state.input,signDescriptors:state.signDescriptors};
 const ok=reservePlacement(trial,{...candidate,groupId:undefined});
 return ok?null:trial.rejections[0]?.reason??'geometry';
}
function rowSummary(id,members,meta){
 const P=members.flatMap(b=>b.footprint),xs=P.map(p=>p[0]),zs=P.map(p=>p[1]),ys=members.map(b=>b.pose.y);
 const bounds=[Math.min(...xs),Math.min(...ys),Math.min(...zs),Math.max(...xs),Math.max(...ys)+1.5,Math.max(...zs)];
 // Row metadata is not a second vehicle. Shared trim charges each member exactly once.
 return freeze({id,pass:6,kind:'bikeRow',bucket:'bikes_mid',count:0,groupId:id,cell:members[0].cell,side:members[0].side,
  pose:{x:(bounds[0]+bounds[3])/2,y:bounds[1],z:(bounds[2]+bounds[5])/2,yaw:meta.yaw},scale:[1,1,1],
  memberIds:members.map(b=>b.id).sort(compare),memberFootprints:members.map(b=>({id:b.id,polygon:b.footprint})),bounds,
  memberCount:members.length,depth:RULE.row_depth_m,gapAfter:meta.gap,gapEvery:meta.size,angle:meta.angle});
}

export const parkedPass={id:6,name:'bikes',run(state){
 if(finished.has(state))throw Error('Pass 6 already ran on this state');finished.add(state);
 const input=state.input,selected=state.parkedCells?new Set(state.parkedCells):null;
 const sides=new Map(input.sides.map(S=>[S.id,S])),rows=new Map(),groups=new Map();
 const stats={fallbackCells:0,evidenceCells:0,zeroCells:0,clockMissing:input.hour===null?1:0,densities:[],rejected:{},candidates:0,placed:0,rows:0};
 const counted=new Set(),reject=key=>{stats.rejected[key]=(stats.rejected[key]??0)+1;};
 const priorBounds=(state.occupancy??[]).flatMap(o=>o.bounds);
 const obstacles=[...(input.parkedObstacles??[])];
 for(const p of [...(input.poleI??[]),...(input.poleLampI??[]),...(input.trafoI??[])])if(Number.isFinite(p.x)&&Number.isFinite(p.z))obstacles.push({kind:'pole',x:p.x,z:p.z,radius:p.radius??.18});
 // Pass 1's twin shafts have real canonical discs, separate from their centre anchor.
 for(const p of state.colliders??[])if(['x','z','r'].every(k=>Number.isFinite(p[k])))obstacles.push({kind:'pole',x:p.x,z:p.z,radius:p.r});
 // These are the prior canonical reservations, snapshotted before any bikes exist.
 for(const o of state.occupancy??[]){
  const item=state.items.find(i=>i.id===o.id);
  if(item?.pass===1||item?.kind==='umbrella')for(const b of o.bounds)obstacles.push({kind:item.pass===1?'pole':'umbrella',x:(b[0]+b[3])/2,z:(b[2]+b[5])/2,radius:Math.hypot(b[3]-b[0],b[5]-b[2])/2});
 }
 const bySide=new Map();
 for(const B of state.bays){
  if(!bySide.has(B.side))bySide.set(B.side,[]);bySide.get(B.side).push(B);
 }
 for(const [side,bays0] of [...bySide].sort(([a],[b])=>compare(a,b))){
  const S=sides.get(side),bays=[...bays0].sort((a,b)=>a.along-b.along||compare(a.id,b.id));
  const densities=new Map(),targets=new Map();let carry=0;
  for(const B of bays){
   const D=density(B,S,input.hour);densities.set(B.id,D);
   const demand=B.width*D.perM+carry,target=Math.floor(demand+EPS);carry=demand-target;targets.set(B.id,target);
   // One canonical bay owns each evidence-slot counter even if the slot's bays
   // straddle two cells. Every shard sees that owner before filtering output.
   const key=side+'|'+B.streetSlot,ownsEvidence=!counted.has(key);counted.add(key);
   if(!selected||selected.has(B.cell)){
    stats.densities.push(D);if(ownsEvidence){if(D.evidencePerM===null)stats.fallbackCells++;else{stats.evidenceCells++;if(D.evidencePerM===0)stats.zeroCells++;}}
   }
  }
  let slot=0,rowNo=0,runLeft=0,facing=true,meta=null,t=bays[0].along-bays[0].width/2+1;
  let previous=[],inRow=0,used=new Map(),lastCell=null,lastEnd=null,lastAlong=null,pendingGap=null;
  const end=Math.max(...bays.map(B=>B.along+B.width/2))-1;
  while(t<=end+EPS){
   const r=rng(side,'bike-slot:'+slot,6),step=pitch(r);
   let B=bays.find(B=>t>=B.along-B.width/2&&t<B.along+B.width/2);
   const currentSlot=slot++;
   if(!B){t+=step;continue;}
   let C=B.choice,D=densities.get(B.id),active=!selected||selected.has(B.cell);
   if(!meta||lastCell!==B.cell||inRow>=meta.size||(lastAlong!==null&&t-lastAlong>RULE.gaps.gap_m[1]+RULE.pitch_m.max)){
    if(meta&&inRow>=meta.size&&lastCell===B.cell)pendingGap={end:lastEnd,gap:meta.gap};
    const rr=rng(side,'row:'+rowNo++,6),angle=+weighted(rr,Object.fromEntries(RULE.angle_to_kerb_deg.values));
    meta={id:`${side}/bikes/${B.cell}/${String(currentSlot).padStart(5,'0')}`,size:Math.floor(uniform(rr,[RULE.gaps.every_n[0],RULE.gaps.every_n[1]+1])),gap:uniform(rr,RULE.gaps.gap_m),angle,
     yaw:Math.atan2(S.nx,S.nz)+(90-angle)*Math.PI/180};
    inRow=0;previous=[];lastCell=B.cell;runLeft=0;
   }
   if(runLeft<=0){runLeft=4+Math.floor(r()*9);facing=r()<RULE.facing.toward_facade;}
   const jitter=(r()*2-1)*RULE.yaw_jitter_deg*Math.PI/180,yaw=meta.yaw+(facing?0:Math.PI)+jitter;
   if(pendingGap){
    const alongHalf=.95*Math.abs(Math.sin(yaw)*S.ux+Math.cos(yaw)*S.uz)+.3*Math.abs(Math.cos(yaw)*S.ux-Math.sin(yaw)*S.uz);
    t=pendingGap.end+pendingGap.gap+alongHalf;pendingGap=null;
    B=bays.find(B=>t>=B.along-B.width/2&&t<B.along+B.width/2);
    if(!B){t+=step;continue;}if(B.cell!==lastCell){meta=null;continue;}
    C=B.choice;D=densities.get(B.id);active=!selected||selected.has(B.cell);
   }
   const jitterLat=(r()*2-1)*RULE.lateral_jitter_m;
   const open=!!C.shopType&&(C.hourFactor??0)>0;
   const lane=['p','s','t'].includes(S.c)?S.xs.curb+.7+S.walkWidth:S.xs.curb;
   const wallLat=(B.pose.x-S.ax)*S.nx+(B.pose.z-S.az)*S.nz;
   const high=open?(S.xs.curb+wallLat)/2:['h','w'].includes(S.c)?Math.min(wallLat,S.xs.fac-S.walkWidth):wallLat;
   const direction=Math.abs(Math.sin(yaw)*S.nx+Math.cos(yaw)*S.nz),cross=Math.abs(Math.cos(yaw)*S.nx-Math.sin(yaw)*S.nz);
   const half=.95*direction+.3*cross;
   const spill=STREET_RULES.ground_uses[C.groundUse].spill_depth_m;
   const preferKerb=(spill[0]+spill[1])/2<RULE.row_depth_m;
   const lat=(preferKerb?lane+half+RULE.lateral_jitter_m+.01:high-half-RULE.lateral_jitter_m-.01)+jitterLat;
   const pose={x:S.ax+S.ux*t+S.nx*lat,y:0,z:S.az+S.uz*t+S.nz*lat,yaw};
   pose.y=input.groundY(pose.x,pose.z);
   const P=rectangle(pose),id=B.id+'/bike/'+String(currentSlot).padStart(5,'0');
   const ar=rng(side,'appearance:'+currentSlot,6);
   const appearance={paintSeed:Math.floor(ar()*0x1000000),optionSeed:Math.floor(ar()*256),
    helmetOnMirror:ar()<RULE.extras.helmet_on_mirror,helmetOnSeat:ar()<RULE.extras.helmet_on_seat,
    raincoat:ar()<RULE.extras.raincoat_on_seat_when_wet&&!!(input.weather?.wet||input.weather?.rain>0),
    cover:ar()<RULE.extras.cover_cloth_night&&input.hour!==null&&(input.hour>=22||input.hour<5)};
   const candidate={id,pass:6,kind:'bike',collection:'bikes',groupId:meta.id,rowId:meta.id,side,cell:B.cell,bayId:B.id,
    pose,scale:[1,1,1],body:{min:[-.3,0,-.95],max:[.3,1.5,.95]},footprint:P,
    type:weighted(rng(side,'type:'+currentSlot,6),RULE.type_mix),appearance,pitch:step,angle:meta.angle,yawJitter:jitter,lateralJitter:jitterLat,
    facing:facing?'facade':'kerb',densityPerM:D.perM,groundUse:C.groundUse};
   const along=t;t+=step;
   if(!B.eligible||S.fore?.[B.streetSlot]||D.perM<=0||(used.get(B.id)??0)>=targets.get(B.id))continue;
   if(active)stats.candidates++;
   let reason=null;
   // Villas dress only their authored gate. A centre inside the gate is not
   // enough: the entire rotated body must stay inside that bay's width.
   if(B.family==='french_villa'&&(!C.gate||P.some(([x,z])=>Math.abs((x-S.ax)*S.ux+(z-S.az)*S.uz-B.along)>B.width/2+EPS)))reason='villa-gate-only';
   else if(high-lane<2*(half+RULE.lateral_jitter_m+.01)||lat-half<lane||lat+half>high)reason='row-depth';
   else if(P.some(([x,z])=>cellAt(x,z)!==B.cell))reason='cell-boundary';
   else if(previous.some(A=>overlap(A,P)))reason='member-spacing';
   else {
    const along=P.map(([x,z])=>(x-S.ax)*S.ux+(z-S.az)*S.uz),a0=Math.min(...along),a1=Math.max(...along);
    if(bays.some(b=>densities.get(b.id).evidencePerM===0&&a1>b.along-b.width/2+EPS&&a0<b.along+b.width/2-EPS))reason='known-zero-neighbour';
    const xs=P.map(p=>p[0]),zs=P.map(p=>p[1]),lo=[Math.min(...xs),pose.y,Math.min(...zs)],hi=[Math.max(...xs),pose.y+1.5,Math.max(...zs)];
    if(priorBounds.some(b=>lo.every((v,i)=>v<b[i+3]-EPS&&hi[i]>b[i]+EPS)))reason='prior-occupancy';
   }
   if(!reason)for(const o of obstacles){
    const clearance=o.kind==='pole'?RULE.gaps.at_pole:o.kind==='tree'?RULE.gaps.at_tree:0;
    if(distanceToPolygon(o.x,o.z,P)<o.radius+clearance-EPS){reason=o.kind+'-clearance';break;}
   }
   reason??=probe(state,candidate);
   if(reason){if(active)reject(reason);continue;}
   previous.push(P);lastAlong=along;lastEnd=Math.max(...P.map(([x,z])=>(x-S.ax)*S.ux+(z-S.az)*S.uz));used.set(B.id,(used.get(B.id)??0)+1);inRow++;runLeft--;
   if(active){reservePlacement(state,candidate);groups.set(meta.id,meta);}
  }
 }
 // Private occupancy resolves complete row groups, independent of visiting order.
 for(const bike of state.bikes.filter(b=>b.pass===6)){
  if(!rows.has(bike.rowId))rows.set(bike.rowId,[]);rows.get(bike.rowId).push(bike);
 }
 for(const [id,members] of [...rows].sort(([a],[b])=>compare(a,b)))state.bikeRows.push(rowSummary(id,members,groups.get(id)));
 stats.placed=state.bikes.filter(b=>b.pass===6).length;stats.rows=rows.size;
 stats.densities.sort((a,b)=>compare(a.bayId,b.bayId));state.stats.parked=stats;
}};
