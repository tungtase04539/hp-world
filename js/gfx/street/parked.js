import {createCheckpoint,drain,stableSortSteps,arraySteps,filterSteps,mapSteps,freezeSteps} from './slices.js';
// Pass 6 is inactive until composition. All distances are metres; no vehicle simulation.
import {STREET_KIT,STREET_RULES} from './street_data.js';
import {prepareStreetInputSteps} from './input.js';
import {reservePlacementSteps} from './layout.js';
import {rng,weighted} from './seed.js';
import {evDensity,EV_BIKE} from '../../viewev.js';

const ROW=STREET_KIT.bike_row,DEG=Math.PI/180,EPS=1e-7;
// props.js EV_BIKE_ROW, not a multiplier on every authored density. At T activity
// .45, 1.1*.45=.495/m, the measured .5/m reference. Zero is evidence, not absence.
export const PARKED_CALIBRATION=.5;
// Both adapters fit their actual riderless vertices (including lean/accessories)
// inside this envelope. The planner transforms these same bounds, not just centres.
export const PARKED_ENVELOPE=Object.freeze({width:.66,depth:ROW.row_depth_m,height:1.5});
const compare=(a,b)=>a<b?-1:a>b?1:0;
const known=x=>Number.isFinite(x)&&x>=0;
const cellAt=(x,z)=>Math.floor(x/300)+':'+Math.floor(z/300);
const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));

/** Attach measured per-slot densities before createDressingState when available.
 * Supplied vb/bikeDensity wins; densityAt returns -1 when unobserved. Existing
 * normalized input is copied, never thawed. The default reads the existing core
 * view evidence, not ordinal PROPS_EVIDENCE levels as if they were densities. */
export function prepareParkedInput(input,options={}){return drain(prepareParkedInputSteps(input,options));}
export function* prepareParkedInputSteps(input,options={},cp=createCheckpoint()){
 if(input?.parkedEvidenceVersion===1&&!Object.hasOwn(options,'densityAt'))return input;
 const base=yield* prepareStreetInputSteps(input,{},cp),source=input.sides??input.SL?.sides??base.sides;
 const originals=new Map(yield* mapSteps(source,S=>[S.id??`${S.ri}:${S.si}:${S.side}`,S],cp));
 const densityAt=options.densityAt??((x,z)=>evDensity(x,z,EV_BIKE));
 if(typeof densityAt!=='function')throw TypeError('Parked densityAt must be callable');
 const sides=[];for(const S of base.sides){
  yield* cp();
  const old=originals.get(S.id),bikeDensity=[],bikeEvidence=[];
  for(let k=0;k<S.n;k++){
   const supplied=old?.bikeDensity?.[k]??old?.vb?.[k];
   const t=S.off+(k+.5)*base.CELL,lat=S.xs.park??S.xs.curb+.35;
   const measured=known(supplied)?supplied:densityAt(S.ax+S.ux*t+S.nx*lat,S.az+S.uz*t+S.nz*lat,S,k);
   const zero=Array.isArray(S.ev[k])&&S.ev[k][2]===0;
   bikeDensity.push(zero?0:known(measured)?measured:-1);
   bikeEvidence.push(zero?'ordinal-zero':known(measured)?'measured':'fallback');yield* cp();
  }
  sides.push(yield* freezeSteps({...S,bikeDensity,bikeEvidence},cp));
 }
 const byId=new Map(yield* mapSteps(sides,S=>[S.id,S],cp));
 const bays=[];for(const B of base.bays)bays.push(yield* freezeSteps({...B,bikeDensityPerM:byId.get(B.side).bikeDensity[B.streetSlot]},cp));
 const extras={};for(const key of ['trees','parkedBlockers'])if(input[key])extras[key]=yield* freezeSteps(copy(input[key]),cp);
 return Object.freeze({...base,...extras,sides:yield* freezeSteps(sides,cp),bays:yield* freezeSteps(bays,cp),parkedEvidenceVersion:1});
}

function density(B,S,hour){
 const C=B.choice,U=STREET_RULES.ground_uses[C.groundUse],residential=C.groundUse==='residential';
 const curve=residential?'residential':C.hourCurve;
 const value=hour===null?0:STREET_RULES.hours[curve]?.[Math.floor(hour)]??0;
 const hourFactor=residential?(hour>=7&&hour<22?1-value:0):value;
 const night=hour!==null&&(hour<5||hour>=22),nightFactor=night&&C.groundUse!=='drink_night'&&curve!=='always'?.15:1;
 const evidence=S.bikeDensity[B.streetSlot],evidenceFactor=known(evidence)?evidence/PARKED_CALIBRATION:1;
 const source=STREET_RULES.bikes_per_m[S.c.toUpperCase()],use=U.bikes,overlayFamily=C.multipliers.bikes??1;
 return {bayId:B.id,side:S.id,slot:B.streetSlot,cell:B.cell,source,use,overlayFamily,curve,hourFactor,nightFactor,
  calibration:PARKED_CALIBRATION,evidencePerM:known(evidence)?evidence:null,evidenceFactor,
  density:Math.min(1.3,source*use*overlayFamily*hourFactor*nightFactor*evidenceFactor)};
}
function triangular(r){const {min:a,mode:c,max:b}=ROW.pitch_m,u=r(),split=(c-a)/(b-a);return u<split?a+Math.sqrt(u*(b-a)*(c-a)):b-Math.sqrt((1-u)*(b-a)*(b-c));}
function footprint(pose){
 const w=PARKED_ENVELOPE.width/2,d=PARKED_ENVELOPE.depth/2,c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
 return [[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,z])=>[pose.x+x*c+z*s,pose.z-x*s+z*c]);
}
function disjoint(A,B){
 for(const P of [A,B])for(let i=0;i<P.length;i++){
  const a=P[i],b=P[(i+1)%P.length],nx=b[1]-a[1],nz=a[0]-b[0];
  const pa=A.map(p=>p[0]*nx+p[1]*nz),pb=B.map(p=>p[0]*nx+p[1]*nz);
  if(Math.max(...pa)<=Math.min(...pb)+EPS||Math.max(...pb)<=Math.min(...pa)+EPS)return true;
 }return false;
}
function discDistance(P,x,z){
 let sign=0,inside=true,best=Infinity;
 for(let i=0;i<P.length;i++){
  const a=P[i],b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],cross=dx*(z-a[1])-dz*(x-a[0]);
  if(Math.abs(cross)>EPS){const s=Math.sign(cross);if(sign&&sign!==s)inside=false;sign=s;}
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
  best=Math.min(best,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz));
 }return inside?0:best;
}
function* canonicalBlockersSteps(state,cp){
 const input=state.input,discs=[],boxes=[];
 for(const p of [...input.poleI,...input.poleLampI,...input.trafoI,...state.anchors,...state.items.filter(r=>r.kind==='pole')]){
  yield* cp();if(Number.isFinite(p.x)&&Number.isFinite(p.z)){
   if(p.kind===2||p.item==='pole_twin_trafo'){
    const S=typeof p.S==='object'?p.S:input.sides.find(s=>s.id===p.side);
    if(S)for(const sign of [-1,1])discs.push({x:p.x+sign*1.1*S.ux,z:p.z+sign*1.1*S.uz,r:.22,gap:ROW.gaps.at_pole});
   }else discs.push({x:p.x,z:p.z,r:p.r??.18,gap:ROW.gaps.at_pole});
  }
 }
 for(const [rows,tree] of [[input.trees??[],true],[input.parkedBlockers??[],false]])for(const p of rows)if(Number.isFinite(p.x)&&Number.isFinite(p.z))discs.push({x:p.x,z:p.z,r:p.r??.25,gap:tree||p.kind==='tree'?ROW.gaps.at_tree:0});
 // Snapshot previous canonical reservations only. No neighbour reads of newly
 // placed bikes, and no imports of the future kerb/seating producers.
 for(const p of state.privateOccupancy.values())if(!state.bikes.some(b=>b.id===p.id))for(const b of p.bounds){boxes.push(b);yield* cp();}
 return {discs,boxes};
}
function* safeSteps(state,B,S,P,blockers,lo,hi,openShop,cp){
 const I=state.input,ys=P.map(([x,z])=>I.groundY(x,z));if(!ys.every(Number.isFinite))return 'surface';
 const minX=Math.min(...P.map(p=>p[0])),maxX=Math.max(...P.map(p=>p[0])),minZ=Math.min(...P.map(p=>p[1])),maxZ=Math.max(...P.map(p=>p[1]));
 for(const [x,z] of P){
  const along=(x-S.ax)*S.ux+(z-S.az)*S.uz,lat=(x-S.ax)*S.nx+(z-S.az)*S.nz;
  if(along<lo-EPS||along>hi+EPS)return 'bay-end';
  if(cellAt(x,z)!==B.cell)return 'cell-edge';
  if(lat>S.xs.fac-.02||lat<S.xs.curb+.02)return 'sidewalk';
  if(openShop&&lat>(S.xs.curb+S.xs.fac)/2+EPS)return 'open-shop-half';
 }
 for(const p of blockers.discs){const hit=discDistance(P,p.x,p.z)<p.r+p.gap-EPS;yield* cp();if(hit)return p.gap===ROW.gaps.at_tree?'tree-gap':'pole-gap';}
 for(const b of blockers.boxes){const hit=minX<b[3]-EPS&&maxX>b[0]+EPS&&minZ<b[5]-EPS&&maxZ>b[2]+EPS&&Math.min(...ys)<b[4]&&Math.max(...ys)+PARKED_ENVELOPE.height>b[1];yield* cp();if(hit)return 'prior-occupancy';}
 const nx=Math.max(1,Math.ceil((maxX-minX)/.2)),nz=Math.max(1,Math.ceil((maxZ-minZ)/.2));
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
  yield* cp();const x=minX+(maxX-minX)*i/nx,z=minZ+(maxZ-minZ)*j/nz;
  if(I.onCarriage(x,z)||I.inBuilding(x,z)||!I.clearDisc(x,z,0))return 'body';
  if(I.nearPano(x,z,3))return 'pano';if(I.obstHit(x,z,.1))return 'obstacle';
  for(const door of I.nearDoors(x,z,.1))if(!door.isShop){
   yield* cp();
   const dx=x-door.x,dz=z-door.z,n=door.normal,along=dx*n[2]-dz*n[0],lat=dx*n[0]+dz*n[2];
   if(Math.abs(along)<Math.max(1.2,door.width)/2-EPS&&lat>-.3&&lat<door.depth+EPS)return 'non-shop-door';
  }
  for(const side of I.nearSides(x,z,1)){
   yield* cp();
   const along=(x-side.ax)*side.ux+(z-side.az)*side.uz,lat=(x-side.ax)*side.nx+(z-side.az)*side.nz;
   if(along<0||along>side.L||lat>side.xs.fac||lat<side.xs.curb)continue;
   const kerb=side.xs.curb+.7,lane=side.walkWidth??0;
   if(['p','s','t'].includes(side.c)&&lat>kerb-EPS&&lat<kerb+lane+EPS)return 'walk-lane';
   if(side.c==='r'&&((along%10)+10)%10<.8-EPS)return 'residential-gap';
   if(['h','w'].includes(side.c)&&lat>side.xs.fac-lane-EPS)return 'alley-walk-lane';
  }
 }
 return null;
}
function bands(S,B){
 const openShop=!!B.choice.shopType&&B.choice.hourFactor>0;
 const max=openShop?(S.xs.curb+S.xs.fac)/2:S.xs.fac-.05;
 const min=['p','s','t'].includes(S.c)?S.xs.curb+.7+S.walkWidth:S.xs.curb+.05;
 const hi=['h','w'].includes(S.c)?Math.min(max,S.xs.fac-S.walkWidth):max;
 return {min,max:hi,openShop};
}
function* blocksSteps(state,bySide,stats,cp){
 const out=[];let block=null;
 for(const B of yield* stableSortSteps(yield* arraySteps(state.bays,cp),(a,b)=>compare(a.side,b.side)||a.along-b.along||compare(a.id,b.id),cp)){
  yield* cp();
  const S=bySide.get(B.side),d=density(B,S,state.input.hour),key=B.side+':'+B.streetSlot;
  stats.densities.push(d);
  if(!stats.seen.has(key)){
   stats.seen.add(key);if(d.evidencePerM===null)stats.fallbackCells++;else stats.evidenceCells++;
   if(d.evidencePerM===0)stats.knownZeroCells++;
  }
  const band=bands(S,B),lo=Math.max(0,B.along-B.width/2),hi=Math.min(S.L,B.along+B.width/2);
  if(!B.eligible||d.density<=0||B.choice.gateOnly&&!B.choice.gate||B.family==='pagoda'||S.fore?.[B.streetSlot]){block=null;continue;}
  const match=block&&block.side===S.id&&block.cell===B.cell&&Math.abs(block.hi-lo)<EPS&&block.use===B.choice.groundUse&&block.openShop===band.openShop;
  if(match){block.hi=hi;block.bays.push({B,d,lo,hi});block.want+=B.width*d.density;}
  else {block={id:B.id,side:S.id,cell:B.cell,S,lo,hi,use:B.choice.groundUse,...band,bays:[{B,d,lo,hi}],want:B.width*d.density};out.push(block);}
 }
 return out;
}

export const parkedPass={id:6,name:'bikes',run(state){return drain(parkedPass.steps(state));},*steps(state,cp=createCheckpoint()){
 state.input=yield* prepareParkedInputSteps(state.input,{},cp);
 const input=state.input,bySide=new Map(yield* mapSteps(input.sides,S=>[S.id,S],cp));
 const stats={evidenceCells:0,knownZeroCells:0,fallbackCells:0,clockUnavailable:input.hour===null?1:0,densities:[],rejected:{},requested:0,placed:0,rows:0,seen:new Set()};
 const note=key=>{stats.rejected[key]=(stats.rejected[key]||0)+1;};
 const blockers=yield* canonicalBlockersSteps(state,cp),proposedRows=[];
 for(const block of yield* blocksSteps(state,bySide,stats,cp)){
  yield* cp();
  const S=block.S,r=rng(S.id,block.id+':row',6),groupId=block.id+'/parked',angle=Number(weighted(r,Object.fromEntries(ROW.angle_to_kerb_deg.values)));
  const gapEvery=Math.floor(ROW.gaps.every_n[0]+r()*(ROW.gaps.every_n[1]-ROW.gaps.every_n[0]+1));
  const gapAfter=ROW.gaps.gap_m[0]+r()*(ROW.gaps.gap_m[1]-ROW.gaps.gap_m[0]);
  let want=Math.floor(block.want),along=block.lo+.03,edge=true,attempt=0,runLeft=0,facing=true,runLength=0,currentRow=null,previous=null;
  const limit=Math.min(2048,Math.ceil((block.hi-block.lo)/ROW.pitch_m.min)+2);
  stats.requested+=want;
  while(want>0&&attempt<limit&&along<block.hi){
   yield* cp();
   const slot=attempt++,br=rng(S.id,block.id+':member:'+slot,6),pitch=triangular(br);
   const yawJitter=(br()*2-1)*ROW.yaw_jitter_deg*DEG,lateralJitter=(br()*2-1)*ROW.lateral_jitter_m;
   if(runLeft===0){runLength=4+Math.floor(r()*9);runLeft=runLength;facing=r()<ROW.facing.toward_facade;}
   const yaw=Math.atan2(S.nx,S.nz)+(90-angle)*DEG+(facing?0:Math.PI)+yawJitter;
   const extent=(Math.abs(Math.sin(yaw)*S.ux+Math.cos(yaw)*S.uz)*ROW.row_depth_m+Math.abs(Math.cos(yaw)*S.ux-Math.sin(yaw)*S.uz)*PARKED_ENVELOPE.width)/2;
   const centre=along+(edge?extent:0);
   if(centre+extent>block.hi-EPS)break;
   const bay=block.bays.find(v=>centre>=v.lo&&centre<v.hi)??block.bays.at(-1),B=bay.B;
   const lat=(block.min+block.max)/2+lateralJitter;
   const pose={x:S.ax+S.ux*centre+S.nx*lat,z:S.az+S.uz*centre+S.nz*lat,yaw};pose.y=input.groundY(pose.x,pose.z);
   const P=footprint(pose),reason=yield* safeSteps(state,B,S,P,blockers,block.lo,block.hi,block.openShop,cp);
   along=centre+pitch;edge=false;
   // The triangular source is proposed pitch; measured width at 60/75 degrees
   // can require more. Reject overlap instead of shrinking the physical bike.
   if(reason){note(reason);continue;}
   if(previous&&!disjoint(P,previous)){note('member-overlap');continue;}
   if(!currentRow){currentRow={id:groupId+'/row'+String(slot).padStart(4,'0'),kind:'bikeRow',pass:6,renderRole:'bike_row',bucket:'bikes_mid',collection:'bikeRows',groupId,cell:B.cell,side:S.id,bayId:B.id,count:0,pose:{...pose},members:[],memberFootprints:[],gapEvery,gapAfter,angle,facingRuns:[],depth:ROW.row_depth_m};proposedRows.push(currentRow);}
   const type=weighted(br,ROW.type_mix),seed=Math.floor(br()*256),paintToken=Math.floor(br()*0x100000000);
   const wet=(input.weather?.wet??input.weather?.rain??0)>0,night=input.hour!==null&&(input.hour>=22||input.hour<5);
   const extras={helmetMirror:br()<ROW.extras.helmet_on_mirror,helmetSeat:br()<ROW.extras.helmet_on_seat,raincoat:wet&&br()<ROW.extras.raincoat_on_seat_when_wet,cover:night&&br()<ROW.extras.cover_cloth_night};
   const id=groupId+'/bike'+String(slot).padStart(4,'0'),candidate={id,pass:6,kind:'bike',renderRole:'parked_bike',collection:'bikes',bucket:'bikes_mid',groupId,rowId:currentRow.id,side:S.id,cell:B.cell,bayId:B.id,count:1,pose,scale:[1,1,1],
    body:{min:[-PARKED_ENVELOPE.width/2,0,-ROW.row_depth_m/2],max:[PARKED_ENVELOPE.width/2,PARKED_ENVELOPE.height,ROW.row_depth_m/2]},footprint:P,type,paintToken,seed,extras,pitch,angle,yawJitter,lateralJitter,openShop:block.openShop,facing:facing?'facade':'kerb',facingRunLength:runLength,lean:ROW.extras.kickstand_side_lean_deg*DEG};
   if(!(yield* reservePlacementSteps(state,candidate,cp))){note('reservation');continue;}
   currentRow.members.push(id);currentRow.memberFootprints.push({id,footprint:P});
   if(runLeft===runLength)currentRow.facingRuns.push({first:id,requested:runLength,facing:candidate.facing});
   previous=P;runLeft--;want--;stats.placed++;
   if(currentRow.members.length===gapEvery){along=centre+extent+gapAfter;edge=true;currentRow=null;previous=null;}
  }
 }
 // Geometry-valid reservations may lose to canonical prior groups. Metadata is
 // published only for actual accepted members, and has zero trim cost.
 const accepted=new Set(yield* mapSteps(state.bikes,b=>b.id,cp));
 for(const row of proposedRows){
  yield* cp();
  row.members=yield* stableSortSteps(yield* filterSteps(row.members,id=>accepted.has(id),cp),compare,cp);
  row.memberFootprints=yield* stableSortSteps(yield* filterSteps(row.memberFootprints,b=>accepted.has(b.id),cp),(a,b)=>compare(a.id,b.id),cp);
  if(row.members.length)state.bikeRows.push(yield* freezeSteps(row,cp));
 }
 stats.placed=state.bikes.length;stats.rows=state.bikeRows.length;delete stats.seen;
 state.stats.parked=stats;
}};
