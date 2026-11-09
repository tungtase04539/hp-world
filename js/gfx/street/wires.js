import {STREET_KIT,STREET_RULES} from './street_data.js';
import {rng,uniform} from './seed.js';
import {addItem} from './poles.js';
const W=STREET_KIT.wires,PI=Math.PI,lerp=(a,b,t)=>a+(b-a)*t;
export const WIRE_SEGMENTS={T3:16,T2:16,T2M:10,T1:8,T0:6};
export const WIRE_RADIUS={T3:[120,250],T2:[120,220],T2M:[80,200],T1:[50,150],T0:[35,120]};
export function curve(a,b,sag,segments,spread=0,phase=0,twist=.6){
 const pts=[],L=Math.hypot(b[0]-a[0],b[2]-a[2]),nx=-(b[2]-a[2])/(L||1),nz=(b[0]-a[0])/(L||1);
 for(let i=0;i<=segments;i++){
  const t=i/segments,angle=phase+2*PI*t*L/twist,fan=Math.sin(PI*t),off=Math.cos(angle)*spread*fan;
  pts.push(lerp(a[0],b[0],t)+nx*off,lerp(a[1],b[1],t)-sag*4*t*(1-t)+Math.sin(angle)*spread*fan,lerp(a[2],b[2],t)+nz*off);
 }return pts;
}
function bodySafe(state,pts,min=2.65){for(let i=0;i<pts.length;i+=3)if(pts[i+1]<state.input.groundY(pts[i],pts[i+2])+min)return false;return true;}
function addWire(state,id,kind,d,pts,meta={}){
 const mid=Math.floor(pts.length/6)*3,cell=`${Math.floor(pts[mid]/300)}:${Math.floor(pts[mid+2]/300)}`;
 state.wires.push({id,cell,kind,d,pts,far:false,seq:state.seq++,...meta});
}
function strand(state,id,a,b,kind,r,meta={}){
 const L=Math.hypot(b[0]-a[0],b[2]-a[2]),loose=r()<W.bundle.loose_strand_prob,droop=r()<W.bundle.droop_strand_prob;
 let sag=L*uniform(r,W.sag.s_ratio[loose?'loose':kind==='power_lv'?'power_lv':'telecom'])+(droop?uniform(r,W.bundle.droop_extra_m):0);
 const spread=uniform(r,W.bundle.spread_m),phase=r()*2*PI,d=uniform(r,W.strand_diam_m[kind]);
 let pts;for(let j=0;j<10;j++){pts=curve(a,b,sag,16,spread,phase);if(bodySafe(state,pts))break;sag*=.5;}
 if(!bodySafe(state,pts)){state.stats.bodyRejected++;return;}
 addWire(state,id,kind,d,pts,{...meta,droop,loose,curve:{a,b,sag,spread,phase}});
}
function facade(input,P,along,opposite=false){
 const S=P.S,side=opposite?(typeof S.opp==='number'?input.sides[S.opp]:S.opp):S;if(!side)return null;
 const projection=(P.x-S.ax)*S.ux+(P.z-S.az)*S.uz+along;
 if(projection<0||projection>S.L)return null;
 const fac=input.crossSection(side).fac,x=S.ax+S.ux*projection+side.nx*fac,z=S.az+S.uz*projection+side.nz*fac;
 if(input.openReal(x,z)||!input.inBuilding(x+side.nx*1.2,z+side.nz*1.2))return null;
 // A footprint may start slightly in front of the nominal facade; never go >0.3 m inside.
 if(input.inBuilding(x-side.nx*.31,z-side.nz*.31))return null;
 return {x,z,side};
}
function crossClear(state,pts){
 for(let i=0;i<pts.length;i+=3){const x=pts[i],z=pts[i+2],min=state.input.onCarriage(x,z)?6:5.5;if(pts[i+1]<state.input.groundY(x,z)+min-1e-6)return false;}return true;
}
function loop(state,P,r,tangle,index){
 const diameter=uniform(r,W.coils.size_m),turns=2+Math.floor(r()*2),length=tangle?uniform(r,W.coils.tangle_len_m):diameter,pts=[];
 for(let j=0;j<=turns*16;j++){const t=j/(turns*16),a=t*turns*2*PI;pts.push(P.x+P.S.ux*Math.cos(a)*diameter/2-P.S.nx*.18,P.y+5.4-Math.sin(a)*length/2,P.z+P.S.uz*Math.cos(a)*diameter/2-P.S.nz*.18+.025*t);}
 addWire(state,P.id+(tangle?'/tangle/':'/coil/')+index,tangle?'tangle':'coil',uniform(r,W.strand_diam_m.telecom),pts,{pole:P.id,tangle});
 state.stats[tangle?'tangles':'coils']++;
}
export const wires={id:2,name:'wires',run(state){
 const input=state.input,runLengths=new Map(),restoreSpans=[];
 for(const [a,b]of input.spans||[]){
  const A=state.byLegacy.get(a),B=state.byLegacy.get(b);if(!A||!B)continue;
  const r=rng(A.side,A.slot+':'+B.id,2),id=A.id+'~'+B.id,L=Math.hypot(B.x-A.x,B.z-A.z);
  runLengths.set(A.id,(runLengths.get(A.id)||0)+L);
  for(let k=0;k<3;k++){
   const start=A.contacts[k],end=B.contacts[k],sag=L*uniform(r,W.sag.s_ratio.power_lv);
   addWire(state,id+'/mv/'+k,'power_lv',uniform(r,W.strand_diam_m.power_lv),curve(start,end,sag,16),{span:id,mv:true,curve:{a:start,b:end,sag,spread:0,phase:0}});
  }
  const range=A.C.wires.strands,tangle=Math.max(a.tangle||0,b.tangle||0),lo=tangle===2?lerp(...range,.85):tangle===1?lerp(...range,.25):range[0],hi=tangle===1?lerp(...range,.75):range[1];
  const landmark=!!input.featured((A.x+B.x)/2,(A.z+B.z)/2),n=Math.max(1,Math.round((Math.floor(uniform(r,[lo,hi+1])))*(landmark?STREET_RULES.overlays.LANDMARK.mult.wires:1)));
  state.stats.spans.push({id,class:A.C.id,n,range,landmark,tangle});
  restoreSpans.push({A,B,id,stat:state.stats.spans.at(-1)});
  let maxSpread=0;
  for(let k=0;k<n;k++){
   const u=r(),kind=u<.35?'power_lv':u<.7?'telecom':u<.85?'coax':'fibre_drop';
   const height=P=>kind==='power_lv'?P.top-uniform(r,W.attach.power_y_from_top):uniform(r,W.attach.telecom_y);
   strand(state,id+'/strand/'+k,[A.x,A.y+height(A),A.z],[B.x,B.y+height(B),B.z],kind,r,{span:id,strand:k});
   maxSpread=Math.max(maxSpread,state.wires.at(-1).curve?.spread||0);
  }
  // Several separated cores preserve the silhouette of dense legacy tangles at distance.
  // They share the cell mesh/material; no extra draw calls or random-stream changes.
  const cores=tangle===2?3:tangle===1?2:1;
  for(let k=0;k<cores;k++){
   const offset=(k-(cores-1)/2)*.38;
   const fa=[A.x,A.y+6+offset,A.z],fb=[B.x,B.y+6+offset,B.z],sag=L*(.035+k*.006);
   addWire(state,id+'/far'+(k?'/'+k:''),'bundle',Math.max(.18,maxSpread*1.4),curve(fa,fb,sag,6),{span:id,far:true,curve:{a:fa,b:fb,sag,spread:0,phase:0}});
  }
 }
 for(const P of state.anchors){
  const r=rng(P.side,P.slot,2),S=P.S,C=P.C;let drops=0;
  for(let bay=-4;bay<=4;bay++){
   if(drops>=8||r()>C.wires.drop_to_facade)continue;
   const f=facade(input,P,bay*4.5);if(!f)continue;
   const a=[P.x,P.y+uniform(r,W.attach.telecom_y),P.z],b=[f.x,input.groundY(f.x,f.z)+uniform(r,W.attach.drop_attach_y),f.z];
   let sag=Math.hypot(b[0]-a[0],b[2]-a[2])*.035,pts;
   for(let j=0;j<10;j++){pts=curve(a,b,sag,16);if(bodySafe(state,pts))break;sag*=.5;}
   if(!bodySafe(state,pts))continue;
   addWire(state,P.id+'/drop/'+bay,'fibre_drop',uniform(r,W.strand_diam_m.fibre_drop),pts,{pole:P.id,drop:true,facade:f.side===S?P.side:'opposite',curve:{a,b,sag,spread:0,phase:0}});drops++;
  }
  state.stats.drops+=drops;
  // Exponential event spacing gives seeded Poisson-like counts per run length.
  const length=runLengths.get(P.id)||0,rate=C.wires.cross_per_100m/100;
  for(let at=-Math.log(Math.max(1e-9,1-r()))/rate,idx=0;at<length;at+=-Math.log(Math.max(1e-9,1-r()))/rate,idx++){
   const f=facade(input,P,uniform(r,[-10,10]),true);
   if(!f||input.wideAt((P.x+(f?.x||0))/2,(P.z+(f?.z||0))/2,S.ri,5)){state.stats.crossDropped++;continue;}
   const a=[P.x,P.y+6.8,P.z],b=[f.x,input.groundY(f.x,f.z)+6.0,f.z];let sag=Math.hypot(b[0]-a[0],b[2]-a[2])*.035,pts;
   for(let j=0;j<12;j++){pts=curve(a,b,sag,64);if(crossClear(state,pts))break;if(j<6)sag*=.5;else b[1]=input.groundY(f.x,f.z)+6.8;}
   if(!crossClear(state,pts)){state.stats.crossDropped++;continue;}
   addWire(state,P.id+'/cross/'+idx,'telecom',uniform(r,W.strand_diam_m.telecom),curve(a,b,sag,16),{cross:true,pole:P.id,curve:{a,b,sag,spread:0,phase:0}});state.stats.crossPlaced++;
  }
  if(r()<C.wires.coil_prob)loop(state,P,r,false,0);
  if(['t','r'].includes(S.c)&&(P.original.tangle===2||r()<.3))loop(state,P,r,true,0);
  if(P.downgrade||r()<(['t','r','h'].includes(S.c)?.5:.25)){
   const item=drops<=2?'meter_cluster_2x1':drops<=5?'meter_cluster_3x2':'meter_cluster_4x3';
   const meter=addItem(state,P,item,'meters','meter');meter.y+=.065;state.stats.meters++;
  }
 }
 // Finish the original streams, including meters, before adding any mass.
 // Every old ID, point, sequence number and random draw stays unchanged.
 const restored=state.stats.restored={strands:0,crossSpans:0,crossByClass:{}};
 for(const {A,B,id,stat}of restoreSpans){
  if(!stat.tangle)continue;
  const scale=stat.landmark?STREET_RULES.overlays.LANDMARK.mult.wires:1;
  // Both tangle levels reach the authored upper range; weak-profile trimming
  // excludes these additions without touching the original strands.
  const target=Math.max(stat.n,Math.round(stat.range[1]*scale));
  const before=stat.n;
  for(let k=before;k<target;k++){
   const r=rng(A.side,A.slot+':'+B.id+':restore:'+k,2),u=r(),kind=u<.35?'power_lv':u<.7?'telecom':u<.85?'coax':'fibre_drop';
   const height=P=>kind==='power_lv'?P.top-uniform(r,W.attach.power_y_from_top):uniform(r,W.attach.telecom_y);
   const count=state.wires.length;
   strand(state,id+'/strand/'+k,[A.x,A.y+height(A),A.z],[B.x,B.y+height(B),B.z],kind,r,{span:id,strand:k,restored:true});
   if(state.wires.length>count){stat.n++;restored.strands++;}
  }
 }
 // Fill only a measured class deficit, using the real connected run length.
 // Unknown building families are left unknown: the legacy input has no family
 // facts, so no estate multiplier or replacement facade is inferred here.
 const groups=new Map(),crossCounts=new Map();
 for(const w of state.wires)if(w.cross)crossCounts.set(w.pole,(crossCounts.get(w.pole)||0)+1);
 for(const P of state.anchors){
  const length=runLengths.get(P.id)||0;if(!length)continue;
  const key=P.C.id;if(!groups.has(key))groups.set(key,{anchors:[],expected:0,placed:0});
  const g=groups.get(key),scale=input.featured(P.x,P.z)?STREET_RULES.overlays.LANDMARK.mult.wires:1;
  g.anchors.push(P);g.expected+=length*P.C.wires.cross_per_100m/100*scale;
 }
 for(const P of state.anchors){const g=groups.get(P.C.id);if(g)g.placed+=crossCounts.get(P.id)||0;}
 for(const [key,g]of groups){
  const target=Math.round(g.expected),row=restored.crossByClass[key]={expected:g.expected,target,before:g.placed,added:0,missing:0};
  // Separate streams distribute retries over eligible real opposite facades.
  const candidates=g.anchors.map(P=>({P,r:rng(P.side,P.slot+':cross-restore',2)}));
  for(let attempt=0;attempt<8&&g.placed<target;attempt++)for(const {P,r}of candidates){
   if(g.placed>=target)break;
   const f=facade(input,P,uniform(r,[-10,10]),true),S=P.S;
   if(!f||input.wideAt((P.x+f.x)/2,(P.z+f.z)/2,S.ri,5)||input.featured((P.x+f.x)/2,(P.z+f.z)/2))continue;
   const a=[P.x,P.y+6.8,P.z],b=[f.x,input.groundY(f.x,f.z)+6.0,f.z];
   let sag=Math.hypot(b[0]-a[0],b[2]-a[2])*.035,pts;
   for(let j=0;j<12;j++){pts=curve(a,b,sag,64);if(crossClear(state,pts))break;if(j<6)sag*=.5;else b[1]=input.groundY(f.x,f.z)+6.8;}
   if(!crossClear(state,pts))continue;
   addWire(state,P.id+'/cross/restore/'+attempt,'telecom',uniform(r,W.strand_diam_m.telecom),curve(a,b,sag,16),{cross:true,pole:P.id,restored:true,curve:{a,b,sag,spread:0,phase:0}});
   state.stats.crossPlaced++;restored.crossSpans++;row.added++;g.placed++;
  }
  row.missing=Math.max(0,target-g.placed);
 }
}};
export function trimWires(full,profile){
 const cap=STREET_RULES.caps.instances[profile].wire_strands_near,weak=profile==='T1'||profile==='T0';
 // Restored mass belongs to T3/T2/T2M. Weak profiles retain the exact old
 // selection, so additions cannot create new submitted-work overruns.
 return full.filter(w=>(w.strand===undefined||w.strand<cap)&&(!weak||(!w.droop&&!w.tangle&&!w.restored))).map(w=>{
  const {curve:c,...wire}=w;
  if(c)wire.pts=curve(c.a,c.b,c.sag,w.far?6:WIRE_SEGMENTS[profile],c.spread,c.phase);
  return wire;
 });
}
