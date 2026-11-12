// Inactive, pure street ABI. World X/Z and dimensions are metres; yaw is radians.
import {rbData, rbGrid} from '../../rbdata.js';
import {STYLE, EDGE, infoUse, edgeNormal, signedArea} from '../../buildings_data.js';
import {loadPlanTable, recordFromPlan} from '../kits/plan.js';
import corePlan from '../kits/plan_core_data.js';
import {stableId} from '../kits/signature.js';
import {ROADS_DT, TREES, LM} from '../../mapdata.js';
import {groundHeightNoDeck, riverFactor, isWater, ELEVATED_RI} from '../../terrain.js';
import {PANO_CAM} from '../../panoclear.js';
import {clearDisc, clearanceReady, CLEAR} from '../../clearance.js';
import {curbLine, facadeLine, sidewalkW, parkingLine} from '../../xsection.js';
import {STREET_RULES} from './street_data.js';
import {sideId} from './seed.js';
import {createCheckpoint,drain,stableSortSteps,freezeSteps,mapSteps,filterSteps} from './slices.js';

const CELL = 3, INDEX = 48;
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const treeLandmarks = Object.values(LM);
// Mirror world.js's pure OSM-tree gate. The remaining freeSpot check needs the
// colliders accumulated while building the world, so these are candidates.
function worldTreeCandidate(x,z){
 if(Math.abs(groundHeightNoDeck(x,z)-2)>.4)return false;
 if(riverFactor(x,z)>.01)return false;
 return !treeLandmarks.some(([lx,lz])=>(x-lx)**2+(z-lz)**2<18*18);
}
const kitFamily = Object.freeze({
 tube_old:'tube_house_g1', tube_90s:'tube_house_g2', tube_new:'tube_house_g3',
 fr_shop:'french_shophouse', fr_villa:'french_villa', collective_old:'collective',
 highrise_new:'highrise', port_warehouse:'warehouse', civic:'civic', market:'market_hall',
 temple:'pagoda', f10_suburban:'single_storey', f11_estate:'new_townhouse', f12_roadside:'kiosk_temp',
});
// Explicit conservative bridge when the plan cannot be joined to this RB table.
const styleFamily = Object.freeze({
 [STYLE.TUBE]:'tube_house_g2', [STYLE.OLD]:'tube_house_g1', [STYLE.KTT]:'collective',
 [STYLE.GLASS]:'highrise', [STYLE.VILLA]:'french_villa', [STYLE.SHED]:'warehouse', [STYLE.CIVIC]:'civic',
});
// Adapter copy retains its original permissive ABI (unavailable/nonfinite
// facts become undefined/null); planner output copy has stricter rules.
export function* copyInputSteps(value,cp){
 yield* cp();
 if(value===undefined)return undefined;
 if(value===null||['string','boolean'].includes(typeof value))return value;
 if(typeof value==='number')return Number.isFinite(value)?value:null;
 if(Array.isArray(value)||ArrayBuffer.isView(value)){
  const out=[],rows=typeof value[Symbol.iterator]==='function'?value:Array.from(value);
  for(const v of rows)out.push(yield* copyInputSteps(v,cp));return out;
 }
 if(typeof value==='object'){
  const out={};for(const [k,v] of Object.entries(value)){
   if(typeof v!=='function'&&v!==undefined)Object.defineProperty(out,k,{value:yield* copyInputSteps(v,cp),writable:true,enumerable:true,configurable:true});
   yield* cp();
  }return out;
 }
 return undefined;
}
function* indexSteps(rows,bounds,cp){
 const buckets=new Map();
 for(const row of rows){
  const b=bounds(row);
  for(let x=Math.floor(b[0]/INDEX);x<=Math.floor(b[2]/INDEX);x++)for(let z=Math.floor(b[1]/INDEX);z<=Math.floor(b[3]/INDEX);z++){
   const k=x+':'+z;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(row);yield* cp();
  }
  yield* cp();
 }
 return {size:buckets.size,near(x,z,r){
  const found=new Set();
  for(let i=Math.floor((x-r)/INDEX);i<=Math.floor((x+r)/INDEX);i++)for(let j=Math.floor((z-r)/INDEX);j<=Math.floor((z+r)/INDEX);j++)for(const row of buckets.get(i+':'+j)||[])found.add(row);
  return [...found];
 }};
}
const bbox = P => [Math.min(...P.map(p=>p[0])),Math.min(...P.map(p=>p[1])),Math.max(...P.map(p=>p[0])),Math.max(...P.map(p=>p[1]))];
const position = p => Array.isArray(p) ? {x:p[0],y:p.length>2?p[1]:undefined,z:p.length>2?p[2]:p[1],yaw:p[3]} : p;
const validPoint = p => Array.isArray(p) && p.length >= 2 && p.slice(0,2).every(Number.isFinite);
let sharedPlan;

export function prepareStreetInput(input={},ctx={}){return drain(prepareStreetInputSteps(input,ctx));}
export function* prepareStreetInputSteps(input={},ctx={},cp=createCheckpoint()){
 if(input.schema === 'hp.street.input/1')return input;
 const SL=input.SL || {}, omissions={}, missing=new Set(), diagnostics={};
 const note = (key,n=1) => {omissions[key]=(omissions[key]||0)+n;};
 const diag = key => {diagnostics[key]=(diagnostics[key]||0)+1;};
 const choose = (key,fallback) => Object.hasOwn(input,key) ? input[key] : Object.hasOwn(ctx,key) ? ctx[key] : fallback;
 const roads=choose('ROADS_DT',SL.ROADS_DT || ROADS_DT);
 const terrain=choose('groundHeightNoDeck',groundHeightNoDeck), water=choose('isWater',isWater), elevated=choose('ELEVATED_RI',ELEVATED_RI);
 if(typeof terrain!=='function')missing.add('groundHeightNoDeck');
 if(typeof water!=='function')missing.add('isWater');
 if(!elevated || typeof elevated.has!=='function')missing.add('ELEVATED_RI');
 const height=input.groundY || SL.groundY || ctx.surfaceY || input.surfaceY || terrain || (()=>0);
 const isWet=typeof water==='function'?water:()=>true;
 const fp=Object.hasOwn(ctx,'footprints') ? ctx.footprints : Object.hasOwn(input,'footprints') ? input.footprints : {D:rbData(),grid:rbGrid()};
 const D=fp?.D, G=fp?.grid;
 if(!D || !Number.isInteger(D.nB) || !D.vStart || !D.edge || !D.dead)missing.add('RB');
 if(!G || typeof G.at!=='function' || typeof G.near!=='function')missing.add('rbGrid');
 const supplied=input.sides ?? SL.sides;
 const radius=input.R_MAX ?? SL.R_MAX ?? ctx.radius ?? 1600;
 if(!Number.isFinite(radius) || radius<=0)throw Error('Invalid street radius');
 const raw=[];
 if(supplied){for(const row of supplied){raw.push(row);yield* cp();}}else if(Array.isArray(roads)){
  const selected=input.roadIndices ? new Set(input.roadIndices) : null;
  for(let ri=0;ri<roads.length;ri++){
   yield* cp();
   const r=roads[ri];if(selected && !selected.has(ri))continue;
   if(!r || !['p','s','t','r'].includes(r.c)){if(r)note('unsupported-road-class');continue;}
   if(elevated?.has(ri)){note('elevated-road');continue;}
   if(!Array.isArray(r.pts)){note('invalid-road');continue;}
   for(let si=0;si<r.pts.length-1;si++){
    yield* cp();
    const A=r.pts[si], B=r.pts[si+1];
    if(!validPoint(A)||!validPoint(B)){note('invalid-segment');continue;}
    const [ax,az]=A, L=Math.hypot(B[0]-ax,B[1]-az);
    if(L<4){note('short-segment');continue;}
    if(Math.hypot((ax+B[0])/2,(az+B[1])/2)-L/2>radius){note('outside-radius');continue;}
    const ux=(B[0]-ax)/L,uz=(B[1]-az)/L,n=Math.floor(L/CELL),off=(L-n*CELL)/2;
    for(const side of [1,-1])raw.push({ri,si,c:r.c,w:r.w,sw:r.sw,roadId:r.id,side,ax,az,ux,uz,nx:side*uz,nz:-side*ux,L,n,off});
   }
  }
 }else missing.add('ROADS_DT');
 if(!raw.length)missing.add('street-sides');
 const cross=input.crossSection || SL.XS || (S=>({hw:curbLine(S),curb:curbLine(S),sw:sidewalkW(S),fac:facadeLine(S),park:parkingLine(S)}));
 const originals=new Map(), byId=new Map(), sides=[];
 for(const original of raw){
  yield* cp();
  const S={};
  for(const key of ['ri','si','c','side','ax','az','ux','uz','nx','nz','L','n','off','w','sw','verge','roadId','ok','occ','mk','fore','ev','rj','overlays','parkGate'])if(original[key]!==undefined)S[key]=(yield* copyInputSteps(original[key],cp));
  if(!Number.isInteger(S.ri)||!Number.isInteger(S.si)||![1,-1].includes(S.side)||!['p','s','t','r','h','w'].includes(S.c)||!['ax','az','ux','uz','nx','nz','L'].every(k=>Number.isFinite(S[k]))||S.L<4){diag('invalid-side');continue;}
  S.id=sideId(S);if(byId.has(S.id)){diag('duplicate-side');continue;}
  S.n=Number.isInteger(S.n)&&S.n>0 ? S.n : Math.floor(S.L/CELL);S.off=Number.isFinite(S.off)?S.off:(S.L-S.n*CELL)/2;
  S.xs=(yield* copyInputSteps(original.xs || cross({...S}),cp));
  if(!S.xs || !Number.isFinite(S.xs.fac) || !Number.isFinite(S.xs.curb ?? S.xs.hw)){diag('invalid-cross-section');continue;}
  S.xs.curb ??= S.xs.hw;S.xs.hw ??= S.xs.curb;S.xs.sw ??= S.xs.fac-S.xs.curb;
  S.walkWidth=STREET_RULES.classes[S.c.toUpperCase()]?.walk_lane_m ?? (S.c==='h'?1:S.c==='w'?1.6:.8);
  originals.set(original,S);byId.set(S.id,S);sides.push(S);
 }
 yield* stableSortSteps(sides,(a,b)=>compare(a.id,b.id),cp);
 const sidePositions=new Map(yield* mapSteps(sides,(S,i)=>[S.id,i],cp));
 for(const S of sides){const opposite=sidePositions.get(`${S.ri}:${S.si}:${-S.side}`);if(opposite!==undefined)S.opp=opposite;yield* cp();}
 const sideBounds=S=>{
  const f=S.xs.fac+12;
  return bbox([[S.ax-S.nx*2,S.az-S.nz*2],[S.ax+S.ux*S.L-S.nx*2,S.az+S.uz*S.L-S.nz*2],[S.ax+S.nx*f,S.az+S.nz*f],[S.ax+S.ux*S.L+S.nx*f,S.az+S.uz*S.L+S.nz*f]]);
 };
 const sideIndex=yield* indexSteps(sides,sideBounds,cp);
 const inBuilding=input.inBuilding || SL.inBuilding || ((x,z)=>G ? G.at(x,z)>=0 : true);
 const onCarriage=input.onCarriage || SL.onCarriage || ((x,z)=>sideIndex.near(x,z,32).some(S=>{
  const dx=x-S.ax,dz=z-S.az,t=dx*S.ux+dz*S.uz,lat=dx*S.nx+dz*S.nz;
  return t>=0 && t<=S.L && Math.abs(lat)<S.xs.curb;
 }));
 const panoSpots=(yield* freezeSteps((yield* copyInputSteps(choose('panoSpots',PANO_CAM),cp)) || [],cp));
 const panoIndex=yield* indexSteps(panoSpots,p=>[p[0],p[1],p[0],p[1]],cp);
 const nearPano=input.nearPano || SL.nearPano || ctx.nearPanoCam || ((x,z,r=CLEAR.PANO_R)=>panoIndex.near(x,z,r).some(p=>Math.hypot(x-p[0],z-p[1])<r));
 const openReal=input.openReal || SL.openReal || ctx.openSpace || isWet;
 const featured=input.featured || SL.featured || (()=>false);
 const flat=input.flat || SL.flat || ((x,z)=>typeof terrain==='function' && !isWet(x,z) && Math.abs(terrain(x,z)-(ctx.LAND_H??2))<.35);
 for(const S of sides){
  yield* cp();
  if(!Array.isArray(S.ok)){
   S.ok=[];S.rj=[];
   for(let k=0;k<S.n;k++){
    const t=S.off+(k+.5)*CELL,lat=S.xs.park ?? parkingLine(S),x=S.ax+S.ux*t+S.nx*lat,z=S.az+S.uz*t+S.nz*lat;
    let reason=0;
    if(Math.hypot(x,z)>radius)reason=1;
    else if(SL.roadIdx?.blocked?.(x,z,S.ri,S.si))reason=2;
    else if(!flat(x,z)){reason=3;note(isWet(x,z)?'water-bay':'terrain-bay');}
    else if(featured(x,z) || (ctx.claimAt && ctx.claimAt(x,z)))reason=4;
    else if(inBuilding(x,z))reason=5;
    S.ok.push(reason?0:1);S.rj.push(reason);yield* cp();
   }
  }
  S.occ ??= Array(S.n).fill(0);S.ev ??= Array(S.n).fill(null);S.mk ??= Array(S.n).fill(0);
 }
 const match=function*(A,B,N){
  const mx=(A[0]+B[0])/2,mz=(A[1]+B[1])/2,L=Math.hypot(B[0]-A[0],B[1]-A[1]),ux=(B[0]-A[0])/L,uz=(B[1]-A[1])/L;
  let best=null,score=Infinity;
  for(const S of sideIndex.near(mx,mz,L/2+12)){
   yield* cp();
   if(Math.abs(ux*S.ux+uz*S.uz)<.8 || N[0]*S.nx+N[1]*S.nz>-.5)continue;
   const ts=[A,B].map(p=>(p[0]-S.ax)*S.ux+(p[1]-S.az)*S.uz);
   if(Math.max(...ts)<0 || Math.min(...ts)>S.L)continue;
   const lateral=[A,B].map(p=>(p[0]-S.ax)*S.nx+(p[1]-S.az)*S.nz);
   if(Math.min(...lateral)<S.xs.curb-.3)continue;
   const distance=Math.max(...lateral.map(v=>Math.abs(v-S.xs.fac)));
   if(distance>12)continue;
   const rank=distance+(1-Math.abs(ux*S.ux+uz*S.uz))*3;
   if(rank<score-1e-9 || (Math.abs(rank-score)<1e-9 && compare(S.id,best.id)<0)){best=S;score=rank;}
  }
  return best;
 };
 let table=choose('planTable',undefined);
 if(table===undefined){sharedPlan ??= loadPlanTable(corePlan);table=sharedPlan;}
 const compatible=!!D && !!table && table.count===D.nB && table.vertices===D.nV;
 if(!table)missing.add('core-plan');
 if(D && !compatible)diag('plan-RB-mismatch');
 const records=new Map();
 for(const rec of input.records || ctx.records || []){
  yield* cp();
  if(Number.isInteger(rec.index) && !records.has(rec.index))records.set(rec.index,rec);else diag('invalid-record-index');
 }
 const frontages=[], ids=new Set();
 const makeFront=function*(rec,edge,A,B,normal,S,source,slots){
  const length=Math.hypot(B[0]-A[0],B[1]-A[1]);if(length<.6)return;
  const family=STREET_RULES.families[rec.family]?rec.family:kitFamily[rec.family]||kitFamily[rec.kit];
  if(!family){diag('unknown-family');return;}
  const id=rec.id+'/e'+edge;if(ids.has(id)){diag('duplicate-frontage');return;}ids.add(id);
  const tangent=[(B[0]-A[0])/length,(B[1]-A[1])/length],yaw=Math.atan2(normal[0],normal[1]);
  const point=t=>({x:A[0]+tangent[0]*t,z:A[1]+tangent[1]*t});
  const declaredUse=rec.groundUse ?? rec.ctx?.groundUse ?? rec.rb?.useName;
  const F={id,buildingId:rec.id,index:rec.index??null,edge,side:S.id,family,kit:rec.kit??null,floors:rec.floors,source,A:[...A],B:[...B],normal:[normal[0]||0,0,normal[1]||0],tangent,footprint:(yield* copyInputSteps(rec.footprint,cp))||[],length,groundUse:declaredUse??null,overlays:(yield* copyInputSteps(rec.overlays || S.overlays || [],cp)),bays:[],doors:[],upperAnchors:(yield* copyInputSteps(slots?.upperAnchors ?? rec.upperAnchors ?? [],cp)),gate:(yield* copyInputSteps(slots?.gate ?? rec.gate ?? null,cp))};
  const suppliedBays=slots?.bays ?? rec.bays,n=Math.max(1,Math.floor(length/CELL)),off=(length-n*Math.min(CELL,length))/2;
  let bayRows=suppliedBays;if(bayRows==null){bayRows=[];for(let k=0;k<n;k++){bayRows.push({id:id+'/b'+k,...point(off+(k+.5)*Math.min(CELL,length)),width:Math.min(CELL,length)});yield* cp();}}
  for(let k=0;k<bayRows.length;k++){
   yield* cp();
   const row=bayRows[k],p=position(row.pose || row),width=row.width ?? Math.min(CELL,length);
   if(typeof row.id!=='string' || !Number.isFinite(p?.x)||!Number.isFinite(p?.z)||!Number.isFinite(width)||width<=0){diag('invalid-XD2-bay');continue;}
   const along=(p.x-S.ax)*S.ux+(p.z-S.az)*S.uz,streetSlot=Math.max(0,Math.min(S.n-1,Math.round((along-S.off)/CELL-.5)));
   const y=Number.isFinite(p.y)?p.y:height(p.x,p.z);
   if(!Number.isFinite(y)){diag('nonfinite-surface');continue;}
   F.bays.push({id:row.id,frontageId:id,buildingId:rec.id,buildingIndex:rec.index??null,side:S.id,edge,k,streetSlot,cell:Math.floor(p.x/300)+':'+Math.floor(p.z/300),along,width,pose:{x:p.x,y,z:p.z,yaw:Number.isFinite(p.yaw)?p.yaw:yaw},normal:[...F.normal],family,floors:rec.floors,groundUse:row.groundUse??row.use??declaredUse??null,shopType:row.shopType??null,signFrame:row.signFrame??null,palette:row.palette??null,archImpost:row.archImpost??rec.archImpost??null,isGate:!!row.isGate,upperAnchors:(yield* copyInputSteps(row.upperAnchors ?? [],cp)),overlays:(yield* copyInputSteps(row.overlays ?? F.overlays,cp)),eligible:!!S.ok[streetSlot],evidence:(yield* copyInputSteps(S.ev[streetSlot]??null,cp))});
  }
  const doors=slots?.doors ?? rec.doors;
  const nonShop=['home','residential','gated','gate','vacant'].includes(declaredUse);
  for(const [k,row] of (doors ?? (nonShop?[{...point(length/2),width:1.2,isShop:false}]:[])).entries()){
   yield* cp();
   const p=position(row.pose || row);if(!Number.isFinite(p?.x)||!Number.isFinite(p?.z)){diag('invalid-door');continue;}
   const suppliedNormal=(yield* copyInputSteps(row.normal,cp)),normal=Array.isArray(suppliedNormal)?(suppliedNormal.length>=3?[suppliedNormal[0],0,suppliedNormal[2]]:[suppliedNormal[0],0,suppliedNormal[1]]):[...F.normal];
   F.doors.push({id:row.id??id+'/door'+k,frontageId:id,side:S.id,x:p.x,z:p.z,yaw:Number.isFinite(p.yaw)?p.yaw:yaw,normal,width:Math.max(row.isShop?0:1.2,row.width??1.2),depth:row.depth??Math.max(1.2,S.xs.sw),isShop:row.isShop??!nonShop});
  }
  frontages.push(F);
 };
 const suppliedFronts=input.facades || ctx.facades || [],slotsByFront=new Map();
 for(const F of suppliedFronts){if(F.buildingId)slotsByFront.set(F.buildingId+'/e'+F.edge,F);yield* cp();}
 if(D && !missing.has('RB'))for(let b=0;b<D.nB;b++){
  yield* cp();
  if(D.dead[b]){diag('dead-building');continue;}
  const start=D.vStart[b],end=D.vStart[b+1];if(end-start<3){diag('invalid-building');continue;}
  const P=Array.from({length:end-start},(_,j)=>[D.x[start+j],D.z[start+j]]);
  if(P.some(p=>!validPoint(p))){diag('invalid-building');continue;}
  const realId=stableId('rb',D.seed[b],P),suppliedRec=records.get(b);
  if(suppliedRec && (suppliedRec.id!==realId || suppliedRec.footprint && JSON.stringify(suppliedRec.footprint)!==JSON.stringify(P))){diag('incompatible-record');continue;}
  let rec;
  if(suppliedRec)rec={...suppliedRec,footprint:P,floors:D.floors[b],index:b};
  else if(compatible){try{rec=recordFromPlan(table,D,b);}catch{diag('invalid-plan-record');continue;}}
  else{
   const family=styleFamily[D.style[b]];if(!family){diag('unknown-STYLE');continue;}
   diag('STYLE-fallback');rec={id:realId,index:b,footprint:P,floors:D.floors[b],family,groundUse:['home','shop','office','gate'][infoUse(D.info[b])]};
  }
  if(!Number.isFinite(rec.floors)||rec.floors<1){diag('invalid-floors');continue;}
  if(!rec.family && !kitFamily[rec.kit]){diag('incompatible-kit');continue;}
  for(let e=0;e<P.length;e++){
   yield* cp();
   if(D.edge[start+e]!==EDGE.FRONT){diag('non-front-edge');continue;}
   if(rec.edgeRoles && rec.edgeRoles[e]!=='front'){diag('plan-non-front-edge');continue;}
   const A=P[e],B=P[(e+1)%P.length],normal=edgeNormal(...A,...B);
   if(signedArea(P)>0){normal[0]*=-1;normal[1]*=-1;}
   const S=yield* match(A,B,normal);if(!S){diag('unmatched-front');continue;}
   const slots=slotsByFront.get(rec.id+'/e'+e);
   yield* makeFront(rec,e,A,B,normal,S,'RB',slots);
  }
 }
 // Explicit synthetic walls are useful to pure producers; they never create a wall on an empty side.
 for(const F of suppliedFronts){
  yield* cp();if(F.buildingId)continue;
  const S=byId.get(typeof F.side==='string'?F.side:sideId(F.side||{}));
  if(!S || typeof F.id!=='string' || !validPoint(F.A)||!validPoint(F.B)||!Number.isFinite(F.floors)||F.floors<1){diag('invalid-supplied-front');continue;}
  const normal=F.normal?[F.normal[0],F.normal.length===3?F.normal[2]:F.normal[1]]:edgeNormal(...F.A,...F.B);
  yield* makeFront({...F,footprint:F.footprint||[]},F.edge??0,F.A,F.B,normal,S,'XD2',F);
 }
 yield* stableSortSteps(frontages,(a,b)=>compare(a.id,b.id),cp);
 const seenBays=new Set();for(const F of frontages)F.bays=yield* filterSteps(F.bays,B=>{if(seenBays.has(B.id)){diag('duplicate-bay');return false;}seenBays.add(B.id);return true;},cp);
 const canonicalBays=[];for(const F of frontages)for(const B of F.bays){canonicalBays.push(B);yield* cp();}
 yield* stableSortSteps(canonicalBays,(a,b)=>compare(a.side,b.side)||a.along-b.along||compare(a.id,b.id),cp);
 const frontageIndex=yield* indexSteps(frontages,F=>bbox([F.A,F.B]),cp);
 const doors=[];for(const F of frontages)for(const d of F.doors){doors.push(d);yield* cp();}
 const doorIndex=yield* indexSteps(doors,d=>[d.x-d.depth-d.width,d.z-d.depth-d.width,d.x+d.depth+d.width,d.z+d.depth+d.width],cp);
 const legacy=new Map();
 const cloneLegacy=original=>{
  if(legacy.has(original))return legacy.get(original);
  const old=typeof original.S==='number'?supplied?.[original.S]:original.S;
  const S=originals.get(old) || byId.get(old?sideId(old):'');
  const rec={...original,S:S || old};legacy.set(original,rec);return rec;
 };
 const normalized={schema:'hp.street.input/1',version:1,CELL,sides,frontages,bays:canonicalBays,doors,panoSpots,
  inBuilding,onCarriage,nearPano,clearDisc:input.clearDisc || SL.clearDisc || (SL.sides && clearanceReady()?clearDisc:(x,z,r=0)=>!onCarriage(x,z)&&!nearPano(x,z,CLEAR.PANO_R+r)),
  openReal,obstHit:input.obstHit || SL.obstHit || (SL.obst?.hit?SL.obst.hit.bind(SL.obst):()=>false),groundY:height,featured,
  wideAt:input.wideAt || (SL.roadIdx?.wideAt?SL.roadIdx.wideAt.bind(SL.roadIdx):()=>false),crossSection:S=>byId.get(S.id||sideId(S))?.xs || drain(copyInputSteps(cross({...S}),createCheckpoint())),
  nearDoors:(x,z,r)=>doorIndex.near(x,z,r),nearSides:(x,z,r)=>sideIndex.near(x,z,r),nearFrontages:(x,z,r)=>frontageIndex.near(x,z,r),
  buildingAt:input.buildingAt || ((x,z)=>G?.at(x,z)??-1),
  poleI:yield* mapSteps(input.poleI||[],cloneLegacy,cp),poleLampI:yield* mapSteps(input.poleLampI||[],cloneLegacy,cp),trafoI:yield* mapSteps(input.trafoI||[],cloneLegacy,cp),spans:yield* mapSteps(input.spans||[],span=>span.map(p=>p && typeof p==='object' && 'x' in p?cloneLegacy(p):p),cp),
  hour:Number.isFinite(input.hour)&&input.hour>=0&&input.hour<24?input.hour:null,
  date:(yield* copyInputSteps(input.date??null,cp)),weather:(yield* copyInputSteps(input.weather??null,cp)),events:(yield* copyInputSteps(input.events??null,cp)),lunar:(yield* copyInputSteps(input.lunar??null,cp)),
 };
 // OSM natural=tree supplies positions, not species or runtime tree instances.
 // Custom supplied sides need explicit anchors; the world/SL road adapter can
 // read the same map source without changing any pre-existing ABI fields.
 const defaultTrees=!Object.hasOwn(input,'treeAnchors')&&!Object.hasOwn(ctx,'treeAnchors');
 const treeSource=choose('treeAnchors',roads===ROADS_DT&&(!input.sides||input.sides===SL.sides)?TREES:undefined);
 if(Array.isArray(treeSource)){
  const anchors=new Map();
  for(const row of treeSource){
   yield* cp();
   const x=Array.isArray(row)?row[0]:row?.x,z=Array.isArray(row)?row[1]:row?.z;
   if(!Number.isFinite(x)||!Number.isFinite(z)||(row?.kind&&row.kind!=='tree'))continue;
   if(defaultTrees&&!worldTreeCandidate(x,z))continue;
   const id=typeof row?.id==='string'&&row.id?row.id:'tree:'+x+':'+z;
   const anchor={id,kind:'tree',x,z,...(defaultTrees||row?.candidate===true?{candidate:true}:{})},prior=anchors.get(id);
   if(!anchors.has(id))anchors.set(id,anchor);
   else if(prior&&(prior.x!==x||prior.z!==z))anchors.set(id,null);
   else if(prior&&anchor.candidate)prior.candidate=true;
  }
  normalized.treeAnchors=yield* freezeSteps(yield* stableSortSteps(yield* filterSteps(anchors.values(),Boolean,cp),(a,b)=>compare(a.id,b.id),cp),cp);
 }
 if(input.hour!==undefined && normalized.hour===null)diag('invalid-hour');
 if(normalized.hour===null)note('clock-unavailable');
 if(normalized.events===null)note('events-unavailable');
 if(!input.parkGates && !ctx.parkGates)note('park-gates-unavailable');
 if(!supplied && !ctx.claimAt)note('claim-facts-unavailable');
 if(!sides.length)missing.add('street-sides');
 normalized.completeness=(yield* freezeSteps({complete:missing.size===0,essentialMissing:[...missing].sort(),omissions,diagnostics,source:{sides:supplied?'supplied':'ROADS_DT',frontages:frontages.length?(suppliedFronts.length?'supplied':'RB'):'missing',plan:compatible?'core-compatible':'STYLE-fallback'},counts:{sides:sides.length,frontages:frontages.length,bays:canonicalBays.length,sideIndexBuckets:sideIndex.size}},cp));
 for(const key of ['sides','frontages','bays','doors','date','weather','events','lunar'])(yield* freezeSteps(normalized[key],cp));
 // Do not freeze caller functions, SL, RB, pole objects, or objects retained by callbacks.
 delete normalized.SL;delete normalized.footprints;delete normalized.ROADS_DT;delete normalized.records;delete normalized.facades;
 return Object.freeze(normalized);
}
