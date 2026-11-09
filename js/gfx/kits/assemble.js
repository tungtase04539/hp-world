// LOD0 interpreter. Inputs and outputs are data; no renderer or scene dependency.
import {normalizeKit,expandModule,resolveMaterial,profileAllows} from './dialects.js';
import {hash32} from './variant.js';
import {layout as footprintLayout} from './grammar.js';
import {assemble as assembleFront,shopfrontSlots,slotFamily,chooseFront,shopfrontData,shopLightGrid} from './shopfront.js';
import {KIT_RENDER} from './render_consts.js';
import {convexSkeleton} from './skeleton.js';
import {buildingMassing,componentInputs,convexInset,clipBayFaces,clipFootprintFaces,streetFrame} from './massing.js';
import {highriseCrown} from './highrise.js';
import {templeStructure} from './temple.js';
import {nightRuleIndex,windowKey,windowSpec,NIGHT_RULES,nightBrightness} from './night.js';
const EPS=1e-8,UP=[0,1,0],TAU=2*Math.PI;
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(Math.hypot(...a)||1)),lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const area=P=>P.reduce((s,a,i)=>{const b=P[(i+1)%P.length],o=P[0];return s+(a[0]-o[0])*(b[1]-o[1])-(b[0]-o[0])*(a[1]-o[1]);},0)/2;
const stream=(id,purpose)=>hash32(id+':'+purpose)/4294967296;
function orient(vertices,normal){if(vertices.length>=3&&dot(cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0])),normal)<0)return [...vertices].reverse();return vertices;}
function face(vertices,normal,meta={}){return {vertices:orient(vertices,normal),normal,...meta};}
/** The winding/outward calculation is the one in XB1 grammar.layout's slot frame. */
export function edgeFrames(rec,lay){
 const P=rec.footprint,winding=P.reduce((sum,a,i)=>sum+a[0]*P[(i+1)%P.length][1]-P[(i+1)%P.length][0]*a[1],0);
 return lay.edges.map(e=>{const a=P[e.edge],b=P[(e.edge+1)%P.length],dx=(b[0]-a[0])/e.length,dz=(b[1]-a[1])/e.length,outward=winding>0?[dz,0,-dx]:[-dz,0,dx];return {origin:[a[0],rec.groundHeight??0,a[1]],u:[dx,0,dz],out:outward,edge:e.edge,length:e.length};});
}
const transform=(f,p)=>add(f.origin,add(mul(f.u,p[0]),[f.out[0]*p[2],p[1],f.out[2]*p[2]]));
function rotate(p,rot){let [x,y,z]=p;const [rx,ry,rz]=rot.map(d=>d*Math.PI/180);let c=Math.cos(rz),s=Math.sin(rz);[x,y]=[c*x-s*y,s*x+c*y];c=Math.cos(ry);s=Math.sin(ry);[x,z]=[c*x+s*z,-s*x+c*z];c=Math.cos(rx);s=Math.sin(rx);return [x,c*y-s*z,s*y+c*z];}
function partTransform(p,q){const r=rotate(q,p.rot||[0,0,0]),f=p.frame;return f?add(p.centre,add(mul(f.u,r[0]),add(mul(UP,r[1]),mul(f.out,r[2])))):add(p.centre,r);}
export function primitiveFaces(p){
 if(p.shape==='mesh')return p.meshFaces.map(f=>({...f,part:p,shell:!!p.shell,key:p.key+':'+f.key}));
 const s=p.size,meta={part:p,key:p.key,matRef:p.matRef,texRef:p.texRef,colourRef:p.colourRef,cell:p.cell,mode:p.mode,role:p.role,reveal:!!p.reveal,shelter:p.shelter||0},out=[];
 const push=(verts,n)=>{if(p.omitBack&&n[0]===0&&n[1]===0&&n[2]===-1)return;const wanted=unit(sub(partTransform(p,n),p.centre));out.push(face(verts.map(q=>partTransform(p,q)),wanted,meta));};
 if(p.shape==='plane'){const [w,h]=s;push([[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0]],[0,0,1]);}
 else if(p.shape==='box'){
  const [w,h,d]=s,[x,y,z]=[w/2,h/2,d/2];
  if(p.wedge){push([[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z]],[0,0,-1]);push([[-x,-y,-z],[-x,y,-z],[-x,-y,z]],[-1,0,0]);push([[x,-y,-z],[x,-y,z],[x,y,-z]],[1,0,0]);push([[-x,y,-z],[x,y,-z],[x,-y,z],[-x,-y,z]],[0,1,1]);push([[-x,-y,-z],[-x,-y,z],[x,-y,z],[x,-y,-z]],[0,-1,0]);}
  else for(const [verts,n]of [
   [[[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]],[0,0,1]],[[[x,-y,-z],[-x,-y,-z],[-x,y,-z],[x,y,-z]],[0,0,-1]],
   [[[x,-y,z],[x,-y,-z],[x,y,-z],[x,y,z]],[1,0,0]],[[[-x,-y,-z],[-x,-y,z],[-x,y,z],[-x,y,-z]],[-1,0,0]],
   [[[-x,y,z],[x,y,z],[x,y,-z],[-x,y,-z]],[0,1,0]],[[[-x,-y,-z],[x,-y,-z],[x,-y,z],[-x,-y,z]],[0,-1,0]],
  ])push(verts,n);
 }else if(p.shape==='cyl'){
  const [rt,rb,h]=s,n=p.segments||12;for(let i=0;i<n;i++){const a=i*TAU/n,b=(i+1)*TAU/n,A=[Math.cos(a),Math.sin(a)],B=[Math.cos(b),Math.sin(b)];push([[A[0]*rb,-h/2,A[1]*rb],[B[0]*rb,-h/2,B[1]*rb],[B[0]*rt,h/2,B[1]*rt],[A[0]*rt,h/2,A[1]*rt]],[(A[0]+B[0])/2,(rb-rt)/h,(A[1]+B[1])/2]);if(rt>0)push([[0,h/2,0],[A[0]*rt,h/2,A[1]*rt],[B[0]*rt,h/2,B[1]*rt]],[0,1,0]);if(rb>0)push([[0,-h/2,0],[B[0]*rb,-h/2,B[1]*rb],[A[0]*rb,-h/2,A[1]*rb]],[0,-1,0]);}
 }
 return out;
}
export function triangulate(P){
 // Keep all successful legacy triangulations (including their triangle order).
 // A clipped concave ring may have an overlapping boundary at the cut plane.
 // Retry from the original indices: a vertex touching an ear must block it.
 return triangulateRing(P,false)||triangulateRing(P,true);
}
function triangulateRing(P,inclusive){
 const sign=area(P)>0?1:-1,ids=P.map((_,i)=>i),out=[],side=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);let guard=P.length*P.length;const threshold=inclusive?-EPS:EPS;
 // Clipping introduces points in the middle of straight edges. Removing those
 // before ear clipping preserves area and avoids charging redundant triangles.
 for(let changed=true;changed&&ids.length>3;){changed=false;for(let i=0;i<ids.length;i++){const a=P[ids[(i+ids.length-1)%ids.length]],b=P[ids[i]],c=P[ids[(i+1)%ids.length]];if(Math.abs(side(a,b,c))<=EPS&&(a[0]-b[0])*(c[0]-b[0])+(a[1]-b[1])*(c[1]-b[1])<=EPS){ids.splice(i,1);changed=true;break;}}}
 while(ids.length>3&&guard-->0){let found=false;for(let i=0;i<ids.length;i++){const a=ids[(i+ids.length-1)%ids.length],b=ids[i],c=ids[(i+1)%ids.length];if(sign*side(P[a],P[b],P[c])<=EPS)continue;const inside=ids.some(q=>q!==a&&q!==b&&q!==c&&sign*side(P[a],P[b],P[q])>threshold&&sign*side(P[b],P[c],P[q])>threshold&&sign*side(P[c],P[a],P[q])>threshold);if(inside)continue;out.push([a,b,c]);ids.splice(i,1);found=true;break;}if(!found){const i=ids.findIndex((b,i)=>Math.abs(side(P[ids[(i+ids.length-1)%ids.length]],P[b],P[ids[(i+1)%ids.length]]))<=EPS);if(i<0){if(!inclusive)return null;throw Error('Footprint cannot be triangulated');}ids.splice(i,1);}}
 if(ids.length===3)out.push([...ids]);return out;
}
function insetRing(P,frames,thickness){
 return P.map((p,i)=>{const prev=(i+P.length-1)%P.length,a=frames[prev],b=frames[i],A=[p[0]-a.out[0]*thickness,p[1]-a.out[2]*thickness],B=[p[0]-b.out[0]*thickness,p[1]-b.out[2]*thickness],u=[a.u[0],a.u[2]],v=[b.u[0],b.u[2]],den=u[0]*v[1]-u[1]*v[0];if(Math.abs(den)<EPS)return B;const d=[B[0]-A[0],B[1]-A[1]],t=(d[0]*v[1]-d[1]*v[0])/den;return [A[0]+u[0]*t,A[1]+u[1]*t];});
}
function subtractOpening(panel,hole){const x0=Math.max(panel.x0,hole.x0),x1=Math.min(panel.x1,hole.x1),y0=Math.max(panel.y0,hole.y0),y1=Math.min(panel.y1,hole.y1);if(x1<=x0+EPS||y1<=y0+EPS)return [panel];return [{x0:panel.x0,x1:panel.x1,y0:panel.y0,y1:y0},{x0:panel.x0,x1:panel.x1,y0:y1,y1:panel.y1},{x0:panel.x0,x1:x0,y0,y1},{x0:x1,x1:panel.x1,y0,y1}].filter(r=>r.x1-r.x0>EPS&&r.y1-r.y0>EPS);}
function wallGeometry(rec,lay,frames,inner,edge,bottom,top,openings,thickness){
 const e=lay.edges[edge],f=frames[edge],P=rec.footprint,n=(edge+1)%P.length,L=e.length,outerStart=P[edge],outerEnd=P[n],innerStart=inner[edge],innerEnd=inner[n],ground=rec.groundHeight??0;
 const outer=(x,y)=>transform(f,[x,y,0]),inside=(x,y)=>{const p=lerp(innerStart,innerEnd,x/L);return [p[0],y+ground,p[1]];};
 const holes=openings.filter(o=>o.y1>bottom+EPS&&o.y0<top-EPS).map(o=>({...o,y0:Math.max(bottom,o.y0),y1:Math.min(top,o.y1)}));
 let panels=[],offset=0;for(const bay of e.bays.length?e.bays:[{w:L}]){let q=[{x0:offset,x1:offset+bay.w,y0:bottom,y1:top}];for(const hole of holes)q=q.flatMap(r=>subtractOpening(r,hole));panels.push(...q);offset+=bay.w;}
 const meta={matRef:'wall',texRef:null,role:e.role,edge,mode:0,key:'wall:'+edge+':'+bottom};const faces=[];
 for(const r of panels){const c=[[r.x0,r.y0],[r.x1,r.y0],[r.x1,r.y1],[r.x0,r.y1]];faces.push(face(c.map(([x,y])=>outer(x,y)),f.out,meta));faces.push(face(c.map(([x,y])=>inside(x,y)),mul(f.out,-1),{...meta,interior:true}));}
 // Mitered horizontal rings: a neighbouring edge reuses exactly the same inner corner.
 for(const [y,normal]of [[bottom,mul(UP,-1)],[top,UP]]){const intervals=[0,L,...holes.filter(o=>Math.abs((y===bottom?o.y0:o.y1)-y)<EPS).flatMap(o=>[o.x0,o.x1])].sort((a,b)=>a-b);for(let j=1;j<intervals.length;j++){const a=intervals[j-1],b=intervals[j];if(b-a<EPS||holes.some(o=>a>=o.x0-EPS&&b<=o.x1+EPS&&(y===bottom?o.y0<=y+EPS:o.y1>=y-EPS)))continue;faces.push(face([outer(a,y),outer(b,y),inside(b,y),inside(a,y)],normal,meta));}}
 for(const o of holes){const d=o.inset||thickness,reveal=(x,y)=>transform(f,[x,y,-d]),rmeta={...meta,reveal:true,key:meta.key+':reveal'};
  if(o.inset>EPS){faces.push(face([outer(o.x0,o.y0),outer(o.x0,o.y1),reveal(o.x0,o.y1),reveal(o.x0,o.y0)],f.u,rmeta));faces.push(face([outer(o.x1,o.y1),outer(o.x1,o.y0),reveal(o.x1,o.y0),reveal(o.x1,o.y1)],mul(f.u,-1),rmeta));faces.push(face([outer(o.x0,o.y1),outer(o.x1,o.y1),reveal(o.x1,o.y1),reveal(o.x0,o.y1)],mul(UP,-1),rmeta));if(o.y0>bottom+EPS)faces.push(face([outer(o.x1,o.y0),outer(o.x0,o.y0),reveal(o.x0,o.y0),reveal(o.x1,o.y0)],UP,rmeta));}
 }
 return {wall:{edge,length:L,bottom,top,thickness,outerStart,outerEnd,innerStart,innerEnd,bays:e.bays,openings:holes,panels},faces};
}
export const canonicalRoof=form=>/sawtooth/i.test(form)?'sawtooth':/monitor/i.test(form)?'monitor':/mansard/i.test(form)?'mansard':/vnRoof|curved|single|double|triple/i.test(form)?'vnRoof':/hip|pyramid/i.test(form)?'hip_tile':/gable|ngoi/i.test(form)?'gable':/mono|lean|shed/i.test(form)?'shed':'flat';
function clipAt(poly,axis,value,keepAbove){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=(a[axis]-value)*(keepAbove?1:-1),db=(b[axis]-value)*(keepAbove?1:-1);if(da>=-EPS)out.push(a);if((da>EPS&&db<-EPS)||(da<-EPS&&db>EPS))out.push(lerp(a,b,da/(da-db)));}return out;}
function splitBy(poly,axis,breaks){let polys=[poly];for(const value of breaks){polys=polys.flatMap(q=>{if(Math.min(...q.map(p=>p[axis]))>=value-EPS||Math.max(...q.map(p=>p[axis]))<=value+EPS)return [q];return [clipAt(q,axis,value,false),clipAt(q,axis,value,true)].filter(p=>p.length>=3&&Math.abs(area(p))>EPS);});}return polys;}
function distanceEdge(p,a,b){const d=[b[0]-a[0],b[1]-a[1]],l=d[0]*d[0]+d[1]*d[1],t=l?Math.max(0,Math.min(1,((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1])/l)):0;return Math.hypot(p[0]-a[0]-d[0]*t,p[1]-a[1]-d[1]*t);}
export function roofGeometry(rec,lay,frame,params,profile){
 const P=rec.footprint.map(p=>{const d=[p[0]-frame.origin[0],0,p[1]-frame.origin[2]];return [dot(d,frame.u),dot(d,frame.out)];}),xs=P.map(p=>p[0]),zs=P.map(p=>p[1]),lo=[Math.min(...xs),Math.min(...zs)],hi=[Math.max(...xs),Math.max(...zs)],span=hi.map((x,i)=>x-lo[i]),axis=lay.roof.axis??(span[0]<=span[1]?0:1),along=1-axis,middle=(lo[axis]+hi[axis])/2,half=span[axis]/2;
 const form=canonicalRoof(lay.roof.form),skeleton=form==='hip_tile'?convexSkeleton(P):null,pitch=(form==='mansard'?params['mansard.pitch']??KIT_RENDER.mansardPitch:lay.roof.pitch??params.roofPitch??params.pitch??KIT_RENDER.roofPitch)*Math.PI/180,slope=Math.tan(pitch),base=lay.eave,thick=KIT_RENDER.roofThickness,breaks=[[],[]];
 if(['gable','hip_tile','mansard','monitor'].includes(form))breaks[axis].push(middle);
 if(form==='hip_tile'&&!skeleton){breaks[along].push((lo[along]+hi[along])/2);for(let i=1;i<KIT_RENDER.hipSubdivisions;i++)for(let a=0;a<2;a++)breaks[a].push(lo[a]+span[a]*i/KIT_RENDER.hipSubdivisions);}
 if(form==='mansard'){const run=Math.min(half,(params.upperH||lay.storeys.upper[0]||lay.storeys.ground)/slope);breaks[axis].push(lo[axis]+run,hi[axis]-run);}
 if(form==='sawtooth'){for(let x=lo[axis]+KIT_RENDER.sawtoothSpan;x<hi[axis]-EPS;x+=KIT_RENDER.sawtoothSpan)breaks[axis].push(x);for(let x=lo[axis]+KIT_RENDER.sawtoothSpan*Math.tan(KIT_RENDER.sawtoothSteep*Math.PI/180)/(Math.tan(KIT_RENDER.sawtoothShallow*Math.PI/180)+Math.tan(KIT_RENDER.sawtoothSteep*Math.PI/180));x<hi[axis]-EPS;x+=KIT_RENDER.sawtoothSpan)breaks[axis].push(x);}
 if(form==='monitor')breaks[axis].push(middle-half*KIT_RENDER.monitorWidthFraction,middle+half*KIT_RENDER.monitorWidthFraction);
 if(form==='vnRoof'){
  const [ns,nt]=KIT_RENDER.roofSegments[profile];
  for(let j=1;j<ns;j++)breaks[along].push(lo[along]+span[along]*j/ns);
  for(let j=1;j<nt;j++)breaks[axis].push(lo[axis]+span[axis]*j/nt);
  breaks[axis].push(middle); // split the odd middle strip at its actual ridge
 }
 const polygons=skeleton?skeleton.polygons:[];if(!skeleton)for(const t of triangulate(P)){for(const q of splitBy(t.map(i=>P[i]),0,[...new Set(breaks[0])].sort((a,b)=>a-b)))for(const r of splitBy(q,1,[...new Set(breaks[1])].sort((a,b)=>a-b)))polygons.push(r);}
 const height=(p,region)=>{const a=p[axis],edgeDistance=Math.max(0,Math.min(a-lo[axis],hi[axis]-a));
  if(form==='flat')return 0;if(form==='shed')return (a-lo[axis])*slope;if(form==='gable')return edgeDistance*slope;
  if(form==='hip_tile')return (skeleton?skeleton.height(p):Math.min(...P.map((a,i)=>distanceEdge(p,a,P[(i+1)%P.length]))))*slope;
  if(form==='mansard')return Math.min(params.upperH||lay.storeys.upper[0]||lay.storeys.ground,edgeDistance*slope);
  if(form==='sawtooth'){const start=lo[axis]+Math.floor((region[axis]-lo[axis])/KIT_RENDER.sawtoothSpan)*KIT_RENDER.sawtoothSpan,t=a-start,peak=KIT_RENDER.sawtoothSpan*Math.tan(KIT_RENDER.sawtoothSteep*Math.PI/180)/(Math.tan(KIT_RENDER.sawtoothShallow*Math.PI/180)+Math.tan(KIT_RENDER.sawtoothSteep*Math.PI/180));return t<=peak?t*Math.tan(KIT_RENDER.sawtoothShallow*Math.PI/180):(KIT_RENDER.sawtoothSpan-t)*Math.tan(KIT_RENDER.sawtoothSteep*Math.PI/180);}
  if(form==='monitor'){if(Math.abs(region[axis]-middle)<half*KIT_RENDER.monitorWidthFraction-EPS)return edgeDistance*slope+KIT_RENDER.monitorRise;return edgeDistance*slope;}
  const q=Math.abs(a-middle)/Math.max(EPS,half),rise=params['roofParams.rise']??params.rise??span[axis]*KIT_RENDER.templeRise,lift=params['roofParams.lift']??params.lift??KIT_RENDER.roofLift,flare=params['roofParams.flare']??params.flare??KIT_RENDER.roofFlare,sag=params['roofParams.sag']??params.sag??KIT_RENDER.roofSag,c=Math.abs(p[along]-(lo[along]+hi[along])/2)/Math.max(EPS,span[along]/2);
  // A monotone slope eases into the lifted eave; the ridge is a straight line.
  // The former sum could turn uphill again near q=1 and fold skirt layers.
  const eaveLift=Math.min(rise*.45,lift*c*c),curve=Math.max(1,1+flare+sag),
   roofH=eaveLift+(rise-eaveLift)*(1-q)**curve;
  return params._roofCutM==null?roofH:Math.min(roofH,params._roofCutM);
 };
 const faces=[],surfaces=[],edgeMap=new Map(),key=p=>p.map(x=>x.toFixed(6)).join(',');
 for(const poly of polygons){const region=[poly.reduce((s,p)=>s+p[0],0)/poly.length,poly.reduce((s,p)=>s+p[1],0)/poly.length];for(let j=1;j<poly.length-1;j++){
  const t=[poly[0],poly[j],poly[j+1]];if(Math.abs(area(t))<EPS)continue;const top=t.map(p=>transform(frame,[p[0],base+thick+height(p,region),p[1]])),bottom=t.map(p=>transform(frame,[p[0],base,p[1]]));
  const sf=face(top,UP,{surface:true,role:'roof',matRef:'roof',mode:2});faces.push(sf,face(bottom,mul(UP,-1),{surface:false,role:'roof',matRef:'roof',mode:2}));surfaces.push(sf);
  for(let i=0;i<3;i++){const A=t[i],B=t[(i+1)%3],edge=[key(A),key(B)].sort().join('|'),row={a:A,b:B,va:top[i],vb:top[(i+1)%3]};if(!edgeMap.has(edge))edgeMap.set(edge,[]);edgeMap.get(edge).push(row);}
 }}
 for(const rows of edgeMap.values()){
  if(rows.length===2){const [a,b]=rows;if(Math.abs(a.va[1]-(key(a.a)===key(b.a)?b.va[1]:b.vb[1]))<EPS)continue;const va=key(a.a)===key(b.a)?b.va:b.vb,vb=key(a.b)===key(b.b)?b.vb:b.va;faces.push(face([a.va,a.vb,vb,va],unit(cross(sub(a.vb,a.va),sub(vb,a.va))),{surface:false,role:'roof',matRef:'roof',mode:2}));}
  else if(rows.length===1){const r=rows[0],a=transform(frame,[r.a[0],base,r.a[1]]),b=transform(frame,[r.b[0],base,r.b[1]]),n=mul(unit(cross(sub(r.vb,r.va),UP)),Math.sign(area(P)));faces.push(face([r.va,r.vb,b,a],n,{surface:false,role:'roof',matRef:'roof',mode:2}));}
 }
 const levels=new Map();for(const f of faces)for(const p of f.vertices){const k=p[0].toFixed(6)+','+p[2].toFixed(6);if(!levels.has(k))levels.set(k,new Set());levels.get(k).add(p[1]);}
 for(const f of faces){const vs=[];for(let i=0;i<f.vertices.length;i++){const a=f.vertices[i],b=f.vertices[(i+1)%f.vertices.length];vs.push(a);if(Math.hypot(a[0]-b[0],a[2]-b[2])<EPS&&Math.abs(a[1]-b[1])>EPS){const ys=[...levels.get(a[0].toFixed(6)+','+a[2].toFixed(6))].filter(y=>y>Math.min(a[1],b[1])+EPS&&y<Math.max(a[1],b[1])-EPS).sort((x,y)=>(b[1]>a[1]?1:-1)*(x-y));for(const y of ys)vs.push([a[0],y,a[2]]);}}f.vertices=vs;}
 return {form,faces,surfaces,...(form==='hip_tile'?{method:skeleton?.method||'finite-edge-distance-fallback',...(skeleton?{}:{open:'reflex wavefront split events require a general straight skeleton'})}:{})};
}
function moduleFor(family,params,edge,bay,floor,index){
 const front=edge.role==='front';
 if(family==='tube_old'){if(!floor&&front)return 'shopfront';return front&&floor&&/door|loggia/.test(params.upperLayout?.[floor-1]||'')?'door_upper':front?'window_single':'window_small';}
 if(family==='tube_90s')return !floor&&front?'shopfront':front&&floor&&/balc/.test(params.upperLayout?.[floor-1]||'')?'balc_door':'window_single';
 if(family==='tube_new')return !floor&&front?'shopfront':'glazing_bay';
 if(family==='fr_shop')return params._artModern?'added_floor':!floor&&front?'shopfront':'tall_window';
 if(family==='fr_villa')return !floor&&front&&index===0?'entry_door':'arch_window';
 if(family==='collective_old'){if(bay.kind==='stair')return 'STAIR';const flats=params.flatStates||[],cols=Math.max(1,Math.round((params.flats_top||KIT_RENDER.collectiveFallbackColumns)));return flats[(floor*cols+Math.floor(index/2))%Math.max(1,flats.length)]||(!floor?'GF_ROOM':'ORIG_WIN');}
 if(family==='highrise_new'){if(floor<(params.podium||0))return 'PODIUM_BAY';if(!front)return 'CORE_WALL';if(params.facade==='CW')return 'CW';if(params.facade==='RIBBON')return 'RIBBON';if(params.facade==='FRAME_GRID')return 'GRID';if(params.facade==='APT_LOGGIA')return 'APT_LOGGIA';return bay.kind==='window'?'APT_WIN':index%KIT_RENDER.highrisePatternBays===KIT_RENDER.highriseACBay?'APT_AC':'APT_BALC';}
 if(family==='port_warehouse')return bay.kind==='door'?'DOOR_BAY':params.subtype==='open_shed'?'OPEN_BAY':params.subtype==='brick_store'?'BRICK_BAY':'WALL_BAY';
 if(family==='civic')return params.style==='fr'?params.winKind==='fr_arch'?'win_fr_arch':'win_fr_tall':params.style==='moi'?'win_moi_alu':params.winKind==='soc_hood'?'win_soc_hood':params.gallery?'gallery_bay':'win_soc_grille';
 if(family==='market')return params.style==='shed'?'kiosk_bay':'vent_wall';
 if(family==='temple')return 'hall_front_panels';
 if(family==='f10_suburban')return !floor&&front&&index===0?'door':'window';
 if(family==='f11_estate')return !floor&&front?'door_ground':'window';
 return null;
}
const PREVIOUS_PROFILE={T2M:'T1',T2:'T2M',T3:'T2'};
// A cap may remove additional detail, but must preserve every part kept below this profile.
function capProtected(input,tris,cap){const previous=PREVIOUS_PROFILE[input.profile];return tris>cap&&previous?new Set(assembleBuilding({...input,profile:previous}).parts.map(p=>p.key)):null;}
function partTris(p){if(p.shape==='mesh')return p.meshFaces.reduce((n,f)=>n+f.vertices.length-2,0);if(p.shape==='plane')return 2;if(p.shape==='cyl')return (p.segments||12)*4;return p.wedge?8:p.omitBack?10:12;}
function capCounts(raw,faces,parts,emit){
 const shellTris=faces.reduce((s,f)=>s+f.vertices.length-2,0)+parts.filter(p=>p.shell).reduce((s,p)=>s+partTris(p),0),moduleTris=parts.filter(p=>!p.shell).reduce((s,p)=>s+partTris(p),0)+emit.length*2;
 return {shellTris,moduleTris,tris:shellTris+moduleTris,capTris:raw.budget?moduleTris:shellTris+moduleTris,capScope:raw.budget?'modules':'building'};
}
function capFor(raw,profile,frontage,used,params){
 if(profile==='T0')return 0;let cap;
 if(raw.budget){cap=raw.budget.lod0Tris;if(raw.budget.perBay)cap*=Math.max(1,Math.ceil(frontage/(params.bayW||KIT_RENDER.capBayWidth)));if(profile==='T2M'||profile==='T1')cap=Math.min(cap,used.reduce((s,m)=>s+(m.tris?.[profile]??m.tris?.T3??0),0)||cap);}
 else if(raw.lod?.lod0_tris_cap)cap=raw.lod.lod0_tris_cap+(raw.lod.yard_tris_cap||0);
 else if(raw.budgets?.LOD0trisPerBuilding){const b=raw.budgets.LOD0trisPerBuilding;cap=b[profile==='T2'?'T3':profile]*Math.min(2,frontage/KIT_RENDER.capReferenceFrontageM);}
 else cap=(raw.lod||raw.subkits?.[params.subkit]?.lod)?.LOD0_budget_tris?.[profile]??Infinity;
 return cap;
}
function roofSource(raw,p,rec,lay){const params={...p};if(raw.family==='f11_estate'&&p.style==='indochine'&&p.styleRoofMat)params.roofMat=p.styleRoofMat;if(raw.family==='f12_roadside'&&p.subkit==='temporary'&&p.subkitAge!=null)params.age=p.subkitAge;
 const pinned=rec._artRoofForm??rec.type?.pins?.roof;let form=lay.roof.form;
 if(pinned&&canonicalRoof(pinned)!==canonicalRoof(form))form=pinned;
 if(raw.family==='temple'&&!pinned)form='vnRoof';
 // F5's authored crown and roof plant sit on a flat deck. A legacy RB shed or
 // gable pin otherwise encloses the crown and erases its drawn silhouette.
 if(raw.family==='highrise_new')form=KIT_RENDER.artHighrise.roofForm;
 return {params,lay:{...lay,roof:{...lay.roof,form}}};}
function splitMassing(input,polygon,splitFloor,label){
 const {rec,lay,params,profile,kitRaw}=input,heights=[lay.storeys.ground,...lay.storeys.upper],lowerH=heights.slice(0,splitFloor),upperH=heights.slice(splitFloor),splitY=lowerH.reduce((a,b)=>a+b,0);
 if(!upperH.length)return null;
 const lowerParams={...params,roofClutter:{},clutterTank:'none',clutterSolar:false,clutterPots:false,clutterAntenna:false},upperParams={...params,podium:0};
 const lowerLay={...lay,eave:splitY,storeys:{ground:lowerH[0],upper:lowerH.slice(1),parapet:0},roof:{form:'flat'},rearStep:null};
 const oldFrames=edgeFrames(rec,lay),front=oldFrames[rec.frontEdge??0],upperEdges=polygon.map((a,i)=>{const b=polygon[(i+1)%polygon.length],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],d=[b[0]-a[0],b[1]-a[1]],L=Math.hypot(...d);return oldFrames.map((f,j)=>({j,score:Math.abs(dot([d[0]/L,0,d[1]/L],f.u))<KIT_RENDER.frameAlignment?Infinity:Math.abs(dot([mid[0]-f.origin[0],0,mid[1]-f.origin[2]],f.out))})).sort((a,b)=>a.score-b.score||a.j-b.j)[0];}),newFront=upperEdges.findIndex(e=>e.j===(rec.frontEdge??0));
 const upperRec={...rec,_massing:true,_floorOffset:(rec._floorOffset||0)+splitFloor,_totalFloors:rec._totalFloors||rec.floors,footprint:polygon,frontEdge:newFront>=0?newFront:0,edgeRoles:upperEdges.map(e=>Number.isFinite(e.score)?rec.edgeRoles[e.j]:'back'),partyEaves:Object.fromEntries(upperEdges.map((e,i)=>[i,Math.max(0,(rec.partyEaves?.[e.j]??0)-splitY)])),_artOriginalEdges:rec._artOriginalEdges?upperEdges.map(e=>rec._artOriginalEdges[e.j]):undefined,floors:upperH.length,groundHeight:(rec.groundHeight??0)+splitY};
 const upperLay=footprintLayout(upperRec,kitRaw,upperParams);upperLay.storeys={ground:upperH[0],upper:upperH.slice(1),parapet:lay.storeys.parapet};upperLay.eave=upperH.reduce((a,b)=>a+b,0);upperLay.roof=lay.roof;upperLay.shopfront=null;upperLay.rearStep=null;
 const lo=assembleBuilding({...input,rec:{...rec,_massing:true,_secondaryBase:true,_totalFloors:rec._totalFloors||rec.floors,floors:lowerH.length},params:lowerParams,lay:lowerLay}),hi=assembleBuilding({...input,rec:upperRec,params:upperParams,lay:upperLay,neighbours:{}});
 for(const [name,a]of [['base',lo],['upper',hi]]){for(const p of [...a.parts,...a.emit]){p.key=label+':'+name+':'+p.key;if(p.openingKey)p.openingKey=label+':'+name+':'+p.openingKey;if(name==='upper')p.floor=(p.floor??0)+splitFloor;}for(const f of a.faces)f.key=label+':'+name+':'+f.key;}
 const parts=[...lo.parts,...hi.parts],faces=[...lo.faces,...hi.faces],emit=[...lo.emit,...hi.emit],cap=Math.min(capFor(kitRaw,profile,rec.frontage,[],params)+lo.slots.length*shopfrontData.budgets.trisPerFront.ambient[profile],lo.cap+hi.cap);
 let capTris=capCounts(kitRaw,faces,parts,emit).capTris;const dropped=[...lo.dropped,...hi.dropped],protectedKeys=capProtected(input,capTris,cap);
 for(const p of [...parts].sort((a,b)=>b.priority-a.priority||b.key.localeCompare(a.key))){if(capTris<=cap)break;if(p.priority===0||protectedKeys?.has(p.key))continue;parts.splice(parts.indexOf(p),1);capTris-=partTris(p);dropped.push({key:p.key,reason:'combined massing cap'});}
 const partsByTier={};for(const p of parts)partsByTier[p.tierMin||'T1']=(partsByTier[p.tierMin||'T1']||0)+1;
 return {...lo,parts,faces,emit,lightGrid:[...(lo.lightGrid||[]),...(hi.lightGrid||[])],walls:[...lo.walls,...hi.walls],roof:hi.roof,params,...capCounts(kitRaw,faces,parts,emit),cap,partsByTier,dropped,decisions:[...new Set([...lo.decisions,...hi.decisions])],massing:{kind:label,splitFloor,splitY,upperFootprint:polygon}};
}
function roadsideBuilding({rec,kitRaw,kitNorm,params:p,lay,profile,state,hour}){
 const norm=kitNorm,frames=edgeFrames(rec,lay),front=frames[rec.frontEdge??0],P=rec.footprint,local=P.map(v=>[dot([v[0]-front.origin[0],0,v[1]-front.origin[2]],front.u),dot([v[0]-front.origin[0],0,v[1]-front.origin[2]],front.out)]),lo=[Math.min(...local.map(v=>v[0])),Math.min(...local.map(v=>v[1]))],hi=[Math.max(...local.map(v=>v[0])),Math.max(...local.map(v=>v[1]))],W=hi[0]-lo[0],D=hi[1]-lo[1],frame={...front,origin:transform(front,[(lo[0]+hi[0])/2,0,(lo[1]+hi[1])/2])},parts=[],faces=[],walls=[],emit=[],decisions=[...norm.invalidFields],dropped=[];
 const centre=(u,y,n)=>transform(frame,[u,y,n]),lightGrid=[];
 function box(key,at,size,matRef,extra={}){if(size.some(v=>!(v>0)))return;parts.push({key:'roadside:'+key,shape:'box',centre:centre(...at),size,rot:[0,0,0],matRef,texRef:null,colourRef:extra.colourRef??null,tierMin:'T1',frame,role:'front',priority:0,mode:0,module:key,...extra});}
 function card(key,at,size,matRef,extra={}){if(size.some(v=>!(v>0)))return;parts.push({key:'roadside:'+key,shape:'plane',centre:centre(...at),size,rot:[0,0,0],matRef,texRef:null,colourRef:null,tierMin:'T1',frame,role:'front',priority:0,mode:3,module:key,...extra});}
 let roof={form:'flat',faces:[],surfaces:[]};
 if(p.subkit==='petrol'){
  const w=Math.min(W,p['canopySize.0']??W),d=Math.min(D,p['canopySize.1']??D),h=p['canopy.clearance'],slab=p['canopy.slab'],fh=p['canopy.fasciaH'],cs=p['canopy.columnSize'];
  box('canopy',[0,h+slab/2,0],[w,slab,d],'f12.soffit');
  for(const sign of [-1,1]){box('fascia-x:'+sign,[0,h+fh/2,sign*d/2],[w,fh,KIT_RENDER.panelThickness],'f12.fascia',{cell:p['canopy.fascia'],mode:4});box('fascia-z:'+sign,[sign*w/2,h+fh/2,0],[KIT_RENDER.panelThickness,fh,d],'f12.fascia',{cell:p['canopy.fascia'],mode:4});}
  const count=p['canopy.columns'],rows=Math.max(1,count/2);for(let j=0;j<rows;j++)for(const sign of [-1,1])box('column:'+j+':'+sign,[sign*w*KIT_RENDER.f12Placement.columnRun,h/2,rows===1?0:(j/(rows-1)-.5)*d*2*KIT_RENDER.f12Placement.columnRun],[cs,h,cs],p['canopy.columnClad']);
  for(let i=0;i<p.islands;i++){
   const x=(i-(p.islands-1)/2)*w*2*KIT_RENDER.f12Placement.islandRun/Math.max(1,p.islands-1),island=[p['island.size.0'],p['island.size.1'],p['island.size.2']];box('island:'+i,[x,island[1]/2,0],island,'f12.petrol_equip',{cell:3});
   for(let j=0;j<p.dispensersPerIsland;j++)for(const part of expandModule(norm,'dispenser',{id:rec.id,W:1,H:2.1},profile,state)){parts.push({...part,key:'roadside:dispenser:'+i+':'+j+':'+part.key,centre:centre(x+part.centre[0],island[1]+part.centre[1],(j-(p.dispensersPerIsland-1)/2)*island[2]/Math.max(1,p.dispensersPerIsland-1)+part.centre[2]),frame,role:'front',priority:0,module:'dispenser'});}
  }
  if(p.shop){const size=[p['shop.size.0'],p['shop.size.1'],p['shop.size.2']];box('shop',[0,size[1]/2,-d*KIT_RENDER.f12Placement.shopDepth],size,p['shop.wall']);}
  if(p.totem)box('totem',[w*KIT_RENDER.f12Placement.totemSide,p['totem.size.1']/2,d/2],[p['totem.size.0'],p['totem.size.1'],p['totem.size.2']],'f12.petrol_equip',{cell:4});
  const world=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([u,n])=>{const q=centre(u,0,n);return [q[0],q[2]];}),r={...rec,footprint:world};roof=roofGeometry(r,{...lay,eave:h+slab,roof:{form:'flat'}},edgeFrames(r,{edges:world.map((a,i)=>({edge:i,length:Math.hypot(world[(i+1)%4][0]-a[0],world[(i+1)%4][1]-a[1])}))})[0],p,profile);faces.push(...roof.faces);
  const allNight=stream(rec.id,'petrol:24h')<KIT_RENDER.petrol24hShare,open=allNight||hour>=KIT_RENDER.petrolOpen&&hour<KIT_RENDER.petrolClose;
  if(open&&nightBrightness(hour)&&['T3','T2','T2M'].includes(profile))lightGrid.push({kind:'area',at:centre(0,h,0),size:[w,d],radius:KIT_RENDER.petrolRadiusDiagonal*Math.hypot(w,d),intensity:nightBrightness(hour),intensityClass:'forecourt',colour:'l.led_cool'});
  emit.push({key:'roadside:soffit:emit',shape:'plane',centre:centre(0,h-KIT_RENDER.secondaryInset,0),size:[w,d],rot:[90,0,0],frame,matRef:'emit',mode:3,window:windowSpec(rec.id,0,0,{family:'f12_roadside',unit:'soffit',allNight}),secondary:true});
  decisions.push('F12 petrol: area-light grid record only; forecourt dressing belongs to XB5; panels are blank');
 }else if(p.subkit==='site'){
  const stage=p.stages,target=rec.floors,ns=stage==='cleared_plot'||stage==='foundation'?0:stage==='frame_rising'?Math.max(1,target-1):target,h=p['building.storeyH'],spacing=p['building.gridSpacing'],col=p['building.column'],beam=[p['building.beam.0'],p['building.beam.1']],slab=p['building.slab'],nx=Math.max(1,Math.floor(W/spacing)),nz=Math.max(1,Math.floor(D/spacing));
  const nodes=new Map();for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++){const x=(ix/nx-.5)*(W-2*col),z=(iz/nz-.5)*(D-2*col),q=centre(x,0,z);if(pointInside([q[0],q[2]],P))nodes.set(ix+','+iz,[x,z]);}
  for(let floor=0;floor<ns;floor++){
   for(const [key,[x,z]]of nodes){box('frame:'+floor+':'+key,[x,floor*h+h/2,z],[col,h,col],'f12.concrete_raw');const [ix,iz]=key.split(',').map(Number);for(const [a,b]of [[ix+1,iz],[ix,iz+1]]){const dest=nodes.get(a+','+b);if(!dest)continue;const dx=dest[0]-x,dz=dest[1]-z;box('beam:'+floor+':'+key+':'+a+','+b,[(x+dest[0])/2,(floor+1)*h-beam[1]/2,(z+dest[1])/2],[Math.abs(dx)||beam[0],beam[1],Math.abs(dz)||beam[0]],'f12.concrete_raw');}}
   const r=roofGeometry(rec,{...lay,eave:(floor+1)*h-slab,roof:{form:'flat'}},front,p,profile);faces.push(...r.faces);roof=r;
   if(stage==='frame_brick'||stage==='facade_finish')for(const e of lay.edges){const f=frames[e.edge],q=transform(f,[e.length/2,floor*h+h*KIT_RENDER.siteInfill/2,-col/2]);parts.push({key:'roadside:infill:'+floor+':'+e.edge,shape:'box',centre:q,size:[e.length,h*KIT_RENDER.siteInfill,col],rot:[0,0,0],frame:f,matRef:stage==='frame_brick'?'f12.brick_raw':'f10.render',role:e.role,priority:0,tierMin:'T1',mode:0});}
  }
  const inner=insetRing(P,frames,KIT_RENDER.panelThickness);for(const e of lay.edges){const g=wallGeometry(rec,lay,frames,inner,e.edge,0,p['hoarding.h'],[],KIT_RENDER.panelThickness);for(const f of g.faces){f.matRef=p['hoarding.mat'];f.colourRef=p['hoarding.tint'];}faces.push(...g.faces);walls.push(g.wall);}
  decisions.push('F12 site: deterministic static frame/infill/hoarding built; foundation excavation, scaffold/net, crane and yard equipment remain open');
 }else{
  const thickness=KIT_RENDER.wallThickness,inner=insetRing(P,frames,thickness),frontEdge=rec.frontEdge??0,H=lay.eave,opening={x0:thickness,x1:lay.edges[frontEdge].length-thickness,y0:0,y1:H-thickness,inset:profile==='T1'?0:KIT_RENDER.kioskFrontInset};
  for(const e of lay.edges){const g=wallGeometry(rec,lay,frames,inner,e.edge,0,H,e.edge===frontEdge?[opening]:[],thickness);for(const f of g.faces){f.matRef=typeof p.wall==='string'?p.wall.split(/[ +]/)[0]:'f12.container';f.colourRef=p.tint;}faces.push(...g.faces);walls.push(g.wall);}
  if(p.wall?.includes(' '))decisions.push('F12 composite wall '+p.wall+' uses its first class; separate glass infill is the opening card');
  const f=frames[frontEdge],L=lay.edges[frontEdge].length,match=/^(\S+) cell (\d+)/.exec(p.front||''),closed=state==='closed',frontPart={key:'roadside:front',shape:'plane',centre:transform(f,[L/2,(H-thickness)/2,-KIT_RENDER.kioskFrontInset]),size:[Math.max(EPS,L-2*thickness),H-thickness],rot:[0,0,0],frame:f,matRef:closed?'f12.shutter':match?.[1]||'f12.kiosks',cell:closed?null:Number(match?.[2]||0),role:'front',priority:0,tierMin:'T1',mode:3};parts.push(frontPart);
  if(!closed&&p.subkit==='kiosk')emit.push({...frontPart,key:'roadside:front:emit',centre:add(frontPart.centre,mul(f.out,-KIT_RENDER.emitInset)),matRef:'emit',window:{hash:windowKey(rec.id),floor:0,bay:0,rule:nightRuleIndex({family:'f12_roadside'}),occupancy:1,coolShare:.55,tvShare:0}});
  roof=roofGeometry(rec,{...lay,roof:p.subkit==='temporary'?{form:'shed',pitch:KIT_RENDER.temporaryPitch}:lay.roof},front,p,profile);faces.push(...roof.faces);
  if(p.subkit==='temporary')decisions.push('F12 temporary sag, open-sided variants, roof weights and support grids remain open');
 }
 for(const f of faces){f.matRef??='roof';if(f.role==='roof'){f.texRef=p.roof||null;f.mode=2;}}
 let tris=faces.reduce((s,f)=>s+f.vertices.length-2,0)+parts.reduce((s,p)=>s+partTris(p),0)+emit.length*2;const cap=capFor(kitRaw,profile,W,[],p),partsByTier={T1:parts.length};
 return {id:rec.id,recIndex:rec.index,parts,faces,walls,roof,emit,...capCounts(kitRaw,faces,parts,emit),cap,partsByTier,decisions,dropped,slots:[],lightGrid,params:p};
}
export function assembleBuilding({rec,kitRaw,kitNorm,params,lay,profile='T3',catalog,neighbours={},hour=12,state='closed'}){
 if(!rec?.footprint?.length||!lay||!catalog)throw Error('assembleBuilding requires footprint, layout and catalogue');
 const norm=kitNorm||normalizeKit(kitRaw),family=kitRaw.family,source=roofSource(kitRaw,params,rec,lay);params=source.params;lay=source.lay;
 if(profile==='T0')return {id:rec.id,parts:[],faces:[],walls:[],roof:{form:canonicalRoof(lay.roof.form),faces:[]},emit:[],tris:0,cap:0,partsByTier:{},decisions:[],dropped:[]};
 if(!rec._artPart&&!rec._artSkip){
  const composition=buildingMassing({rec,kitRaw,params,lay});
  if(composition?.parts.length)return composedBuilding({rec,kitRaw,kitNorm:norm,params,lay,profile,catalog,neighbours,hour,state},composition);
 }
 if(family==='f12_roadside')return roadsideBuilding({rec,kitRaw,kitNorm:norm,params,lay,profile,state,hour});
 if(!rec._massing){
  const input={rec,kitRaw,kitNorm:norm,params,lay,profile,catalog,neighbours,hour,state};
  if(family==='highrise_new'&&(rec.area??Math.abs(area(rec.footprint)))>=KIT_RENDER.podium.area&&rec.floors>=KIT_RENDER.podium.floors&&stream(rec.id,'podium:setback')<KIT_RENDER.podium.probability){
   const depth=KIT_RENDER.podium.min+(KIT_RENDER.podium.max-KIT_RENDER.podium.min)*stream(rec.id,'podium:depth'),polygon=(rec._artPart?convexInset(rec._artEnvelope??rec.footprint,depth):null)??insetRing(rec.footprint,edgeFrames(rec,lay),depth);
   if(Math.abs(area(polygon))>EPS&&polygon.every(p=>pointInside(p,rec.footprint))){const a=splitMassing(input,polygon,Math.min(rec.floors-1,Math.max(1,params.podium||1)),'podium-setback');if(a)return a;}
  }
  if(lay.rearStep&&rec.floors>1){const frame=edgeFrames(rec,lay)[rec.frontEdge??0],local=rec.footprint.map(p=>[dot([p[0]-frame.origin[0],0,p[1]-frame.origin[2]],frame.u),-dot([p[0]-frame.origin[0],0,p[1]-frame.origin[2]],frame.out)]),clipped=clipAt(local,1,lay.rearStep.depthFrom,false),polygon=clipped.map(p=>[frame.origin[0]+frame.u[0]*p[0]-frame.out[0]*p[1],frame.origin[2]+frame.u[2]*p[0]-frame.out[2]*p[1]]);
   if(polygon.length>=3&&Math.abs(area(polygon))>EPS){const a=splitMassing(input,polygon,rec.floors-lay.rearStep.floorsDown,'rear-step');if(a)return a;}
  }
 }
 const frames=edgeFrames(rec,lay),thickness=params.wallThickness||kitRaw.modules?.wall_panel?.size?.[2]||kitRaw.modules?.bay_wall?.size?.[2]||KIT_RENDER.wallThickness,inner=insetRing(rec.footprint,frames,thickness),parts=[],faces=[],walls=[],emit=[],decisions=[...norm.invalidFields],dropped=[],used=[],openings=lay.edges.map(()=>[]);
 const heights=[lay.storeys.ground,...lay.storeys.upper],floorStarts=[];let y=0;for(const H of heights){floorStarts.push(y);y+=H;}
 if(rec._artNoFacade)lay={...lay,edges:lay.edges.map(edge=>({...edge,bays:[]}))};
 const frontIndex=rec.frontEdge??0,frontBays=lay.edges[frontIndex].bays;
 let pavilion=null;
 if(family==='civic'&&params.style==='fr'&&params.pavilion&&frontBays.length&&!rec._artSkip&&!rec._artPart){
  const count=Math.min(frontBays.length,params['pavilion.bays']||1);
  const start=Math.floor((frontBays.length-count)/2),end=start+count;
  const x0=frontBays.slice(0,start).reduce((s,b)=>s+b.w,0);
  const x1=x0+frontBays.slice(start,end).reduce((s,b)=>s+b.w,0);
  pavilion={start,end,x0,x1,projection:params['pavilion.proj']||.6,
   extraH:params['pavilion.extraH']||.8,top:params['pavilion.top']||'pediment'};
  // A projection adds a small shell as well as ornament. Reserve against the
  // existing cap before moving windows; never leave a half-built pavilion.
  const plain=assembleBuilding({rec,kitRaw,kitNorm:norm,params:{...params,pavilion:false},
   lay,profile,catalog,neighbours,hour,state});
  // Valid authored pavilions use composedBuilding above. A degenerate surveyed
  // intersection must keep the plain RB envelope, rather than project outside it.
  pavilion=null;decisions.push('Civic pavilion fallback: invalid surveyed composition');
 }
 const contextBase={...params,id:rec.id,W:params.bayW||KIT_RENDER.moduleDefaults.bay ,
  H:lay.storeys.ground,
  D:params.balconyDepth||params['balcony.depth']||KIT_RENDER.moduleDefaults.depth,
  L:params.bayL||KIT_RENDER.moduleDefaults.length,
  E:lay.eave,eaveHeight:lay.eave,eaveH:lay.eave,eave:lay.eave,
  wallThickness:thickness,bayWidth:params.bayWidth||params.bayW||KIT_RENDER.moduleDefaults.bay,
  frontage:rec.frontage||lay.edges[rec.frontEdge||0].length,
  ch:params.canopyH||KIT_RENDER.moduleDefaults.canopyH,
  colH:params['hall.colH']||lay.storeys.ground,colR:params.colR||KIT_RENDER.moduleDefaults.columnR,
  span:params.span||rec.width||KIT_RENDER.moduleDefaults.span,depth:params.depth||rec.width||KIT_RENDER.moduleDefaults.span,
  bayW:params.bayW||KIT_RENDER.moduleDefaults.bay,bayL:params.bayL||KIT_RENDER.moduleDefaults.length,
  rise:params.rise||KIT_RENDER.moduleDefaults.rise,rafterL:params.span||rec.width||KIT_RENDER.moduleDefaults.span,
  monitorW:params.monitorW||KIT_RENDER.moduleDefaults.monitorW,
  plinthH:params.plinthH||params.plinth||0,
  hood:!!params.hood,
  parapet_solid:params.parapetType==='solid',parapet_rail:params.parapetType==='rail_orig',parapet_breeze:params.parapetType==='breeze',
  encl_not_glass:params.enclMat!=='glass_alu',cage_ton_flat:params.cageRoof==='ton_flat',cage_ton_slope:params.cageRoof==='ton_slope',
  gfExtMat:'f4.patchwork',mullionMat:'f5.metal',frameMat:params.wallMat||'f5.render',
  spandrelMat:stream(rec.id,'spandrel')<KIT_RENDER.spandrelACPShare?'f5.acp':'f5.granite',
  brick_door:!!params.brick_door,brick_window:!!params.brick_window,door_roller:/roller/.test(params.doorType||''),
  skylight_ridge_band:params.skylights==='ridge_band',
  aptDoorCell:params.aptDoorCell??1,aptWinCell:params.aptWinCell??0,
  acCell:params.acCell??3,railCell:params.railCell??(params.balcony==='glass'?1:params.balcony==='perforated'?2:3),
  winW:params.winW||KIT_RENDER.moduleDefaults.windowW,glassMat:params.glassMat||'f5.glass_neutral',
  flatRepaint:!!params.flatRepaint,stair_breeze:true,
  vent_wall_louvre:params.vents==='wall_louvre',vent_turbines:params.vents==='turbines'};
 function emitFor(part,floor,bay,glass){
  if(profile==='T0')return;const rules={family,...params},normal=part.frame?.out||[0,0,1];emit.push({...part,key:part.key+':emit',openingKey:part.key,tokenCentre:[...part.centre],shape:'plane',size:glass||part.size.slice(0,2),centre:add(part.centre,mul(normal,-KIT_RENDER.emitInset)),matRef:'emit',mode:3,window:windowSpec(rec.id,floor+(rec._floorOffset||0),bay,{...rules,floors:rec._totalFloors||rec.floors,plugin:part.plugin,state,unit:family==='tube_old'&&floor===0&&!part.plugin?
    /open/.test(params.front||'')||state==='open'?'groundOpen':'groundLeak':
    part.module==='STAIR'?'stair':family==='temple'?'hall':undefined}),hour});
 }
 function place(id,edgeIndex,x0,y0,W,H,options={}){
  const m=norm.modules[id];if(!m)return [];const frame=frames[edgeIndex],ctx={...contextBase,W,H,bayWidth:W,frontage:W,...options.vars,...(KIT_RENDER.positionRepairs[family]?{_partPurpose:edgeIndex+':'+options.floor+':'+options.bay}:{})},local=expandModule(norm,id,ctx,profile,state),result=[];if(!options.capPrunableExtra)used.push(m.source);
  for(const part of local){
   if(part.helper){decisions.push(family+'/'+id+': helper '+part.helper.fn+' is represented by the footprint roof/shell where applicable');continue;}
   const frenchBalcony=family==='fr_shop'&&/^(?:balconette|balcony_bay|balcony_continuous)$/.test(id);
   if((profile==='T1'||profile==='T2M')&&!frenchBalcony&&Math.abs(part.rot[1])===90&&/railing|rail|cage/.test(String(part.texRef||part.matRef)))continue;
   if(part.matRef==='glass'&&norm.dialect==='f789'){
    // The authored thin glass box marks the opening. Cards retain it on low profiles.
    part.shape='plane';part.size=part.size.slice(0,2);if(profile==='T1'||profile==='T2M'){part.matRef='facadeCard';part.texRef=m.source.atlasCell?.split('#')[0]||null;}
   }else if((profile==='T1'||profile==='T2M')&&part.matRef==='glass')continue;
   if(profile==='T1'&&/console|capital|pilaster|vent_band|pergola/.test(id)&&!(family==='fr_shop'&&id==='pilaster'))continue;
   const keepDepth=family==='fr_villa'&&id==='eave'||family==='fr_shop'&&
    (id==='cornice'||id==='pilaster'||id==='balconette'||id==='balcony_bay'||options.opening)||
    family==='civic'&&(id==='gallery_bay'||id==='cornice_fr'||id==='win_soc_hood');
   if(profile==='T1'&&!keepDepth&&part.shape==='box'&&(options.opening||/window|door|shopfront|parapet|balustrade|sill|architrave|coping|trim|cornice|eave|hood|frame|WIN|CW|GRID|RIBBON/.test(id))){
    part.centre[2]+=(part.size[2]||0)/2;part.size=part.size.slice(0,2);part.shape='plane';part.rot=[0,0,0];
   }
   if(profile==='T1'&&family==='collective_old'&&(lay.edges[edgeIndex].role!=='front'||part.shape!=='plane'&&!/GF_EXT|HANGING/.test(id)))continue;
   if(profile==='T1'&&family==='highrise_new'&&part.shape!=='plane')continue;
   if(profile==='T2M'&&family==='collective_old'&&/trim.frame/.test(part.matRef)&&part.centre[2]<0)continue;
   if(part.source.opt&&params[part.source.opt]===false)continue;
   // The shell owns reveal quads, preventing the authored reveal and the wall reveal sharing a plane.
   if(part.shape==='plane'&&/wall/.test(part.matRef)&&part.centre[2]<0&&(Math.abs(part.rot[0])===90||Math.abs(part.rot[1])===90))continue;
   const projection=pavilion&&edgeIndex===frontIndex&&
    options.bay>=pavilion.start&&options.bay<pavilion.end?pavilion.projection:0;
   const localCentre=add(part.centre,[x0,y0,(options.n||projection)+
    (id==='added_floor'?KIT_RENDER.artFrench.addedSetbackM:0)]);
   if(profile==='T1'&&family!=='fr_shop'&&options.opening&&part.shape==='plane')localCentre[2]=projection;
   const out={...part,key:edgeIndex+':'+options.floor+':'+options.bay+':'+id+':'+part.key,centre:transform(frame,localCentre),frame,segments:KIT_RENDER.cylinderSegments[profile],role:lay.edges[edgeIndex].role,mode:options.opening?3:undefined,priority:options.opening?0:options.priority??2,module:id,floor:options.floor,bay:options.bay};
   if(frenchBalcony){out.massing=true;out.priority=0;}
   // These jamb/sill backs lie inside the opaque wall, outside the opening.
   // Keeping them creates needless coplanar fragments between adjoining trims.
   if(norm.dialect==='f123'&&options.opening&&part.matRef==='trim'&&part.shape==='box'&&part.rot.every(v=>v===0)&&localCentre[2]-part.size[2]/2<=0)out.omitBack=true;
   if(out.size.some(x=>!(x>0)))continue;
   result.push(out);parts.push(out);
  }
  if(options.opening){
   if(rec._artPart)for(const part of result){
    part.priority=2;
    if(family==='civic'&&id==='gallery_bay'){
     part.priority=0;part.massing=true;
    }
   }
   const cells=result.filter(p=>p.shape==='plane'&&Math.abs(p.rot[1])<1&&Math.abs(p.rot[0])<1&&!/railing|rail|cage|wall|steel/.test(String(p.matRef))||p.matRef==='glass');
   const chosen=cells[0];if(chosen){const local=partLocalCentre(chosen,frame),w=chosen.size[0],h=chosen.size[1],x1=Math.max(0,local[0]-w/2),x2=Math.min(lay.edges[edgeIndex].length,local[0]+w/2),yy0=Math.max(floorStarts[options.floor],local[1]-h/2),yy1=Math.min(floorStarts[options.floor]+H,local[1]+h/2);
    // Window trim is detail; the canonical opening and the component shell are
    // protected. Additional wings must spend the existing building allowance.
    if(rec._artPart)chosen.priority=0;
    const projection=pavilion&&edgeIndex===frontIndex&&
     options.bay>=pavilion.start&&options.bay<pavilion.end?pavilion.projection:0;
    if(x2>x1+EPS&&yy1>yy0+EPS){
     openings[edgeIndex].push({x0:x1,x1:x2,y0:yy0,y1:yy1,
      inset:profile==='T1'&&family!=='fr_shop'?0:Math.max(thickness,projection-local[2]),module:id});
     chosen.size=[x2-x1,yy1-yy0];
     chosen.centre=transform(frame,[(x1+x2)/2,(yy0+yy1)/2,profile==='T1'&&family!=='fr_shop'?projection:local[2]]);
     emitFor(chosen,options.floor,typeof options.bay==='number'?options.bay+(rec._bayOffset??0):options.bay,[x2-x1,yy1-yy0]);
    }
   }
  }
  if(rec._artPart)for(const part of result){
   if(options.opening&&part.priority>0&&!part.massing&&id!=='gallery_bay'){
    const fs=primitiveFaces(part),outer=Math.max(...fs.flatMap(f=>f.vertices).map(p=>dot(sub(p,frame.origin),frame.out)));
    if(outer>EPS){const shift=mul(frame.out,-outer);part.centre=add(part.centre,shift);
     if(part.shape==='mesh')part.meshFaces=part.meshFaces.map(f=>({...f,vertices:f.vertices.map(p=>add(p,shift))}));
    }
   }
   if(part.shape==='plane'&&part.priority===0)continue;
   const fs=primitiveFaces(part),project=p=>dot(sub(p,frame.origin),frame.u);
   if(fs.some(f=>f.vertices.some(p=>project(p)<x0-EPS||project(p)>x0+W+EPS))){
    part.meshFaces=clipBayFaces(fs,frame,x0,x0+W);part.shape='mesh';
   }
  }
  return result;
 }
 function partLocalCentre(p,frame){const d=sub(p.centre,frame.origin);return [dot(d,frame.u),d[1],dot(d,frame.out)];}
 const slots=shopfrontSlots(rec,lay),lightGrid=[],previous=[],sfFamily=slotFamily(family);
 // French balconies overlap the lintel band. The sign face belongs outside the
 // railing, using the authored balcony depth rather than a new guessed offset.
 if(family==='fr_shop'&&params.balcony!=='none'){
  const id=params.balcony==='continuous'?'balcony_continuous':
   params.balcony==='balconette'?'balconette':'balcony_bay';
  const depth=norm.modules[id]?.source.size?.[2]||0;
  for(const slot of slots)slot.vars.signClearance=depth+KIT_RENDER.secondaryInset;
 }
 for(const slot of slots){if(!sfFamily)continue;const chosen=chooseFront(rec.id,slot.index,sfFamily,previous);previous.push(chosen);const a=assembleFront(slot.vars,chosen.plugin,{profile,state,pick:chosen.pick,family:sfFamily}),frame={...slot.frame,origin:[slot.frame.origin[0],rec.groundHeight??0,slot.frame.origin[2]]},edge=slot.edge,ef=frames[edge],centre=dot(sub(frame.origin,ef.origin),ef.u);
  Object.assign(slot,{plugin:chosen.plugin,pick:chosen.pick,signature:chosen.signature});
  lightGrid.push(...shopLightGrid({...slot,vars:a.vars},chosen.plugin,{profile,state,hour,pick:a.pick,signNight:stream(rec.id,'shop-sign-night:'+slot.index)<shopfrontData.plugins[chosen.plugin].signNight}).map(light=>({...light,slot:slot.index})));
  openings[edge].push({x0:centre-a.vars.Wo/2,x1:centre+a.vars.Wo/2,y0:a.vars.hs,y1:a.vars.Ho,inset:profile==='T1'&&family!=='fr_shop'?0:a.vars.r,module:'D3-K'});
  if(profile!=='T1'){const low=assembleFront(slot.vars,chosen.plugin,{profile:'T1',state,pick:chosen.pick,family:sfFamily});for(const p of low.parts.filter(p=>p.mod==='pool'))a.parts.push({...p,emitDisabled:true});}
  for(const p of a.parts){const out={...p,key:'shop:'+slot.index+':'+p.key,centre:transform(frame,p.centre),frame,role:'front',priority:1,mode:p.shape==='plane'?3:0,plugin:chosen.plugin,frontState:state,closure:a.pick.closure,shopLux:shopfrontData.plugins[chosen.plugin].lux,shopFloods:!!chosen.pick.floods,shopBladeLit:!!chosen.pick.blade||/^(khach_san|karaoke)$/.test(chosen.plugin),shopSignNight:stream(rec.id,'shop-sign-night:'+slot.index)<shopfrontData.plugins[chosen.plugin].signNight,module:'D3-K',floor:0,bay:slot.index};parts.push(out);if(p.mod==='interior'&&p.t==='p')emitFor(out,0,slot.index,p.size);}
 }
 for(const edge of lay.edges){if(edge.role==='party')continue;let offset=0;
  for(const [bi,bay]of edge.bays.entries()){
   if(bay.kind.startsWith('filler')){offset+=bay.w;continue;}
   for(let floor=0;floor<heights.length;floor++){
    const H=heights[floor],bottom=floorStarts[floor];if(!floor&&lay.shopfront?.edge===edge.edge)continue;if(family==='highrise_new'&&bottom>=KIT_RENDER.obstacleHeight)continue;
    if((family.startsWith('tube_')||family==='fr_shop')&&edge.role!=='front'){
     // XD2-f123: rear block is plain; a side has at most one small window per storey, P .3.
     if(family==='fr_shop'||edge.role==='back'||edge.role==='rear'||bi!==Math.floor(edge.bays.length/2)||stream(rec.id,'side-window:'+edge.edge+':'+floor)>=KIT_RENDER.sideWindowChance)continue;
    }
    if(family==='f10_suburban'&&bi>0&&params.windowsPerBay===0)continue;
    const id=moduleFor(family,params,edge,bay,floor,bi);if(!id||!norm.modules[id])continue;
    const src=norm.modules[id].source,dims=src.size||src.dims,nominal=Array.isArray(dims)&&typeof dims[0]==='number'?dims[0]:bay.w,
     opening=/^win_|window|door|glazing|shopfront|WIN|BALC|CAGE|ENCLOSED|HANGING|STAIR|CW|RIBBON|GRID|CORE|PODIUM|kiosk|vent|panels|lattice|gallery|added_floor/.test(id),
     width=norm.dialect==='f123'?Math.min(nominal,bay.w-2*thickness):bay.w;
    const sill=norm.dialect==='f123'&&/window/.test(id)?KIT_RENDER.windowSill:family==='f10_suburban'&&id==='window'?params.sillHeight??KIT_RENDER.windowSill:family==='f11_estate'&&id==='window'?Math.max(0,(H-KIT_RENDER.estateWindowH)/2):0;
    const localVars={};if(family==='collective_old'){
     const flat=Math.floor(bi/2),key='flat:'+edge.edge+':'+floor+':'+flat;for(const name of ['cageCell','cageDepth','cageRoof','enclMat','hangDepth','winCell','doorCell']){const spec=kitRaw.params[name];if(!spec)continue;if(spec.dist==='uniform_int')localVars[name]=spec.min+Math.floor(stream(rec.id,key+':'+name)*(spec.max-spec.min+1));else if(spec.dist==='uniform')localVars[name]=spec.min+stream(rec.id,key+':'+name)*(spec.max-spec.min);else if(spec.values){let u=stream(rec.id,key+':'+name),sum=Object.values(spec.values).reduce((s,v)=>s+v,0);for(const [value,w]of Object.entries(spec.values)){u-=w/sum;if(u<=0){localVars[name]=Number.isFinite(+value)?+value:value;break;}}}}
     localVars.encl_not_glass=(localVars.enclMat??params.enclMat)!=='glass_alu';localVars.cage_ton_flat=(localVars.cageRoof??params.cageRoof)==='ton_flat';localVars.cage_ton_slope=(localVars.cageRoof??params.cageRoof)==='ton_slope';
    }
    place(id,edge.edge,offset+(bay.w-width)/2,bottom+sill,width,H,{opening,floor,bay:bi,vars:localVars});
    if(edge.role==='front'&&floor>0){
     if(family.startsWith('tube_')&&params.balcony!=='none'&&params.balcony!==false){const balcony=family==='tube_old'?'balcony_slab':family==='tube_90s'?'balcony_full':'balcony_glass';place(balcony,edge.edge,offset,bottom,bay.w,H,{floor,bay:bi});}
     if(family==='f11_estate'&&stream(rec.id,'balcony:'+floor)<KIT_RENDER.estateBalconyChance)place('balcony',edge.edge,offset,bottom,bay.w,H,{floor,bay:bi,vars:{d:params['balcony.depth']||KIT_RENDER.moduleDefaults.depth}});
     if(family==='tube_new'&&profileAllows('T2',profile))place('glass_pane',edge.edge,offset,bottom,bay.w,H,{floor,bay:bi});
    }
   }
   if(edge.role==='front'){
    const id=family==='fr_shop'&&!params._artModern?'cornice':family==='fr_villa'?'eave':null;if(id)place(id,edge.edge,offset,lay.eave,bay.w,1,{floor:heights.length,bay:bi});
   }
   offset+=bay.w;
  }
 }
 // Authored ornaments use the same module/tier/cap path as openings. Independent
 // keys keep a newly selected ornament from disturbing facade or clutter seeds.
 for(const edge of lay.edges){if(edge.role==='party')continue;let offset=0;
  for(const [bi,bay]of edge.bays.entries()){
   if(edge.role==='front'&&family==='fr_shop'&&!params._artModern){
    for(let floor=1;floor<heights.length;floor++){
     const bottom=floorStarts[floor],H=heights[floor],o={floor,bay:bi};
     const balcony={continuous:'balcony_continuous',per_bay:'balcony_bay',balconette:'balconette',centre_only:'balcony_bay'}[params.balcony];
     if(balcony&&(params.balcony!=='centre_only'||bi===Math.floor(edge.bays.length/2)))place(balcony,edge.edge,offset,bottom,bay.w,H,o);
     if(params.consoles&&balcony&&profile!=='T1')place('console',edge.edge,offset,bottom,bay.w,H,o);
     if(params.pilasters!=='none')place('pilaster',edge.edge,offset,bottom,bay.w,H,o);
     place('string_course',edge.edge,offset,bottom,bay.w,H,o);
     if(params.winCell!=='plain')place('keystone',edge.edge,offset+(bay.w-KIT_RENDER.ornament.pilasterWidth)/2,bottom+KIT_RENDER.windowSill+KIT_RENDER.ornament.windowH,bay.w,H,o);
    }
    if(norm.modules[params.parapet])place(params.parapet,edge.edge,offset,lay.eave,bay.w,KIT_RENDER.ornament.parapetH,{floor:heights.length,bay:bi});
   }
   if(family==='fr_villa'&&params.quoins&&bi===0)for(let floor=0;floor<heights.length;floor++)place('quoin_strip',edge.edge,0,floorStarts[floor],KIT_RENDER.ornament.quoinWidth,heights[floor],{floor,bay:bi});
   if(edge.role==='front'&&family==='civic'){
    if(params.style==='fr'){place('cornice_fr',edge.edge,offset,lay.eave,bay.w,1,{floor:heights.length,bay:bi});for(let floor=1;floor<heights.length;floor++)place('string_course',edge.edge,offset,floorStarts[floor],bay.w,1,{floor,bay:bi});}
    if(params.fins&&profile!=='T1')place('fin_soc',edge.edge,offset,0,bay.w,lay.eave,{floor:0,bay:bi});
   }
   offset+=bay.w;
  }
 }
 const frontEdge=rec.frontEdge??0,frontLength=lay.edges[frontEdge].length;
 if(family==='fr_shop'&&!rec._artPart){
  const f=frames[rec.frontEdge??0],W=lay.edges[rec.frontEdge??0].length,c=KIT_RENDER.artRetrofit;
  const add=(key,shape,centre,size,matRef,extra={})=>parts.push({key:'retrofit:'+key,shape,centre:transform(f,centre),size,rot:[0,0,0],frame:f,
   matRef,role:'front',priority:2,tierMin:'T1',module:'retrofit',...extra});
  if(params.retrofit==='tin_awning')add('tin_awning','box',[W/2,lay.storeys.ground+.1,c.awningDepth/2],
   [W*c.awningFraction,c.awningThickness,c.awningDepth],'roof',{texRef:'roof_ton_rust',rot:[-c.awningPitch,0,0]});
  if(params.retrofit==='ac_cluster')for(let i=0;i<c.acCount;i++)place('ac_unit',rec.frontEdge??0,
   W/2+(i-(c.acCount-1)/2),lay.storeys.ground+.4,1,1,{floor:1,bay:'ac:'+i,capPrunableExtra:true});
  if(params.retrofit==='closed_balcony'&&heights.length>1)add('closed_balcony','box',
   [W/2,lay.storeys.ground+c.closedH/2,c.closedDepth/2],[Math.min(c.closedWidth,W*.8),c.closedH,c.closedDepth],
   'glass',{priority:1});
 }
 if(family==='fr_villa'&&params.veranda&&params.veranda!=='none')place(params.veranda.startsWith('arcade')?'arcade_bay':'porch',frontEdge,frontLength/2,0,frontLength,lay.storeys.ground,{floor:0,bay:'veranda'});
 if(family==='civic'&&params._artStair)for(let floor=0;floor<heights.length;floor++)
  place('stair_tower',frontEdge,0,floorStarts[floor],params.bay||contextBase.W,heights[floor],{floor,bay:'stair'});
 if(family==='civic'&&rec._artPart&&!rec._artNoFacade&&params.plinthH>0)for(const edge of lay.edges){
  const bottom=edge.role==='party'?rec.partyEaves?.[edge.edge]??0:0,H=params.plinthH;
  if(bottom>=H)continue;
  parts.push({key:'massing:plinth:'+edge.edge,shape:'plane',centre:transform(frames[edge.edge],[edge.length/2,(bottom+H)/2,KIT_RENDER.secondaryInset]),
   size:[edge.length,H-bottom],rot:[0,0,0],frame:frames[edge.edge],matRef:'stone',texRef:'civ.stone.washed',role:edge.role,
   priority:0,massing:true,tierMin:'T1',module:'plinth'});
 }
 if(family==='temple'&&params._artHall)for(const edge of lay.edges){
  if(edge.role==='party')continue;
  const fr=frames[edge.edge],H=lay.eave,r=Math.min(.16,edge.length/12);let x=0;
  for(let bay=0;bay<=edge.bays.length;bay++){
   const at=Math.max(r,Math.min(edge.length-r,x));
   parts.push({key:'hall:bay-column:'+edge.edge+':'+bay,shape:'box',centre:transform(fr,[at,H/2,-r]),
    size:[r*2,H,r*2],rot:[0,0,0],frame:fr,matRef:'wood',colourRef:'#49362D',role:edge.role,
    priority:0,massing:true,tierMin:'T1',module:'hall-bay-column'});
   x+=edge.bays[bay]?.w??0;
  }
 }
 if(family==='temple'&&!rec._artPart){
  const yard=params.yard||KIT_RENDER.moduleDefaults.depth,n=yard*KIT_RENDER.compound.yardFraction;
  place('incense_burner',frontEdge,frontLength/2,0,1,1,{floor:0,bay:'incense',n});
  for(const i of [0,1])place('stone_lantern',frontEdge,frontLength*(i?1-KIT_RENDER.compound.sideFraction:KIT_RENDER.compound.sideFraction),0,1,1,{floor:0,bay:'lantern:'+i,n});
  if(params.gate){const id=params.gate==='tamquan'?'gate_tamquan':'gate_pillars';place(id,frontEdge,Math.max(0,(frontLength-KIT_RENDER.compound.gateWidth)/2),0,frontLength,lay.storeys.ground,{floor:0,bay:'gate',n:yard});}
 }
 if(pavilion){
  const p=pavilion,f=frames[frontIndex],w=p.x1-p.x0,h=lay.eave;
  const polygon=[[p.x0,p.projection],[p.x1,p.projection],[p.x1,0],[p.x0,0]].map(([u,n])=>{
   const v=transform(f,[u,0,n]);return [v[0],v[2]];
  });
  const pr={...rec,footprint:polygon},pl={...lay,edges:polygon.map((a,i)=>({edge:i,
   role:i===0?'front':'side',length:Math.hypot(...sub(polygon[(i+1)%4],a)),bays:[]}))};
  const pf=edgeFrames(pr,pl),innerP=insetRing(polygon,pf,Math.min(thickness,p.projection/3));
  const holes=openings[frontIndex].filter(o=>o.x0>=p.x0-EPS&&o.x1<=p.x1+EPS)
   .map(o=>({...o,x0:o.x0-p.x0,x1:o.x1-p.x0}));
  for(const i of [0,1,3])faces.push(...wallGeometry(pr,pl,pf,innerP,i,0,h,
   i===0?holes:[],thickness).faces);
  const at=(u,y,n)=>transform(f,[u,y,n]),top=h+p.extraH;
  if(p.top==='attic_balustrade'){
   for(let u=p.x0;u<p.x1-EPS;u++)place('balustrade_fr',frontIndex,u,h,
    Math.min(1,p.x1-u),1,{floor:heights.length,bay:'pavilion',n:p.projection});
  }else{
   const mid=(p.x0+p.x1)/2,A=at(p.x0,h,p.projection),B=at(p.x1,h,p.projection),
    C=at(mid,top,p.projection),a=at(p.x0,h,0),b=at(p.x1,h,0),c=at(mid,top,0);
   faces.push(face([A,B,C],f.out,{role:'front',key:'pavilion:pediment'}),
    face([a,c,b],mul(f.out,-1),{role:'side',key:'pavilion:back'}),
    face([A,C,c,a],UP,{role:'roof',key:'pavilion:slope:0'}),
    face([C,B,b,c],UP,{role:'roof',key:'pavilion:slope:1'}));
   if(p.top==='segmental')decisions.push('Civic segmental pavilion: triangular token silhouette; curved crown remains open');
  }
  decisions.push('Civic central pavilion: projected window bays, cut walls and raised crown; corner pavilions remain open');
 }
 placeDressing({rec,lay,params,norm,frames,profile,state,parts,decisions});
 for(const edge of lay.edges){const neighbour=neighbours[edge.edge]??rec.partyEaves?.[edge.edge]??0,cover=typeof neighbour==='number'?neighbour:neighbour?.eave??0;
  for(let floor=0;floor<heights.length;floor++){const bottom=Math.max(floorStarts[floor],edge.role==='party'?cover:0),top=floorStarts[floor]+heights[floor];if(top<=bottom+EPS)continue;const g=wallGeometry(rec,lay,frames,inner,edge.edge,bottom,top,openings[edge.edge],thickness);walls.push(g.wall);faces.push(...g.faces);}
  if(lay.storeys.parapet>0&&canonicalRoof(lay.roof.form)==='flat'){const bottom=Math.max(lay.eave,edge.role==='party'?cover:0),top=lay.eave+lay.storeys.parapet;if(top>bottom+EPS){const g=wallGeometry(rec,lay,frames,inner,edge.edge,bottom,top,[],thickness);walls.push(g.wall);faces.push(...g.faces);}}
 }
 const frontFrame=frames[rec.frontEdge??0],roof=roofGeometry(rec,lay,frontFrame,params,profile);
 if(rec._artTiers>1){
  const tiers=tierRoofGeometry({rec,lay,params},profile);roof.faces.push(...tiers.faces);roof.surfaces.push(...tiers.surfaces);
 }
 faces.push(...roof.faces);
 let crownTop=null,crownAnchors=[];
 if(family==='highrise_new'&&!rec._secondaryBase){
  const crown=highriseCrown({rec,lay,params,frames,profile});parts.push(...crown.parts);crownTop=crown.top;crownAnchors=crown.anchors;
 }
 if(family==='temple'&&params['ridge.ornament']&&params['ridge.ornament']!=='none'){
  const peak=roof.surfaces.flatMap(f=>f.vertices).reduce((a,b)=>b[1]>a[1]?b:a),r=KIT_RENDER.compound.ridgeSize;
  parts.push({key:'roof-ornament:'+params['ridge.ornament'],shape:'cyl',centre:[peak[0],peak[1]+r,peak[2]],size:[r,r,r*2],rot:[0,0,0],matRef:'x.matte',role:'roof',priority:2,tierMin:'T1',segments:KIT_RENDER.cylinderSegments[profile],module:'ridge-ornament'});
 }
 function secondary(unit,at,index=0,{size,colourRef,frame=frontFrame,capped=false,...rules}={}){
  (capped?parts:emit).push({key:'light:'+unit+':'+index,shape:'plane',centre:at,size:size||[KIT_RENDER.secondarySize,KIT_RENDER.secondarySize],rot:[0,0,0],frame,matRef:'emit',mode:3,role:'front',colourRef,window:windowSpec(rec.id+':'+unit,0,index,{family,...params,unit,...rules}),secondary:true,priority:3,tierMin:'T1'});
 }
 if(family==='tube_90s'&&!(rec._floorOffset>0)&&
  stream(rec.id,'ground:doorBulb')<KIT_RENDER.groundNight.bulbShare){
  secondary('doorBulb',transform(frontFrame,[frontLength/2,lay.storeys.ground-.2,
   KIT_RENDER.secondaryInset]),0,{capped:true});
 }
 if(family==='highrise_new'&&!rec._secondaryBase){
  for(const e of lay.edges){const f=frames[e.edge];secondary('crown',transform(f,[e.length/2,lay.eave+KIT_RENDER.secondarySize,KIT_RENDER.secondaryInset]),e.edge,{size:[e.length,KIT_RENDER.secondarySize],frame:f});}
  if((crownTop??lay.eave)-(rec.groundHeight??0)>=KIT_RENDER.obstacleHeight)for(const [i,p]of rec.footprint.entries())
   secondary('obstacle',[p[0],crownTop??(rec.groundHeight??0)+lay.eave,p[1]],i,{colourRef:'#FF3020'});
  if(params.crown==='rooftop_bar')secondary('bar',transform(frontFrame,[lay.edges[frontFrame.edge].length/2,lay.eave+KIT_RENDER.secondarySize,0]),0,{size:[lay.edges[frontFrame.edge].length/2,KIT_RENDER.secondarySize]});
 }
 if(family==='temple'&&!rec._artPart){
  const L=lay.edges[frontFrame.edge].length,yard=params.yard||KIT_RENDER.moduleDefaults.depth;
  for(const i of [0,1])secondary('lantern',transform(frontFrame,[L*(i?1-KIT_RENDER.secondarySideFraction:KIT_RENDER.secondarySideFraction),KIT_RENDER.lanternHeight,yard/2]),i);
  if(params.style==='mieu')secondary('candle',transform(frontFrame,[L/2,KIT_RENDER.candleHeight,KIT_RENDER.secondaryInset]));
  secondary('flood',transform(frontFrame,[L/2,KIT_RENDER.lanternHeight,yard]),0,{colourRef:KIT_RENDER.nightColours.warm});
 }
 if(family==='civic'){
  const L=lay.edges[frontFrame.edge].length;
  secondary('flood',transform(frontFrame,[L/2,KIT_RENDER.secondarySize,KIT_RENDER.secondaryInset]),0,{size:[L,KIT_RENDER.secondarySize]});
  if(params.programme==='hospital')secondary('canopy',transform(frontFrame,[L/2,lay.storeys.ground,KIT_RENDER.secondaryInset]));
 }
 if(family==='fr_villa'){const L=lay.edges[frontFrame.edge].length;for(const i of [0,1])secondary('gate',transform(frontFrame,[L*(i?1-KIT_RENDER.secondarySideFraction:KIT_RENDER.secondarySideFraction),KIT_RENDER.lanternHeight,KIT_RENDER.secondaryInset]),i);secondary('veranda',transform(frontFrame,[L/2,lay.storeys.ground,KIT_RENDER.secondaryInset]));}
 // Roof clutter is sampled from separate named streams, so inserting one item cannot move another.
 const isFlat=roof.form==='flat',clutterCandidates=[];
 if(isFlat){
  const picks=params.roofClutter&&typeof params.roofClutter==='object'?Object.keys(params.roofClutter).filter(k=>params.roofClutter[k]):[];for(const [k,v]of Object.entries(params))if(k.startsWith('roofClutter.')&&v)picks.push(k.slice(12));
  if(params.clutterTank&&params.clutterTank!=='none')picks.push(/_v_/.test(params.clutterTank)?'tank_v':'tank_h');if(params.clutterSolar)picks.push('solar');if(params.clutterAntenna)picks.push('antenna');if(params.clutterPots)picks.push('pots');
  for(const name of ['tank_h','tank_v','solar','antenna','pots','laundry'])if(norm.modules[name]&&(params[name]===true||typeof params[name]==='number'&&params[name]>0||params.roofClutter?.includes?.(name)))picks.push(name);
  for(const name of [...new Set(picks)]){if(profile==='T1'&&/^f1[01]_/.test(family)&&!/tank/.test(name))continue;
   const src=norm.modules[name]||kitRaw.roofClutter?.[name]&&{source:kitRaw.roofClutter[name]};if(!src)continue;const P=rec.footprint,xx=P.map(p=>p[0]),zz=P.map(p=>p[1]),minX=Math.min(...xx),maxX=Math.max(...xx),minZ=Math.min(...zz),maxZ=Math.max(...zz);let x,z,placed=false;
   for(let tryN=0;tryN<KIT_RENDER.clutterTries;tryN++){x=minX+(maxX-minX)*stream(rec.id,'clutter:'+name+':x:'+tryN);z=minZ+(maxZ-minZ)*stream(rec.id,'clutter:'+name+':z:'+tryN);const distFront=Math.abs(dot([x-frontFrame.origin[0],0,z-frontFrame.origin[2]],frontFrame.out));if(distFront<KIT_RENDER.roofClearance||!pointInside([x,z],P))continue;if(/tank/.test(name)&&stream(rec.id,'tank-rear:'+name)<KIT_RENDER.roofTankRearProbability){const depths=P.map(p=>-dot([p[0]-frontFrame.origin[0],0,p[1]-frontFrame.origin[2]],frontFrame.out));if(distFront<Math.max(...depths)*KIT_RENDER.tankRearFraction)continue;}placed=true;break;}
   if(!placed)continue;
   const n=norm.modules[name]?norm:normalizeKit({...kitRaw,modules:{[name]:src.source}}),local=expandModule(n,name,{...contextBase,W:src.source.size?.[0]||1,H:src.source.size?.[1]||1},profile,state),frame={origin:[x,(rec.groundHeight??0)+lay.eave+KIT_RENDER.roofThickness,z],u:/solar/.test(name)?[1,0,0]:frontFrame.u,out:/solar/.test(name)?[0,0,1]:frontFrame.out};
   clutterCandidates.push({name,order:stream(rec.id,'clutter-order:'+name),parts:local.filter(p=>!p.helper).map(p=>({...p,key:'roof:'+name+':'+p.key,centre:transform(frame,p.centre),frame,segments:KIT_RENDER.cylinderSegments[profile],role:'roof',clutter:name,priority:3,module:name}))});used.push(src.source);
  }
 }
 for(const c of clutterCandidates.sort((a,b)=>a.order-b.order).slice(0,KIT_RENDER.clutterLimit[profile]))parts.push(...c.parts);
 for(const f of faces){if(f.role==='roof'){f.matRef='roof';f.texRef=params.styleRoofMat||params.roofMat||params['roof.mat']||params.roofToken||params.token||(/^mkt\.roof/.test(params.roof||'')?params.roof:null);f.colourRef=params.roofTintTon;}else{const front=f.role==='front';f.matRef=family==='collective_old'?(params.subtype==='panel'?'f4.panel':'f4.wall'):family==='highrise_new'?(params.corner==='glazed'&&rec._artOriginalEdges?.[f.edge]===-1?params.glassMat||'f5.glass_neutral':params.wallMat||'f5.render'):family==='port_warehouse'?params.wallMat||'f6.block':family==='f10_suburban'?(front?params.wallFront:params.wallSide==='same'?params.wallFront:params.wallSide)||'wall':family==='f11_estate'?params.wall||'f11.paint':family==='f12_roadside'&&kitRaw.materials?.[params.wall]?params.wall:'wall';f.texRef=f.texRef||params.wall||null;f.colourRef=params.paint||params.palette||params.wallTint;}}
 // Quantities and refs are resolved before geometry upload; keep explicit substitution reasons.
 for(const p of parts){if(p.shape==='mesh')continue;const r=resolveMaterial(p,p.plugin?shopfrontData:kitRaw,{...params,...p.vars},catalog);p.material=r;p.shelter=0;if(r.reason)decisions.push(r.reason);}

 let cap=capFor(kitRaw,profile,rec.frontage||lay.edges[rec.frontEdge||0].length,used,params)+slots.length*shopfrontData.budgets.trisPerFront.ambient[profile],tri=capCounts(kitRaw,faces,parts,emit).capTris;
 if(tri>cap&&!rec._artPart){const protectedKeys=capProtected({rec,kitRaw,kitNorm:norm,params,lay,profile,catalog,neighbours,hour,state},tri,cap);for(const p of [...parts].sort((a,b)=>b.priority-a.priority||b.key.localeCompare(a.key))){if(tri<=cap)break;if(p.priority===0||protectedKeys?.has(p.key))continue;const i=parts.indexOf(p);parts.splice(i,1);tri-=partTris(p);dropped.push({key:p.key,reason:'kit cap'});}}
 const partsByTier={};for(const p of parts)partsByTier[p.tierMin||'T1']=(partsByTier[p.tierMin||'T1']||0)+1;
 return {id:rec.id,recIndex:rec.index,parts,faces,walls,roof,emit,...capCounts(kitRaw,faces,parts,emit),cap,partsByTier,decisions:[...new Set(decisions)],dropped,slots,lightGrid,params,anchors:crownAnchors};
}
// Curved skirts retain the ridge explicitly, including the odd T1 7 x 3 grid.
export function tierRoofGeometry({rec,lay,params},profile){
 const faces=[],surfaces=[],P=rec.footprint,mid=P.reduce((s,p)=>s.map((x,k)=>x+p[k]/P.length),[0,0]);
 for(let tier=1;tier<(rec._artTiers??1);tier++){
  const scale=Math.max(.35,1-tier*KIT_RENDER.artTemple.skirtInset/Math.max(1,Math.sqrt(Math.abs(area(P))))),
   poly=P.map(q=>q.map((v,k)=>mid[k]+(v-mid[k])*scale)),r={...rec,footprint:poly},
   l={...lay,eave:lay.eave+tier*(KIT_RENDER.artTemple.skirtH+KIT_RENDER.roofThickness+.05),edges:poly.map((q,j)=>({...lay.edges[j],length:Math.hypot(...sub(poly[(j+1)%poly.length],q))}))},
   p={...params,_roofCutM:tier===rec._artTiers-1?undefined:KIT_RENDER.artTemple.skirtH},roof=roofGeometry(r,l,edgeFrames(r,l)[r.frontEdge??0],p,profile);
  for(const face of roof.faces){face.key='roof_skirt:'+tier;face.texRef=params.roofToken??params.token;face.colourRef=params.roofTintTon;}
  faces.push(...roof.faces);surfaces.push(...roof.surfaces);
 }return {faces,surfaces};
}
// A composition keeps each component's canonical window identities and roof mesh.
// Shell meshes are protected massing keys; ornament is still pruned by the original cap.
function composedBuilding(input,composition){
 const {rec,kitRaw,params,lay,profile,catalog}=input;
 const plain=assembleBuilding({...input,rec:{...rec,_artSkip:true}}),parts=plain.parts.filter(p=>p.key.startsWith('dressing:')||
  p.module==='retrofit'||p.module==='ac_unit'&&String(p.bay).startsWith('ac:')),
  faces=[],walls=[],emit=[],components=[],decisions=[...plain.decisions],dropped=[];
 if(kitRaw.family==='temple'){
  const yard=composition.parts.find(p=>p.key==='yard'||p.key==='pond');
  if(yard){
   const frame=streetFrame({...rec,footprint:yard.polygon,frontEdge:0}),groups=new Map();
   for(const p of plain.parts.filter(p=>p.module==='incense_burner'||p.module==='stone_lantern')){
    const key=p.module+':'+p.bay;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p);
   }
   for(const group of groups.values()){
    const source=group.flatMap(primitiveFaces).flatMap(f=>f.vertices),lo=[0,1,2].map(k=>Math.min(...source.map(v=>v[k]))),
     hi=[0,1,2].map(k=>Math.max(...source.map(v=>v[k]))),fraction=group[0].module==='incense_burner'?.5:
      String(group[0].bay).endsWith('0')?.2:.8,
     target=frame.world([frame.lo[0]+frame.width*fraction,(frame.lo[1]+frame.hi[1])/2]),
     shift=[target[0]-(lo[0]+hi[0])/2,(rec.groundHeight??0)-lo[1],target[1]-(lo[2]+hi[2])/2];
    for(const p of group){
     const meshFaces=clipFootprintFaces(primitiveFaces(p).map(f=>({...f,vertices:f.vertices.map(v=>add(v,shift))})),yard.polygon,triangulate);
     if(meshFaces.length)parts.push({...p,key:'yard:'+p.key,shape:'mesh',meshFaces,centre:add(p.centre,shift)});
    }
   }
  }
 }
 const inputs=componentInputs(input,composition);
 for(let i=0;i<inputs.length;i++){
  const child=inputs[i],spec=composition.parts[i],prefix='massing:'+spec.key+':';
  const a=spec.structure?templeStructure({...child,profile},spec,{roofGeometry,edgeFrames,primitiveFaces,triangulate}):
   assembleBuilding({...child,kitNorm:input.kitNorm,profile,catalog,hour:input.hour,state:input.state,neighbours:{}});
  if(spec.top){
   const fr=edgeFrames(child.rec,child.lay)[child.rec.frontEdge??0],P=child.rec.footprint,
    local=P.map(p=>[dot([p[0]-fr.origin[0],0,p[1]-fr.origin[2]],fr.u),dot([p[0]-fr.origin[0],0,p[1]-fr.origin[2]],fr.out)]),
    x0=Math.min(...local.map(v=>v[0])),x1=Math.max(...local.map(v=>v[0])),z0=Math.min(...local.map(v=>v[1])),z1=Math.max(...local.map(v=>v[1])),
    // Lift a segmental crown above the host roof, including its ridge and skin.
    h=spec.top.form==='segmental'?Math.max(child.lay.eave,...plain.roof.surfaces.flatMap(f=>f.vertices.map(v=>v[1]-(child.rec.groundHeight??0))))+.05:child.lay.eave,
    H=spec.top.height,half=(x1-x0)/2,mid=(x0+x1)/2,
    segments=spec.top.form==='segmental'?KIT_RENDER.artCivic.arcSegments[profile]:2,
    radius=(half*half+H*H)/(2*H),arc=[];
   for(let j=0;j<=segments;j++){
    const x=x0+(x1-x0)*j/segments,y=spec.top.form==='segmental'?Math.sqrt(Math.max(0,radius*radius-(x-mid)**2))-(radius-H):H*(1-Math.abs(x-mid)/half);
    arc.push([x,h+Math.max(0,y)]);
   }
   if(spec.top.form==='attic_balustrade')for(const p of arc)p[1]=h+H;
   const at=(p,z)=>transform(fr,[p[0],p[1],z]);
   if(h>child.lay.eave+.001)for(const edge of child.lay.edges){
    const ef=edgeFrames(child.rec,child.lay)[edge.edge],point=(x,y)=>transform(ef,[x,y,0]);
    a.faces.push(face([point(0,child.lay.eave),point(edge.length,child.lay.eave),point(edge.length,h),point(0,h)],ef.out,
     {key:'pavilion:raised-collar',matRef:'wall',role:edge.role}));
   }
   for(let j=1;j<arc.length;j++){
    const A=arc[j-1],B=arc[j],a0=at([A[0],h],z1),b0=at([B[0],h],z1),a1=at(A,z1),b1=at(B,z1),a2=at(A,z0),b2=at(B,z0);
    a.faces.push(face([a0,b0,b1,a1],fr.out,{key:'pavilion:'+spec.top.form,matRef:'wall',role:'front'}),
     face([a2,b2,at([B[0],h],z0),at([A[0],h],z0)],mul(fr.out,-1),{key:'pavilion:back',matRef:'wall',role:'side'}),
     face([a1,b1,b2,a2],UP,{key:'pavilion:top',matRef:'roof',role:'roof',surface:true}));
   }
   a.roof.faces.push(...a.faces.filter(f=>f.key?.startsWith('pavilion:')));a.roof.surfaces=a.roof.faces.filter(f=>f.surface);
  }
  // Acute surveyed corners can put the old fixed-thickness inner miter outside
  // RB. Every new ground component is clipped to the real outer envelope.
  a.faces=a.faces.flatMap(f=>f.role==='roof'?[f]:clipFootprintFaces([f],rec.footprint,triangulate));
  for(const p of a.parts){
   const fs=primitiveFaces(p);
   if(!fs.some(f=>f.vertices.some(v=>v[1]<(rec.groundHeight??0)+2.5)))continue;
   p.meshFaces=clipFootprintFaces(fs,rec.footprint,triangulate);p.shape='mesh';
  }
  const vertices=a.faces.flatMap(f=>f.vertices);if(!vertices.length)continue;
  const min=[0,1,2].map(k=>Math.min(...vertices.map(v=>v[k]))),max=[0,1,2].map(k=>Math.max(...vertices.map(v=>v[k])));
  parts.push({key:'massing:'+spec.key,shape:'mesh',meshFaces:a.faces,shell:true,massing:true,priority:0,tierMin:'T1',module:'massing',matRef:'wall',
   centre:min.map((v,k)=>(v+max[k])/2),size:min.map((v,k)=>max[k]-v),rot:[0,0,0],role:'front'});
  for(const p of [...a.parts,...a.emit]){p.key=prefix+p.key;if(p.openingKey)p.openingKey=prefix+p.openingKey;}
  parts.push(...a.parts);emit.push(...a.emit);walls.push(...a.walls);components.push({key:spec.key,input:child,assembly:a});
  decisions.push(...a.decisions);dropped.push(...a.dropped);
 }
 const roofFaces=components.flatMap(c=>c.assembly.roof.faces),roof={...(components.find(c=>c.assembly.roof.faces.length)?.assembly.roof??components[0].assembly.roof),faces:roofFaces,surfaces:roofFaces.filter(f=>f.surface)};
 const cap=plain.cap;let tris=capCounts(kitRaw,faces,parts,emit).capTris;
 const protectedKeys=capProtected(input,tris,cap);
 for(const p of [...parts].sort((a,b)=>b.priority-a.priority||b.key.localeCompare(a.key))){
  if(tris<=cap)break;if(p.priority===0||p.massing||protectedKeys?.has(p.key))continue;
  parts.splice(parts.indexOf(p),1);tris-=partTris(p);dropped.push({key:p.key,reason:'composed building cap'});
 }
 if(tris>cap&&PREVIOUS_PROFILE[profile]){
  const lower=assembleBuilding({...input,profile:PREVIOUS_PROFILE[profile]}),byKey=new Map(lower.parts.map(p=>[p.key,p]));
  for(let i=parts.length-1;i>=0&&tris>cap;i--){
   const p=parts[i],low=byKey.get(p.key);
   if(p.massing||p.priority===0||!low||partTris(p)<=partTris(low))continue;
   tris-=partTris(p)-partTris(low);parts[i]={...low};dropped.push({key:p.key,reason:'detail reduced to nested lower-profile geometry'});
  }
 }
 const partsByTier={};for(const p of parts)partsByTier[p.tierMin||'T1']=(partsByTier[p.tierMin||'T1']||0)+1;
 return {...plain,parts,faces,walls,emit,roof,components,composition,partsByTier,dropped,...capCounts(kitRaw,faces,parts,emit),cap,
  decisions:[...new Set([...decisions,...composition.fallbacks])],anchors:composition.anchors??[],lightGrid:components.flatMap(c=>c.assembly.lightGrid??[])};
}
export function pointInside(p,P){let yes=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}

function ringsMeet(A,B){
 const side=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 return A.some((a,i)=>B.some((c,j)=>{
  const b=A[(i+1)%A.length],d=B[(j+1)%B.length];
  return [0,1].every(k=>Math.max(a[k],b[k])+EPS>=Math.min(c[k],d[k])&&
   Math.max(c[k],d[k])+EPS>=Math.min(a[k],b[k]))&&
   side(a,b,c)*side(a,b,d)<=EPS&&side(c,d,a)*side(c,d,b)<=EPS;
 }));
}
const ringContained=(A,B)=>A.every(v=>pointInside(v,B))&&!ringsMeet(A,B);

// Dressing uses supplied parcel polygons. A building footprint is not evidence
// of a yard or a property boundary; absent context stays an explicit handoff.
function placeDressing({rec,lay,params:p,norm,frames,profile,state,parts,decisions}){
 if(rec._floorOffset>0||rec._artPart)return; // Yard, boundary and stalls belong to the ground mass.
 const family=norm.family,front=frames[rec.frontEdge??0],ground=rec.groundHeight??0;
 function addModule(id,frame,width,tag){
  const m=norm.modules[id];if(!m)return;
  // New optional dressing spends the cap computed from the original facade.
  // It cannot increase a low-profile cap by adding its source module to `used`.
  for(const source of expandModule(norm,id,{...p,id:rec.id,W:width,H:lay.storeys.ground},profile,state)){
   if(source.helper)continue;
   const scale=width/(m.source.size?.[0]||m.source.dims?.[0]||width);
   const centre=[source.centre[0]*scale,source.centre[1],source.centre[2]],size=[...source.size];
   if(source.shape!=='cyl')size[0]*=scale;
   parts.push({...source,centre:transform(frame,centre),size,frame,
    key:'dressing:'+tag+':'+source.key,role:'front',module:id,
    segments:KIT_RENDER.cylinderSegments[profile],priority:id==='gate'?2:3});
  }
 }
 const parcel=rec.parcelFootprint;
 if(family==='fr_villa'){
  if(!Array.isArray(parcel)||parcel.length<3){
   decisions.push('Villa parcel boundary deferred: rec.parcelFootprint is unavailable');
  }else if(profile==='T1'||profile==='T2M'){
   decisions.push('Villa parcel boundary deferred on T1/T2M: reserved facade capacity');
  }else if(ringContained(rec.footprint,parcel)){
   const pl={edges:parcel.map((a,i)=>({edge:i,
    length:Math.hypot(...sub(parcel[(i+1)%parcel.length],a))}))};
   const pf=edgeFrames({...rec,footprint:parcel},pl);
   const frontEdge=rec.parcelFrontEdge??pf.reduce((best,f,i)=>
    dot(f.out,front.out)>dot(pf[best].out,front.out)?i:best,0);
   for(const [i,f]of pf.entries()){
    const L=pl.edges[i].length,gateW=p.gate?.includes('single')?1:3;
    const gap=i===frontEdge&&L>=gateW+2?[(L-gateW)/2,(L+gateW)/2]:null;
    const spans=gap?[[0,gap[0]],[gap[1],L]]:[[0,L]];
    for(const [span,[a,b]]of spans.entries()){
     const n=Math.floor((b-a)/2.5);if(!n)continue;
     for(let j=0;j<n;j++)addModule('boundary_wall',
      {...f,origin:transform(f,[a+j*(b-a)/n,0,0])},(b-a)/n,'boundary:'+i+':'+span+':'+j);
    }
    if(gap)addModule('gate',{...f,origin:transform(f,[gap[0],0,0])},gateW,'gate');
   }
  }else decisions.push('Villa parcel rejected: building crosses or touches the supplied boundary');
 }
 if(family==='port_warehouse'&&p.yard){
  const yard=rec.yardFootprint||parcel;
  if(!Array.isArray(yard)||yard.length<3){
   decisions.push('Warehouse yard deferred: rec.yardFootprint/parcelFootprint is unavailable');
  }else{
   const local=yard.map(v=>{const d=[v[0]-front.origin[0],0,v[1]-front.origin[2]];
    return [dot(d,front.u),dot(d,front.out)];});
   const min=local[0].map((_,i)=>Math.min(...local.map(v=>v[i])));
   const max=local[0].map((_,i)=>Math.max(...local.map(v=>v[i])));
   const rowSpec=norm.source.yard;let count=0;
   for(let row=0;row<(p.yardRows||1);row++){
    const spec=(p.yardLayout?.[row]||p.containerMix||'20ft').split('/');
    const id=spec[0]==='40hc'?'CONTAINER_40HC':spec[0]==='40ft'?'CONTAINER_40':'CONTAINER_20';
    const size=rowSpec[id].size||[12.19,id==='CONTAINER_40HC'?2.9:2.59,2.44],
     width=size[0]||12.19,height=size[1]||2.59,depth=size[2]||2.44;
    const z=min[1]+depth/2+row*(depth+1.2);
    if(z+depth/2>max[1])break;
    for(let x=min[0]+width/2;x+width/2<=max[0]&&count<32;x+=width+.3){
     const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>
      transform(front,[x+a*(width/2+.05),0,z+b*(depth/2+.05)]));
     const world=corners.map(v=>[v[0],v[2]]);
     if(!ringContained(world,yard)||ringsMeet(world,rec.footprint)||
      world.some(v=>pointInside(v,rec.footprint))||
      rec.footprint.some(v=>pointInside(v,world)))continue;
     const levels=Math.max(1,Math.min(4,Number(spec[1])||p.stackHeight||1));
     for(let level=0;level<levels;level++){
      const colour=spec[2+level];
      parts.push({key:'dressing:yard:'+row+':'+count+':'+level,module:'yard-container',
       shape:'box',centre:transform(front,[x,(level+.5)*height,z]),size:[width,height,depth],
       rot:[0,0,0],frame:front,matRef:'f6.container',
       colourRef:colour?.startsWith('#')?colour:p.containerColour,
       role:'front',priority:3,tierMin:'T1'});
     }count++;
    }
   }
   decisions.push('Warehouse yard: '+count+' container columns fitted to supplied land; lanes/gate/masts remain open');
  }
 }
 if(family==='market'){
  // Interior stalls leave the centre aisle free. Outdoor rows belong to XB5.
  const L=lay.edges[rec.frontEdge??0].length;
  for(const [i,u]of [L*.2,L*.8].entries()){
   const n=-3,centre=transform(front,[u,0,n]);
   const corners=[[-1,-1.5],[1,-1.5],[1,1.5],[-1,1.5]]
    .map(([x,z])=>transform(front,[u+x,0,n+z]));
   if(!corners.every(v=>pointInside([v[0],v[2]],rec.footprint)))continue;
   const frame={...front,origin:[centre[0],ground,centre[2]]};
   frame.origin=transform(frame,[-1,0,0]);
   addModule(i?'stall_platform':'stall_counter_wet',frame,2,'market:'+i);
  }
 }
}
