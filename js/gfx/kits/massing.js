// Pure authored compositions. Every polygon is carved from the supplied RB envelope.
import {layout} from './grammar.js';
import {KIT_RENDER} from './render_consts.js';
const EPS=1e-7;
export function signedArea(P){return P.reduce((n,a,i)=>{const b=P[(i+1)%P.length],o=P[0];return n+(a[0]-o[0])*(b[1]-o[1])-(b[0]-o[0])*(a[1]-o[1]);},0)/2;}
export function clipHalf(P,axis,value,above){
 const out=[];for(let i=0;i<P.length;i++){
  const a=P[i],b=P[(i+1)%P.length],d=(a[axis]-value)*(above?1:-1),e=(b[axis]-value)*(above?1:-1);
  if(d>=-EPS)out.push(a);
  if(d>EPS&&e< -EPS||d< -EPS&&e>EPS){const t=d/(d-e);out.push(a.map((x,j)=>x+(b[j]-x)*t));}
 }
 return cleanRing(out);
}
export function cleanRing(P){
 const Q=P.filter((p,i)=>!i||Math.hypot(p[0]-P[i-1][0],p[1]-P[i-1][1])>EPS);
 if(Q.length>1&&Math.hypot(Q[0][0]-Q.at(-1)[0],Q[0][1]-Q.at(-1)[1])<EPS)Q.pop();
 return Q.length>=3&&Math.abs(signedArea(Q))>EPS?Q:[];
}
export function streetFrame(rec){
 const P=rec.footprint,i=rec.frontEdge??0,a=P[i],b=P[(i+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/L,(b[1]-a[1])/L],n=signedArea(P)>0?[-u[1],u[0]]:[u[1],-u[0]];
 const local=p=>[(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1],(p[0]-a[0])*n[0]+(p[1]-a[1])*n[1]];
 const world=p=>[a[0]+u[0]*p[0]+n[0]*p[1],a[1]+u[1]*p[0]+n[1]*p[1]],poly=P.map(local);
 const lo=[0,1].map(k=>Math.min(...poly.map(p=>p[k]))),hi=[0,1].map(k=>Math.max(...poly.map(p=>p[k])));
 return {origin:a,u,n,local,world,poly,lo,hi,width:hi[0]-lo[0],depth:hi[1]-lo[1]};
}
export function carvedRect(frame,x0,z0,x1,z1){
 let P=frame.poly;for(const [axis,value,above]of [[0,x0,true],[0,x1,false],[1,z0,true],[1,z1,false]])P=clipHalf(P,axis,value,above);
 return P.map(frame.world);
}
export function isConvex(P){
 let positive=false,negative=false;for(let i=0;i<P.length;i++){
  const a=P[i],b=P[(i+1)%P.length],c=P[(i+2)%P.length],d=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
  positive||=d>EPS;negative||=d< -EPS;
 }return !(positive&&negative);
}
function frontFor(P,rec){
 const original=streetFrame(rec),sign=signedArea(P)>0?1:-1;
 let best=0,score=-Infinity;
 for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),toward=(-dz*original.n[0]+dx*original.n[1])*sign/L;
  const d=(original.local(a)[1]+original.local(b)[1])/2,s=toward*1e5-d;if(s>score){score=s;best=i;}
 }return best;
}
function rolesFor(P,rec,front){
 const original=rec.footprint;
 return P.map((a,i)=>{
  const b=P[(i+1)%P.length],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  for(let j=0;j<original.length;j++){
   const c=original[j],d=original[(j+1)%original.length],dx=d[0]-c[0],dz=d[1]-c[1],L=Math.hypot(dx,dz);
   if(L&&Math.abs(dx*(mid[1]-c[1])-dz*(mid[0]-c[0]))/L<.01&&Math.abs(dx*(b[1]-a[1])-dz*(b[0]-a[0]))/L<.01)return rec.edgeRoles?.[j]??'side';
  }
  return i===front?'front':'side';
 });
}
export function exteriorEdges(P,rec){
 return P.map((a,i)=>{
  const b=P[(i+1)%P.length],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  return rec.footprint.findIndex((c,j)=>{
   const d=rec.footprint[(j+1)%rec.footprint.length],dx=d[0]-c[0],dz=d[1]-c[1],L=Math.hypot(dx,dz);
   return L>EPS&&Math.abs(dx*(mid[1]-c[1])-dz*(mid[0]-c[0]))/L<.01&&Math.abs(dx*(b[1]-a[1])-dz*(b[0]-a[0]))/L<.01;
  });
 });
}
function coveredEdges(P,rec,part,composition){
 const cover={},original=rec.footprint;
 const onSegment=(q,a,b)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),t=((q[0]-a[0])*dx+(q[1]-a[1])*dz)/(L*L);
  return L>EPS&&t>=-EPS&&t<=1+EPS&&Math.abs(dx*(q[1]-a[1])-dz*(q[0]-a[0]))/L<.01;
 };
 for(let i=0;i<P.length;i++){
  const a=P[i],b=P[(i+1)%P.length];
  for(let j=0;j<original.length;j++)if(onSegment(a,original[j],original[(j+1)%original.length])&&onSegment(b,original[j],original[(j+1)%original.length]))
   cover[i]=Math.max(0,(rec.partyEaves?.[j]??0)-(part.bottom??0));
  for(const other of composition.parts){
   if(other===part||(other.bottom??0)>(part.bottom??0)+EPS)continue;
   if(other.polygon.some((q,j)=>onSegment(a,q,other.polygon[(j+1)%other.polygon.length])&&onSegment(b,q,other.polygon[(j+1)%other.polygon.length]))){
    const heights=other.heights??composition.fullHeights;
    if(heights)cover[i]=Math.max(cover[i]??0,(other.bottom??0)+heights.reduce((x,y)=>x+y,0)-(part.bottom??0));
   }
  }
 }return cover;
}
export function componentInputs(input,composition=buildingMassing(input)){
 if(!composition?.parts?.length)return [];
 const {rec,kitRaw,params,lay}=input,fullHeights=[lay.storeys.ground,...lay.storeys.upper];
 composition={...composition,fullHeights};
 return composition.parts.map((part,index)=>{
  const P=part.polygon,frontEdge=frontFor(P,rec),heights=part.heights??fullHeights;
  const partyEaves=coveredEdges(P,rec,part,composition),roles=rolesFor(P,rec,frontEdge);
  for(const [edge,h]of Object.entries(partyEaves))if(h>0)roles[edge]='party';
  const p={...params,...part.params},r={...rec,footprint:P,frontEdge,edgeRoles:roles,partyEaves,floors:heights.length,
   groundHeight:(rec.groundHeight??0)+(part.bottom??0),area:Math.abs(signedArea(P)),frontage:Math.hypot(P[(frontEdge+1)%P.length][0]-P[frontEdge][0],P[(frontEdge+1)%P.length][1]-P[frontEdge][1]),
   _artPart:true,_artKey:part.key,_artEnvelope:rec.footprint,_artOriginalEdges:exteriorEdges(P,rec),_artRoofForm:part.roof?.form,_artNoFacade:part.noFacade??false,_artTiers:part.tiers??1,_massing:!part.allowPodium,_secondaryBase:part.secondaryBase??false,_totalFloors:rec.floors,
   _floorOffset:(rec._floorOffset??0)+(part.floorOffset??0),_bayOffset:index*KIT_RENDER.artIdentityStride};
  const l=layout(r,kitRaw,p);l.storeys={ground:heights[0],upper:heights.slice(1),parapet:part.parapet??(!part.roof?lay.storeys.parapet:0)};l.eave=heights.reduce((a,b)=>a+b,0);
  l.roof=part.roof??lay.roof;l.rearStep=null;if(index||part.noShop)l.shopfront=null;
  return {...input,rec:r,params:p,lay:l,_artPart:part};
 });
}
export function cantedFootprint(rec,width){
 let P=rec.footprint;
 const old=rec.footprint,fronts=rec.edgeRoles??[];
 for(let i=0;i<old.length;i++)if(fronts[i]==='front'&&fronts[(i+old.length-1)%old.length]==='front'){
  const c=old[i],a=old[(i+old.length-1)%old.length],b=old[(i+1)%old.length],la=Math.hypot(a[0]-c[0],a[1]-c[1]),lb=Math.hypot(b[0]-c[0],b[1]-c[1]);
  const cut=Math.min(width/Math.SQRT2,la/3,lb/3),A=c.map((x,k)=>x+(a[k]-x)*cut/la),B=c.map((x,k)=>x+(b[k]-x)*cut/lb),centre=old.reduce((s,p)=>s.map((x,k)=>x+p[k]/old.length),[0,0]);
  const side=p=>(B[0]-A[0])*(p[1]-A[1])-(B[1]-A[1])*(p[0]-A[0]),sign=side(centre)>0?1:-1,out=[];
  for(let j=0;j<P.length;j++){const p=P[j],q=P[(j+1)%P.length],d=side(p)*sign,e=side(q)*sign;if(d>=-EPS)out.push(p);if(d>EPS&&e< -EPS||d< -EPS&&e>EPS){const t=d/(d-e);out.push(p.map((x,k)=>x+(q[k]-x)*t));}}
  P=cleanRing(out);
 }return P;
}
export function recessedGlassCorners(rec,width,reveal){
 const P=rec.footprint,out=[];
 for(let i=0;i<P.length;i++){
  const c=P[i],a=P[(i+P.length-1)%P.length],b=P[(i+1)%P.length],
   la=Math.hypot(a[0]-c[0],a[1]-c[1]),lb=Math.hypot(b[0]-c[0],b[1]-c[1]),
   u=a.map((v,k)=>(v-c[k])/la),v=b.map((v,k)=>(v-c[k])/lb),
   w=Math.min(width,la/3,lb/3),d=Math.min(reveal,w/3),at=(x,z)=>c.map((q,k)=>q+u[k]*x+v[k]*z);
  out.push(at(w,0),at(w,d),at(d,d),at(d,w),at(0,w));
 }
 return cleanRing(out);
}
function authoredMassing(input){
 const {rec,kitRaw,params:p,lay}=input;if(rec._artPart||rec._artSkip||rec._floorOffset>0)return null;
 const family=kitRaw.family,frame=streetFrame(rec),{lo,hi,width:W,depth:D}=frame,cfg=KIT_RENDER.artFrench,parts=[],fallbacks=[];
 const rect=(key,x0,z0,x1,z1,extra={})=>{
  const polygon=carvedRect(frame,x0,z0,x1,z1),roof=family==='fr_villa'?{form:p.roof??lay.roof.form,pitch:p.roofPitch??lay.roof.pitch}:undefined;
  if(polygon.length>=3)parts.push({key,polygon,...(roof?{roof}:{}),...extra});
 };
 if(family==='fr_villa'&&p.plan&&p.plan!=='block'){
  if(W<cfg.minWidth||D<cfg.minDepth)return {kind:'villa',fallbacks:[p.plan+': footprint cannot host convex wings'],parts:[]};
  const cross=lo[1]+D*cfg.barFraction,wing=W*cfg.wingFraction;
  if(p.plan==='avant_corps'){
   const projection=Math.min(cfg.avantMax,Math.max(cfg.avantMin,(p.plinth??cfg.avantMin))),x0=(lo[0]+hi[0]-wing)/2;
   rect('main',lo[0],lo[1]+projection,hi[0],hi[1]);
   rect('avant_corps',x0,lo[1],x0+wing,lo[1]+D*cfg.avantDepth,{roof:{form:'gable',pitch:p.roofPitch??lay.roof.pitch}});
  }else if(p.plan==='L'||p.plan==='T'){
   rect('main',lo[0],cross,hi[0],hi[1]);const x0=p.plan==='L'?lo[0]:(lo[0]+hi[0]-wing)/2;
   rect('wing:'+p.plan,x0,lo[1],x0+wing,cross,{roof:{form:'gable',pitch:p.roofPitch??lay.roof.pitch}});
  }else if(p.plan==='tower_corner'){
   rect('main',lo[0],lo[1],hi[0],hi[1]);
   const heights=[lay.storeys.ground,...lay.storeys.upper,lay.storeys.upper.at(-1)??lay.storeys.ground];
   rect('tower_corner',lo[0],lo[1],lo[0]+cfg.towerM,lo[1]+cfg.towerM,{heights,roof:{form:'pyramid',pitch:p.roofPitch??lay.roof.pitch},noShop:true});
  }
  return {kind:'villa:'+p.plan,parts,fallbacks};
 }
 if(family==='temple'&&p.style!=='bare')return templePlan(input,frame);
 if(family==='civic'){
  const c=KIT_RENDER.artCivic,convex=isConvex(rec.footprint),plan=p.plan??'bar',school=p.programme==='school';
  const bay=p.bay??p.bayW??4,b=Math.min(school?c.schoolDepth:c.hospitalDepth,D*c.maxBarFraction,W*c.maxBarFraction);
  const full=[lay.storeys.ground,...lay.storeys.upper],raised=extra=>[...full.slice(0,-1),full.at(-1)+extra];
  const pavilion=p.style==='fr'&&p.pavilion,corner=p.style==='fr'&&p.cornerPavilions&&lay.edges[rec.frontEdge??0].bays.length>=9;
  const stair=p.style==='xhcn'&&p.stairTower,crown=p.style==='moi'&&p.roof==='crownHipRed';
  const complex=plan!=='bar'&&W>=c.minPlanWidth&&D>=c.minPlanDepth;
  if(complex&&convex){
   if(plan==='L'||plan==='T'||plan==='U'||plan==='courtyard'){
    rect('bar:rear',lo[0],hi[1]-b,hi[0],hi[1]);
    if(plan==='T')rect('wing:T',(lo[0]+hi[0]-b)/2,lo[1],(lo[0]+hi[0]+b)/2,hi[1]-b);
    else rect('wing:left',lo[0],lo[1],lo[0]+b,hi[1]-b);
    if(plan==='U'||plan==='courtyard')rect('wing:right',hi[0]-b,lo[1],hi[0],hi[1]-b);
    if(plan==='courtyard')rect('bar:front',lo[0]+b,lo[1],hi[0]-b,lo[1]+b);
   }else if(plan==='two_bars'){
    rect('bar:front',lo[0],lo[1],hi[0],lo[1]+b);rect('bar:rear',lo[0],hi[1]-b,hi[0],hi[1]);
   }else if(plan==='H'||plan==='two_blocks_link'){
    rect('block:left',lo[0],lo[1],lo[0]+b,hi[1]);rect('block:right',hi[0]-b,lo[1],hi[0],hi[1]);
    const link=plan==='H'?b:b*c.linkFraction,z=(lo[1]+hi[1]-link)/2;
    rect('link',lo[0]+b,z,hi[0]-b,z+link);
   }
  }else if(complex&&!convex){
   const mid=(lo[0]+hi[0])/2;
   rect('roof-break:left',lo[0],lo[1],mid,hi[1]);
   rect('roof-break:right',mid,lo[1],hi[0],hi[1],{heights:raised(c.surveyRoofStep)});
  }
  if(plan!=='bar'&&!complex)fallbacks.push(plan+': footprint below civic wing minimum');
  if(!parts.length&&(pavilion||corner||stair||crown))parts.push({key:'main',polygon:rec.footprint});
  if(!parts.length)return fallbacks.length?{kind:'civic',parts:[],fallbacks}:null;
  // A centre pavilion/tower belongs to an occupied bar. For U/L/H plans its
  // host may face the courtyard, behind the street-facing wing ends.
  const hostFront=x=>{
   const hits=[];
   for(const part of parts){const P=part.polygon.map(frame.local);
    for(let i=0;i<P.length;i++){
     const a=P[i],b=P[(i+1)%P.length];
     if(Math.abs(a[0]-x)<EPS)hits.push(a[1]);
     if((a[0]<x&&b[0]>x)||(a[0]>x&&b[0]<x))hits.push(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]));
    }
   }return hits.length?Math.min(...hits):lo[1];
  };
  if(pavilion||corner){
   const projection=p['pavilion.proj']??c.projection,extra=p['pavilion.extraH']??c.extraH;
   for(const part of parts){const Q=clipHalf(part.polygon.map(frame.local),1,lo[1]+projection,true);if(Q.length>=3)part.polygon=Q.map(frame.world);}
   const count=Math.min(lay.edges[rec.frontEdge??0].bays.length,p['pavilion.bays']??1),w=Math.min(W,bay*count),x=(lo[0]+hi[0]-w)/2;
   if(pavilion){const z=Math.max(lo[1],hostFront(x+w/2)-projection);
    rect('pavilion:central',x,z,x+w,z+Math.max(b,projection+c.joinM),
     {roof:{form:'flat'},top:{form:p['pavilion.top']??'pediment',height:extra}});
   }
   if(corner)for(const side of [0,1]){
    const width=Math.min(bay*1.5,W/4),x0=side?hi[0]-width:lo[0];rect('pavilion:corner:'+side,x0,lo[1],x0+width,lo[1]+b,
     {heights:raised(extra),roof:{form:'hip',pitch:lay.roof.pitch??27}});
   }
  }
  if(stair){const w=Math.min(bay,W*c.stairWidthFraction),x=p['stairTower.pos']==='centre'?(lo[0]+hi[0]-w)/2:lo[0],z=hostFront(x+w/2);
   rect('stairTower',x,z,x+w,Math.min(hi[1],z+Math.min(b,D)),{heights:raised(c.stairExtraH),params:{_artStair:true},roof:{form:'flat'}});
  }
  if(crown){const w=Math.min(c.crownWidth,W*c.crownFraction),d=Math.min(c.crownDepth,D),x=(lo[0]+hi[0]-w)/2;
   const z=hostFront(x+w/2);
   rect('red-hip-crown',x,z,x+w,Math.min(hi[1],z+d),{heights:[c.crownBaseH],bottom:lay.eave,noFacade:true,noShop:true,
    params:{roofToken:'civ.roof.tile_red'},roof:{form:'hip',pitch:c.crownPitch}});
  }
  return {kind:'civic:'+plan,parts,fallbacks,realFootprintWins:!convex};
 }
 if(family==='highrise_new'&&(p.corner==='chamfer'||p.corner==='glazed')){
  if(p.corner==='glazed'&&!isConvex(rec.footprint))return {kind:'tower:glazed',parts:[],fallbacks:['glazed: concave survey keeps the solid corner']};
  const polygon=p.corner==='glazed'?recessedGlassCorners(rec,KIT_RENDER.artHighrise.glazedCornerM,KIT_RENDER.artHighrise.glazedRevealM):
   cantedFootprint({...rec,edgeRoles:rec.footprint.map(()=> 'front')},Math.SQRT2*KIT_RENDER.artHighrise.chamferM);
  if(polygon.length>=3)return {kind:'tower:'+p.corner,parts:[{key:'corner:'+p.corner,polygon,allowPodium:true}],fallbacks:[]};
 }
 if(family==='fr_shop'){
  const polygon=cantedFootprint(rec,cfg.cantedBayM),canted=polygon.length!==rec.footprint.length||polygon.some((q,i)=>q.some((v,k)=>v!==rec.footprint[i]?.[k]));
  if(p.retrofit==='added_floor'&&rec.floors>=2){
   const heights=[lay.storeys.ground,...lay.storeys.upper],lower=heights.slice(0,-1),top=heights.at(-1),cut=lo[1]+cfg.addedSetbackM;
   const upper=clipHalf(polygon.map(frame.local),1,cut,true).map(frame.world);
   if(upper.length>=3&&Math.abs(signedArea(upper))>=cfg.minAddedArea){
    parts.push({key:'original',polygon,heights:lower,roof:{form:'flat'},secondaryBase:true});
    parts.push({key:'added_floor',polygon:upper,heights:[top],bottom:lower.reduce((a,b)=>a+b,0),floorOffset:lower.length,roof:{form:'flat'},parapet:.18,noShop:true,
     params:{_artModern:true,wall:'tn_paint_smooth',paint:'#64747C',win:'t9_windows_a/alu_blue',
      balcony:'none',pilasters:'none',consoles:false,parapet:'none'}});
    return {kind:'shop:added_floor',parts,canted,fallbacks};
   }fallbacks.push('added_floor: insufficient upper footprint');
  }
  if(canted)return {kind:'shop:canted_corner',parts:[{key:'canted_corner',polygon}],canted,fallbacks};
  if(fallbacks.length)return {kind:'shop',parts:[],fallbacks};
 }
 return null;
}

// Temple zones are packed from the street inward; scarce depth removes optional
// zones in the specified order, before any hall-plan fallback is considered.
function templePlan(input,frame){
 const {rec,params:p,lay}=input,c=KIT_RENDER.artTemple,{lo,hi,width:W,depth:D}=frame,
  style=p.style??'mieu',parts=[],fallbacks=[],anchors=[],survived=[],dropped=[],modern=style==='modern';
 const rect=(key,x0,z0,x1,z1,extra={})=>{const polygon=carvedRect(frame,x0,z0,x1,z1);if(polygon.length>=3){parts.push({key,polygon,...extra});survived.push(key);return true;}fallbacks.push(key+': no footprint area');return false;};
 let plan=p.plan??'nhat',mainDepth=p['hall.depth']??(style==='mieu'?c.mieuDepth:modern?c.modernDepth:c.hallDepth),
  rearDepth=plan==='dinh'?c.sanctuaryDepth:plan==='cong'?c.hallDepth:0,
  frontDepth=style==='chua'?c.frontDepth:0,
  yard=style==='mieu'?c.mieuYard:c.yardDepth,gate=style==='mieu'||p.gate==='none'?0:c.gateDepth,
  ancestors=style==='chua'?c.ancestorsDepth:0,garden=style==='chua'&&p.stupas>0?c.gardenDepth:0,
  bell=style==='chua'&&p.bell,link=rearDepth?c.linkDepth:0;
 const needed=()=>gate+yard+frontDepth+mainDepth+rearDepth+link+ancestors+garden;
 if(needed()>D&&garden){garden=0;dropped.push('stupa garden');}
 if(needed()>D&&ancestors){ancestors=0;dropped.push('ancestors hall');}
 if(needed()>D&&bell){bell=false;dropped.push('bell pavilion');}
 if(needed()>D&&yard){yard=0;dropped.push('yard');}
 if(needed()>D&&gate){gate=0;dropped.push('gate');}
 if(needed()>D&&rearDepth){fallbacks.push(plan+': insufficient depth; single hall');plan='nhat';rearDepth=0;link=0;}
 if(needed()>D&&frontDepth){fallbacks.push('front hall: insufficient depth; main hall retained');frontDepth=0;}
 if(mainDepth>D){fallbacks.push('main hall: surveyed depth below authored minimum');mainDepth=D;}
 const hallH=style==='mieu'?Math.min(c.mieuH,lay.eave):p['hall.colH']??lay.storeys.ground,
  tiers=modern?p.roof==='triple'?3:2:p.roof==='double'?2:1,
  span=Math.min(W,(p['hall.bays']??0)*(p['hall.bayW']??0)||W*c.hallWidthFraction),x0=(lo[0]+hi[0]-span)/2,
  podium=modern?c.podiumMin+(c.podiumMax-c.podiumMin)*Math.max(0,Math.min(1,((p.lift??1.1)-.9)/.5)):0;
 const hall=(key,x,z,w,d,extra={})=>rect(key,x,z,x+w,z+d,{heights:[hallH],bottom:podium,tiers,
  params:{_artHall:true,...(tiers>1?{_roofCutM:c.skirtH}:{})},roof:{form:'vnRoof'},...extra});
 let z=lo[1];
 if(gate){const w=Math.min(c.gateWidth,W);rect('gate',((lo[0]+hi[0])-w)/2,z,((lo[0]+hi[0])+w)/2,z+gate,
  {structure:'gate',gate:modern?'modern':p.gate,heights:[modern?c.modernGateH:c.gateH],roof:{form:'vnRoof'}});z+=gate;}
 if(yard){rect(p.pond?'pond':'yard',lo[0],z,hi[0],z+yard,{structure:p.pond?'pond':'yard',heights:[c.yardH],noFacade:true});
  if(bell){const w=Math.min(c.bellM,W*c.sideWidthFraction);rect('bell',lo[0],z,lo[0]+w,z+Math.min(w,yard),{structure:'bell',heights:[c.bellH],roof:{form:'vnRoof'}});}
  if(style==='chua')for(const sign of [-1,1]){const q=frame.world([(lo[0]+hi[0])/2+sign*W*c.bonsaiFraction,z+yard/2]);anchors.push({kind:'bonsai',at:[q[0],rec.groundHeight??0,q[1]]});}
  if(modern&&p.statue){const w=Math.min(c.statueM,W/4);rect('statue',(lo[0]+hi[0]-w)/2,z,(lo[0]+hi[0]+w)/2,z+w,{structure:'statue',heights:[c.statueH],noFacade:true});}
  z+=yard;
 }
 if(frontDepth){hall('front_hall',x0,z,span,frontDepth);z+=frontDepth;}
 if(podium)rect('podium',x0,z,x0+span,z+mainDepth,{structure:'podium',heights:[podium],noFacade:true});
 hall('main_hall',x0,z,span,mainDepth);
 if(modern&&W-span>=2*c.sideBarM)for(const side of [0,1]){
  const x=side?hi[0]-c.sideBarM:lo[0];rect('side_bar:'+side,x,z,x+c.sideBarM,z+mainDepth,
   {heights:[hallH*c.sideBarHeight],roof:{form:'flat'},params:{_artHall:false},noFacade:true});
 }
 z+=mainDepth;
 if(rearDepth){const linkW=Math.min(span*c.linkWidthFraction,c.linkWidth);
  hall('link',(lo[0]+hi[0]-linkW)/2,z,linkW,link,{tiers:1,roof:{form:'gable'}});z+=link;
  const w=plan==='dinh'?span*c.sanctuaryWidth:span;
  hall('rear_sanctuary',(lo[0]+hi[0]-w)/2,z,w,rearDepth,{roof:{form:'vnRoof',...(plan==='dinh'?{axis:0}:{})}});z+=rearDepth;
 }
 if(ancestors){hall('ancestors_hall',x0,z,span,ancestors,{tiers:1});z+=ancestors;}
 if(garden){
  const count=Math.max(0,Math.min(3,p.stupas??0)),size=Math.min(c.stupaM,W/Math.max(1,count));
  for(let i=0;i<count;i++){
   const x=lo[0]+(W-size)*(count===1?1:i/(count-1));rect('stupa:'+i,x,z,x+size,z+Math.min(size,garden),{structure:'stupa',heights:[c.stupaTierH],noFacade:true,stupaIndex:i});
  }
 }
 if(style==='mieu'){const q=frame.world([hi[0]-Math.min(W/4,1),hi[1]-.2]);anchors.push({kind:'tree',source:'mieu',at:[q[0],rec.groundHeight??0,q[1]]});}
 const skew=p.axisSkewOn?p.axisSkew??0:0;
 if(skew&&isConvex(rec.footprint)){
  const centre=frame.world([(lo[0]+hi[0])/2,(lo[1]+hi[1])/2]),angle=skew*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle),rotate=q=>[centre[0]+(q[0]-centre[0])*cos-(q[1]-centre[1])*sin,centre[1]+(q[0]-centre[0])*sin+(q[1]-centre[1])*cos];
  for(const part of parts)part.polygon=intersectConvex(part.polygon.map(rotate),rec.footprint);
  for(const anchor of anchors){const q=rotate([anchor.at[0],anchor.at[2]]);anchor.at=[q[0],anchor.at[1],q[1]];}
 }else if(skew)fallbacks.push('axisSkew: non-convex survey retained');
 const contains=q=>{
  let inside=false;for(let i=0,j=rec.footprint.length-1;i<rec.footprint.length;j=i++){
   const a=rec.footprint[i],b=rec.footprint[j];
   if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }return inside;
 };
 for(let i=anchors.length-1;i>=0;i--)if(!contains([anchors[i].at[0],anchors[i].at[2]])){
  fallbacks.push(anchors[i].kind+': anchor outside surveyed footprint');anchors.splice(i,1);
 }
 const axis=frame.world([(lo[0]+hi[0])/2,lo[1]]);
 anchors.push({kind:'axis',visible:false,at:[axis[0],rec.groundHeight??0,axis[1]],yaw:skew});
 return {kind:'temple:'+style,parts:parts.filter(p=>p.polygon.length>=3),anchors,fallbacks,dropped,survived,plan,axisSkew:skew};
}
export function intersectConvex(P,clip){
 const sign=signedArea(clip)>0?1:-1;
 for(let i=0;i<clip.length&&P.length;i++){
  const a=clip[i],b=clip[(i+1)%clip.length],side=p=>sign*((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])),out=[];
  for(let j=0;j<P.length;j++){const p=P[j],q=P[(j+1)%P.length],d=side(p),e=side(q);if(d>=-EPS)out.push(p);if(d>EPS&&e< -EPS||d< -EPS&&e>EPS){const t=d/(d-e);out.push(p.map((x,k)=>x+(q[k]-x)*t));}}
  P=cleanRing(out);
 }return P;
}

/** Clip a 3D face against an extruded footprint, preserving interpolated height.
 * Triangular cells handle concave surveys without treating their hull as land. */
export function clipFootprintFaces(faces,P,triangulate){
 const cells=isConvex(P)?[P]:triangulate(P).map(t=>t.map(i=>P[i])),result=[];
 for(const face of faces)for(const cell of cells){
  let vertices=face.vertices;const sign=signedArea(cell)>0?1:-1;
  for(let i=0;i<cell.length&&vertices.length>=3;i++){
   const a=cell[i],b=cell[(i+1)%cell.length],side=q=>sign*((b[0]-a[0])*(q[2]-a[1])-(b[1]-a[1])*(q[0]-a[0])),out=[];
   for(let j=0;j<vertices.length;j++){
    const p=vertices[j],q=vertices[(j+1)%vertices.length],d=side(p),e=side(q);
    if(d>=-EPS)out.push(p);
    if(d>EPS&&e< -EPS||d< -EPS&&e>EPS){const t=d/(d-e);out.push(p.map((x,k)=>x+(q[k]-x)*t));}
   }
   vertices=out.filter((v,j)=>!j||Math.hypot(...v.map((x,k)=>x-out[j-1][k]))>EPS);
  }
  const {part,...metadata}=face;
  if(vertices.length>=3)result.push({...metadata,vertices});
 }
 return result;
}

/** Module trim cannot overrun a newly carved bay's end onto its neighbour. */
export function clipBayFaces(faces,frame,x0,x1){
 const project=p=>(p[0]-frame.origin[0])*frame.u[0]+(p[2]-frame.origin[2])*frame.u[2];
 return faces.map(face=>{
  let vertices=face.vertices;
  for(const [limit,sign]of [[x0,1],[x1,-1]]){
   const out=[];
   for(let i=0;i<vertices.length;i++){
    const p=vertices[i],q=vertices[(i+1)%vertices.length],d=(project(p)-limit)*sign,e=(project(q)-limit)*sign;
    if(d>=-EPS)out.push(p);
    if(d>EPS&&e< -EPS||d< -EPS&&e>EPS){const t=d/(d-e);out.push(p.map((x,k)=>x+(q[k]-x)*t));}
   }
   vertices=out;
  }
  const {part,...metadata}=face;
  return {...metadata,vertices};
 }).filter(f=>f.vertices.length>=3);
}

export function simplePolygon(P){
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 for(let i=0;i<P.length;i++)for(let j=i+2;j<P.length;j++){
  if(i===0&&j===P.length-1)continue;const a=P[i],b=P[(i+1)%P.length],c=P[j],d=P[(j+1)%P.length];
  if(cross(a,b,c)*cross(a,b,d)<-EPS&&cross(c,d,a)*cross(c,d,b)<-EPS)return false;
 }
 return P.length>=3&&Math.abs(signedArea(P))>EPS;
}
export function buildingMassing(input){
 const composition=authoredMassing(input);
 if(composition?.parts.some(part=>!simplePolygon(part.polygon)))return {...composition,parts:[],fallbacks:[...composition.fallbacks,'composition: disconnected/degenerate surveyed intersection']};
 return composition;
}
/** Convex wavefront inset: short bevel edges disappear instead of inverting. */
export function convexInset(P,distance){
 if(!isConvex(P))return null;let out=P;const sign=signedArea(P)>0?1:-1;
 for(let i=0;i<P.length&&out.length;i++){
  const a=P[i],b=P[(i+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),side=q=>sign*((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]))/L-distance,Q=[];
  for(let j=0;j<out.length;j++){const p=out[j],q=out[(j+1)%out.length],d=side(p),e=side(q);if(d>=-EPS)Q.push(p);if(d>EPS&&e< -EPS||d< -EPS&&e>EPS){const t=d/(d-e);Q.push(p.map((x,k)=>x+(q[k]-x)*t));}}
  out=cleanRing(Q);
 }return out;
}
