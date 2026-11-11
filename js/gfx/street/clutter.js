import {createCheckpoint,drain,stableSortSteps,arraySteps,filterSteps,mapSteps,someSteps} from './slices.js';
// Pass 7 owns ground clutter, not kerb furniture, seating or facade attachments.
import {STREET_KIT,STREET_RULES,STREET_SIGN_SYSTEM} from './street_data.js';
import {rng} from './seed.js';
import {reservePlacementSteps} from './layout.js';

const kit=new Map(STREET_KIT.items.filter(i=>i.cat==='clutter').map(i=>[i.id,i]));
const compare=(a,b)=>a<b?-1:a>b?1:0;
const kerbOwned=new Set(['bin_240','bollard']);
const otherOwned=new Set(STREET_KIT.items.filter(i=>i.cat!=='clutter').map(i=>i.id));
const RAD=Math.PI/180;

// Conservative bounds include the full card (including crossed planter cards),
// wheels and rotated compressor/carton parts. No render geometry is allocated.
function itemBody(item){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const p of item.parts){
  const s=p.s;let half;
  if(p.t==='c')half=[Math.max(s[0],s[1]),s[2]/2,Math.max(s[0],s[1])];
  else if(p.t==='hemi')half=[s[0],s[0],s[0]];
  else if(p.t==='p')half=[s[0]/2,s[1]/2,p.billboard==='cross'?s[0]/2:.02];
  else half=s.map(v=>v/2);
  // The existing kit renderer interprets taper entries as absolute top widths.
  if(p.t==='b'&&p.taper){half[0]=Math.max(half[0],p.taper[0]===1?s[0]/2:p.taper[0]/2);half[2]=Math.max(half[2],p.taper[1]===1?s[2]/2:p.taper[1]/2);}
  for(let x of [-half[0],half[0]])for(let y of [-half[1],half[1]])for(let z of [-half[2],half[2]]){
   const rx=(p.rx??0)*RAD,ry=(p.ry??0)*RAD,rz=(p.rz??0)*RAD;
   const a=x*Math.cos(rz)-y*Math.sin(rz),b=x*Math.sin(rz)+y*Math.cos(rz);
   const c=a*Math.cos(ry)+z*Math.sin(ry),d=-a*Math.sin(ry)+z*Math.cos(ry);
   const point=[c,b*Math.cos(rx)-d*Math.sin(rx),b*Math.sin(rx)+d*Math.cos(rx)].map((v,i)=>v+p.p[i]);
   point.forEach((v,i)=>{lo[i]=Math.min(lo[i],v-.01);hi[i]=Math.max(hi[i],v+.01);});
  }
 }
 return {min:lo,max:hi};
}
const bodies=new Map([...kit].map(([id,item])=>[id,itemBody(item)]));

function confirmedLunar(state){return state.lunar?.confirmed===true&&[1,15].includes(state.lunar.day);}
function active(state,bay){
 const c=state.choices[bay.id];
 if(!bay.eligible||!c||c.hour===null||['gated','vacant'].includes(c.groundUse))return false;
 if(c.gateOnly&&!c.gate||bay.family==='pagoda'&&!c.gate)return false;
 if(c.overlays.includes('PARK_EDGE')&&!c.parkGate)return false;
 return c.groundUse==='residential'||c.hourFactor>0;
}
function worldBounds(body,pose){
 const points=[];
 for(const x of [body.min[0],body.max[0]])for(const z of [body.min[2],body.max[2]])points.push([
  pose.x+x*Math.cos(pose.yaw)+z*Math.sin(pose.yaw),pose.z-x*Math.sin(pose.yaw)+z*Math.cos(pose.yaw)]);
 return [Math.min(...points.map(p=>p[0])),pose.y+body.min[1],Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),pose.y+body.max[1],Math.max(...points.map(p=>p[1]))];
}
function* groundReasonSteps(state,S,pose,bounds,cell,cp){
 const I=state.input,[x0,,z0,x1,,z1]=bounds,nx=Math.max(1,Math.ceil((x1-x0)/.18)),nz=Math.max(1,Math.ceil((z1-z0)/.18));
 const [cx,cz]=cell.split(':').map(Number);
 if(x0<cx*300+.001||x1>(cx+1)*300-.001||z0<cz*300+.001||z1>(cz+1)*300-.001)return 'cell-edge';
 if(nx*nz>4096)return 'footprint-size';
 const h=I.groundY(pose.x,pose.z),eps=.05;
 const dx=(I.groundY(pose.x+eps,pose.z)-I.groundY(pose.x-eps,pose.z))/(2*eps);
 const dz=(I.groundY(pose.x,pose.z+eps)-I.groundY(pose.x,pose.z-eps))/(2*eps);
 if(![h,dx,dz].every(Number.isFinite))return 'surface';
 if(Math.hypot(dx,dz)>.18)return 'slope';
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
  yield* cp();const x=x0+(x1-x0)*i/nx,z=z0+(z1-z0)*j/nz,y=I.groundY(x,z);
  if(!Number.isFinite(y)||Math.abs(y-h-dx*(x-pose.x)-dz*(z-pose.z))>.008||Math.abs(y-h)>.07)return 'step';
  const along=(x-S.ax)*S.ux+(z-S.az)*S.uz,lat=(x-S.ax)*S.nx+(z-S.az)*S.nz;
  if(along<0||along>S.L||lat<S.xs.curb+.01||lat>S.xs.fac+.001)return 'pavement';
  if(I.openReal(x,z)||I.featured(x,z))return 'water-or-clear-zone';
  if(I.onCarriage(x,z)||I.inBuilding(x,z))return 'road-or-wall';
  if(I.nearPano(x,z,3))return 'pano';
  for(const D of I.nearDoors(x,z,.1)){
   yield* cp();
   const [nx,,nz]=D.normal,xx=x-D.x,zz=z-D.z;
   if(Math.abs(xx*nz-zz*nx)<Math.max(1.2,D.width)/2&&xx*nx+zz*nz>-.3&&xx*nx+zz*nz<D.depth)return 'door';
  }
 }
 return null;
}
function* alreadyOwnedSteps(state,bay,item,cp){
 for(const rows of [state.items,state.facades,state.seats])if(yield* someSteps(rows,r=>r.pass!==7&&r.bayId===bay.id&&
  (r.item===item||item.startsWith('bin_')&&r.item?.startsWith('bin_')),cp))return true;
 return false;
}
function* trashBaySteps(state,bay,cp){
 const slot=Math.floor(bay.along/50),mid=slot*50+25;
 const bays=yield* filterSteps(state.input.bays,b=>b.side===bay.side&&Math.floor(b.along/50)===slot&&active(state,b),cp);
 yield* stableSortSteps(bays,(a,b)=>Math.abs(a.along-mid)-Math.abs(b.along-mid)||compare(a.id,b.id),cp);return bays[0]?.id===bay.id;
}

export const clutterPass={id:7,name:'clutter',run(state){return drain(clutterPass.steps(state));},*steps(state,cp=createCheckpoint()){
 const stats={sources:{},references:{},unknownItems:0,calendarUnavailable:0,rejected:{},skipped:{},placed:0};
 const references=[];
 const bump=(object,key)=>{object[key]=(object[key]??0)+1;};
 const cells=state.visitCells?new Set(state.visitCells):null,Ss=new Map(state.input.sides.map(S=>[S.id,S]));
 const bays=yield* filterSteps(state.bays,b=>!cells||cells.has(b.cell),cp);yield* stableSortSteps(bays,(a,b)=>compare(a.id,b.id),cp);
 for(const B of bays){
  yield* cp();
  const C=state.choices[B.id],S=Ss.get(B.side);
  if(!S||!active(state,B)){
   bump(stats.skipped,!B.eligible?'ineligible':!C||C.hour===null?'clock-unavailable':C.overlays.includes('PARK_EDGE')&&!C.parkGate?'park-gate-unavailable':C.gateOnly&&!C.gate||B.family==='pagoda'&&!C.gate?'gate-anchor-unavailable':'closed-or-gated');continue;
  }
  const U=STREET_RULES.ground_uses[C.groundUse],F=STREET_RULES.families[B.family];
  const mult=(STREET_RULES.classes[S.c.toUpperCase()]?.clutter??1)*(C.multipliers.clutter??1);
  const sources=new Map();
  const add=function*(item,probability,kind,slot=null){
   if(item==='bikes_display'||otherOwned.has(item)||kerbOwned.has(item)){
    const owners=item==='bikes_display'?[...state.bikes,...state.bikeRows]:[...state.items,...state.facades,...state.seats];
    const parentIds=yield* mapSteps(yield* filterSteps(owners,r=>r.bayId===B.id&&(item==='bikes_display'?r.pass===6:r.item===item),cp),r=>r.id,cp);yield* stableSortSteps(parentIds,compare,cp);
    references.push({id:B.id+'/spill-reference/'+item,bayId:B.id,item,producerPass:item==='bikes_display'?6:kerbOwned.has(item)?4:['sign_cube'].includes(item)?3:['table_mid_inox','ice_box'].includes(item)?5:4,parentIds});
    bump(stats.references,item);return;
   }
   if(!kit.has(item)){stats.unknownItems++;return;}
   if(item==='burn_bin'){
    if(!confirmedLunar(state)){stats.calendarUnavailable++;return;}
    if(!(state.hour>=17&&state.hour<20))return;
   }
   if(B.family==='pagoda'&&kind==='family'&&item==='flower_buckets'&&!confirmedLunar(state))return;
   if(yield* alreadyOwnedSteps(state,B,item,cp)){bump(stats.references,item);return;}
   if(sources.has(item))return;
   const p=Math.min(1,Math.max(0,probability)),r=rng(B.side,B.id+':clutter:'+kind+':'+item,7);
   if(r()>=p)return;
   sources.set(item,{item,source:{kind,id:B.id,probability:p,...(slot===null?{}:{slot})}});
  };
  for(const item of STREET_SIGN_SYSTEM.shop_types[C.shopType]?.spill??[])yield* add(item,1,'shop');
  for(const [item,p] of Object.entries(U.items??{}))yield* add(item,p*mult,'residential');
  for(const [item,p] of Object.entries(F.items??{})){
   // Non-clutter family pieces belong to the kerb pass.
   if(kit.has(item))yield* add(item,p*mult,'family');
  }
  for(const overlay of C.overlays)for(const item of STREET_RULES.overlays[overlay].clutter_extra??[])yield* add(item,Math.min(1,mult),'overlay:'+overlay);
  if(B.family==='market_hall'){
   const row=state.bikeRows.find(r=>r.bayId===B.id&&r.side===B.side);
   if(row)yield* add('helmet_rack',1,'parking',row.id);
  }
  if(state.hour>=18&&state.hour<21&&['p','s','t'].includes(S.c)&&(yield* trashBaySteps(state,B,cp)))yield* add('trash_bags',1,'collection',Math.floor(B.along/50));
  const pieces=yield* stableSortSteps(yield* arraySteps(sources.values(),cp),(a,b)=>compare(a.item,b.item),cp);
  const total=pieces.reduce((n,p)=>n+bodies.get(p.item).max[0]-bodies.get(p.item).min[0]+.08,0)-.08;
  let cursor=-total/2;
  for(const {item,source} of pieces){
   yield* cp();
   const body=bodies.get(item),width=body.max[0]-body.min[0],r=rng(B.side,B.id+':pose:'+item,7);
   const along=cursor+width/2-(body.max[0]+body.min[0])/2;cursor+=width+.08;
   const depth=.035-body.min[2]+r()*.035;
   const pose={x:B.pose.x+S.ux*along+B.normal[0]*depth,z:B.pose.z+S.uz*along+B.normal[2]*depth,yaw:B.pose.yaw};
   pose.y=state.input.groundY(pose.x,pose.z);
   const bounds=worldBounds(body,pose),reason=yield* groundReasonSteps(state,S,pose,bounds,B.cell,cp);
   if(reason){bump(stats.rejected,reason);continue;}
   const id=B.id+'/clutter/'+source.kind+'/'+item;
   if(state.items.some(r=>r.id===id))continue;
   const e=.03,dx=(state.input.groundY(pose.x+e,pose.z)-state.input.groundY(pose.x-e,pose.z))/(2*e),dz=(state.input.groundY(pose.x,pose.z+e)-state.input.groundY(pose.x,pose.z-e))/(2*e),length=Math.hypot(dx,1,dz);
   const footprint=[[bounds[0],bounds[2]],[bounds[3],bounds[2]],[bounds[3],bounds[5]],[bounds[0],bounds[5]]];
   const candidate={id,pass:7,kind:'clutter',item,bucket:'clutter',side:B.side,cell:B.cell,bayId:B.id,parentId:B.id,parentCollection:'bays',
    groupId:id,parentGroupId:B.id,pose,scale:[1,1,1],body,bodyFootprint:{...body},bounds,source,priority:0,
    surface:{y:pose.y,normal:[-dx/length,1/length,-dz/length],footprint,materialRow:'ground.paver_concrete'}};
   if(yield* reservePlacementSteps(state,candidate,cp)){stats.placed++;bump(stats.sources,source.kind);}else bump(stats.rejected,'reservation');
  }
 }
 const retained=yield* filterSteps(state.items,r=>r.pass===7&&(!cells||cells.has(r.cell)),cp);
 stats.placed=retained.length;stats.sources={};for(const r of retained)bump(stats.sources,r.source.kind);
 state.stats.clutter=stats;
 state.clutterReferences=yield* stableSortSteps(references,(a,b)=>compare(a.id,b.id),cp);
}};
