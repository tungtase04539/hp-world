// Footprint fitting contract for XB2. No mesh, material, DOM or engine dependency.
const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
function rangeFor(kit,p){
 if(kit.family==='fr_shop')return [kit.params.bayW.min,kit.params.bayW.max];
 if(kit.family==='fr_villa')return [2.6,3.2];
 // A tube lot spans one or two structural bays. Its frontage range is not
 // the minimum width of each half-bay (XD2 grammar.bays).
 if(kit.family==='tube_old')return [4.2/2,4.2];
 if(kit.family==='tube_90s')return [5/2,5];
 if(kit.family.startsWith('tube_'))return kit.footprint.frontage;
 if(kit.family==='collective_old')return [3.3,3.6];
 if(kit.family==='highrise_new'){const widths=kit.dims.bayW[p.subtype]||kit.dims.bayW.apartment;return [Math.min(...widths),Math.max(...widths)];}
 if(kit.family==='port_warehouse')return [Math.min(...kit.dims.bayL.values),Math.max(...kit.dims.bayL.values)];
 if(kit.styles){const s=kit.styles[p.style]||Object.values(kit.styles)[0],bay=s.bay||s.bayL||s.hall?.bayW;if(bay?.v)return bay.v;}
 if(kit.family==='f10_suburban')return [2.5,3.2];
 if(kit.family==='f11_estate')return [3,6];
 return [3,6];
}
function baysFor(L,min,max,nominal,kind){
 const low=Math.ceil((L-1e-9)/max),high=Math.floor((L+1e-9)/min);
 if(high>=Math.max(1,low)){const n=Math.max(1,low,Math.min(high,Math.round(L/nominal)));return Array.from({length:n},()=>({w:L/n,kind}));}
 // Explicit filler keeps arbitrary surveyed edges exact; no undersized normal bay.
 if(L<min)return [{w:L,kind:'filler_short'}];
 const n=Math.floor(L/min),regular=Math.max(0,n-1),remain=L-regular*min;
 return [...Array.from({length:regular},()=>({w:min,kind})),{w:remain,kind:'filler_end'}];
}
/** layout(rec, verbatimKit, sampledParams): collision-compatible eave and exact wall spans. */
export function layout(rec,kit,p){
 const P=rec.footprint,limits=rangeFor(kit,p),[min,max]=limits,nominal=p.bayW||p.bay||p.bayL||p['hall.bayW']||(min+max)/2;
 const floors=Math.max(1,Math.round(rec.floors??p.floors??1));
 let ground=p.groundH||p['floorH.ground']||p.floorH||p.eave||p.eaveHeight||p.eaveH||p['hall.colH']||3.9,upper=p.storeyH||p.upperH||p['floorH.upper']||p.floorH||3.3;
 const use=rec.type?.pins?.groundUse||p.groundUse||rec.rb?.useName,shop=use==='shop'||use==='vacant';
 if(shop)ground=Math.max(3.6,Math.min(4.2,ground));
 if(rec.src==='rb'||rec.src==='band'){
  const target=3.9+Math.max(0,floors-1)*3.3;
  if(floors===1)ground=target;else if(shop)upper=(target-ground)/(floors-1);else{const scale=target/(ground+upper*(floors-1));ground*=scale;upper*=scale;}
 }
 const edges=P.map((a,i)=>{const L=length(a,P[(i+1)%P.length]),role=rec.edgeRoles?.[i]||(i===(rec.frontEdge??0)?'front':'side');let kind='window';
  if(role==='front'&&kit.family==='collective_old')kind='flat';if(role==='front'&&kit.family==='port_warehouse')kind='wall_door';if(role==='front'&&kit.family==='temple')kind='column';
  let bays=role==='party'?[]:baysFor(L,min,max,nominal,kind);
  if(role==='front'&&kit.family==='tube_old'&&L>=kit.footprint.frontage[0]&&L<=kit.footprint.frontage[1])bays=Array.from({length:L<4.2?1:2},()=>({w:L/(L<4.2?1:2),kind:'opening'}));
  if(role==='front'&&kit.family==='tube_90s'&&L>=kit.footprint.frontage[0]&&L<=kit.footprint.frontage[1])bays=Array.from({length:L<=5?1:2},()=>({w:L/(L<=5?1:2),kind:'opening'}));
  if(role==='front')for(let j=0;j<bays.length;j++){
   if(bays[j].kind.startsWith('filler'))continue;
   if(kit.family==='collective_old')bays[j].kind=p.subtype==='gallery'?(j===bays.length-1?'stair':'gallery'):(j%5===4?'stair':'flat');
   else if(kit.family==='civic')bays[j].kind=j===Math.floor(bays.length/2)?'centre':j===0||j===bays.length-1?'end':p.gallery?'gallery':'typical';
   else if(kit.family==='port_warehouse')bays[j].kind=p.doorPattern?.[j%p.doorPattern.length]==='D'?'door':p.doorPattern?.[j%p.doorPattern.length]==='O'?'open':'wall';
   else if(kit.family==='highrise_new')bays[j].kind=p.subtype==='office'?'curtain':j%3===1?'window':'balcony';
   else if(kit.family==='market')bays[j].kind='kiosk';
  }
  return {edge:i,length:L,role,bays};
 });
 const frontEdges=edges.filter(e=>e.role==='front'),corner=!!rec.rb?.corner||(new Set(rec.frontStreetKeys||[]).size>=2);
 const roofForm=p.roofForm||p['roof.form']||p.roof||rec.type?.pins?.roof||'flat',pitch=p.pitch||p['roof.pitch']||p.roofPitch;
 const eave=ground+upper*(floors-1),out={edges,storeys:{ground,upper:Array.from({length:floors-1},()=>upper),parapet:/gable/.test(roofForm)||p.parapet==='none'?0:typeof p.parapet==='number'?p.parapet:p.roofParapet??.9},eave,roof:{form:roofForm,...(pitch?{pitch}:{})},shopfront:null,corner,bayRange:limits};
 if(shop&&frontEdges.length&&kit.family!=='fr_villa'){
  const e=frontEdges.find(e=>e.edge===rec.frontEdge)||frontEdges[0],slots=baysFor(e.length,3,6,4,'shopfront');let offset=0;const bays=[];
  for(const bay of slots){const centre=offset+bay.w/2;offset+=bay.w;if(bay.kind!=='shopfront')continue;
   const W=bay.w,H=Math.max(3.6,Math.min(4.2,ground)),pier=kit.family==='fr_shop'?.45:kit.family==='tube_old'?.1:.2,Wo=W-2*pier,Ho=Math.min(H-.45,H*.86),r=Number(kit.shopfrontSlot?.inset)||.2,hs=0,sideW=rec.sidewalkWidth??3,bp=p.balconyDepth||0;
   const mount=H-Ho-.3>=.6?'lintel':'storey1',sy0=mount==='lintel'?Ho+.32:H+.15,sy1=mount==='lintel'?H-.05:sy0+Math.max(.9,Math.min(1.6,.35*W)),aN=Math.min(rec.awningDepth??1.6,Math.max(.6,sideW-1.4));
   const a=P[e.edge],b=P[(e.edge+1)%P.length],dx=(b[0]-a[0])/e.length,dz=(b[1]-a[1])/e.length;
   const winding=P.reduce((sum,a,i)=>sum+a[0]*P[(i+1)%P.length][1]-P[(i+1)%P.length][0]*a[1],0),outward=winding>0?[dz,0,-dx]:[-dz,0,dx];
   bays.push({...bay,offset:centre,W,H,pier,r,hs,bp,use,mount,sideW,aN,frame:{origin:[a[0]+dx*centre,0,a[1]+dz*centre],u:[dx,0,dz],out:outward},anchors:{opening:{at:[0,Ho/2+hs/2,-r],size:[Wo,Ho-hs]},shutterBox:{at:[0,Ho+.15,-r+.15],size:[Wo+.1,.3,.3]},awningHinge:{at:[0,Ho+.05,.02],width:Wo+.2},signBand:{at:[0,(sy0+sy1)/2,mount==='storey1'?bp+.03:.05],size:[Math.min(W-.3,6),sy1-sy0]},bladeL:{at:[-W/2+.15,Math.max(2.6,Ho-.2),.55],size:[.5,1.6]},plate:{at:[-Wo/2+.5,1.6,.02],size:[.8,.25]},lampPair:{at:[[-Wo/2+.4,Wo/2-.4],Ho-.1,.15]},sidewalkBand:{n:[.05,Math.min(2.2,sideW-1.2)],u:[-W/2-.8,W/2+.8],doorSpan:[-.6,.6]},spill:{at:[0,0,Math.max(.2,aN*.5)],size:[Wo+.6,Math.min(3.5,sideW+1.5)]}}});
  }
  if(bays.length)out.shopfront={edge:e.edge,bays,height:Math.max(3.6,Math.min(4.2,ground)),frame:'slot centre at pavement, u along facade, n outward'};
 }
 if(kit.family.startsWith('tube_')&&rec.frontEdge!=null&&floors>1){const a=P[rec.frontEdge],b=P[(rec.frontEdge+1)%P.length],L=length(a,b),depth=Math.max(...P.map(q=>Math.abs((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]))/L));if(depth>14)out.rearStep={depthFrom:14,floorsDown:1};}
 return out;
}
