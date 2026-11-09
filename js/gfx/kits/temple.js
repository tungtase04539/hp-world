// Generic open structures. Geometry helpers are injected to avoid assembler cycles.
import {KIT_RENDER} from './render_consts.js';
import {streetFrame,carvedRect,signedArea,clipFootprintFaces} from './massing.js';
import {windowSpec} from './night.js';
export function templeStructure(input,spec,{roofGeometry,edgeFrames,primitiveFaces,triangulate}){
 const {rec,params:p,lay,profile}=input,c=KIT_RENDER.artTemple,frame=streetFrame(rec),{lo,hi,width:W,depth:D}=frame,
  fr=edgeFrames(rec,lay)[rec.frontEdge??0],parts=[],faces=[],emit=[],roofs=[],ground=rec.groundHeight??0;
 const at=(x,y,z)=>{const q=frame.world([x,z]);return [q[0],ground+y,q[1]];};
 const box=(key,x,y,z,w,h,d,matRef='wall',extra={})=>parts.push({key,shape:'box',centre:at(x,y,z),size:[w,h,d],rot:[0,0,0],frame:fr,matRef,
  role:'front',tierMin:'T1',priority:0,massing:true,module:'temple-'+spec.structure,...extra});
 const cylinder=(key,x,y,z,rt,rb,h,matRef,extra={})=>parts.push({key,shape:'cyl',centre:at(x,y,z),size:[rt,rb,h],rot:[0,0,0],matRef,
  segments:KIT_RENDER.cylinderSegments[profile],role:'front',tierMin:'T1',priority:0,massing:true,module:'temple-'+spec.structure,...extra});
 const roof=(key,P,h,extra={})=>{
  if(P.length<3)return;const r={...rec,footprint:P},l={...lay,eave:h,roof:{form:'vnRoof'},edges:P.map((a,i)=>({edge:i,length:Math.hypot(P[(i+1)%P.length][0]-a[0],P[(i+1)%P.length][1]-a[1]),bays:[]}))};
  const f=edgeFrames(r,l)[0],rf=roofGeometry(r,l,f,{...p,...extra},profile);
  for(const face of rf.faces){face.key=key+':'+(face.key??'roof');face.texRef=p.roofToken??p.token;face.matRef='roof';}
  faces.push(...rf.faces);roofs.push(rf);
 };
 if(spec.structure==='yard'||spec.structure==='pond'||spec.structure==='podium'){
  const h=spec.structure==='pond'?-c.pondDepth:lay.eave;for(let i=0;i<rec.footprint.length;i++){
   const a=rec.footprint[i],b=rec.footprint[(i+1)%rec.footprint.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),sign=signedArea(rec.footprint)>0?1:-1;
   faces.push({key:spec.structure+':'+i,vertices:[[a[0],ground,a[1]],[b[0],ground,b[1]],[b[0],ground+h,b[1]],[a[0],ground+h,a[1]]],normal:[(b[1]-a[1])*sign/L,0,(a[0]-b[0])*sign/L],matRef:'stone',role:'side'});
  }
  faces.push({key:spec.structure+':top',vertices:rec.footprint.map(q=>[q[0],ground+h,q[1]]),normal:[0,1,0],matRef:spec.structure==='pond'?'stone':'stone',colourRef:spec.structure==='pond'?'#477D7B':undefined,role:'roof',surface:true});
 }else if(spec.structure==='gate'){
  const type=spec.gate,count=type==='nghimon2'?2:4,H=type==='modern'?c.modernGateH:c.gateH,post=Math.min(c.pillarM,W/6,D/2),z=(lo[1]+hi[1])/2;
  for(let i=0;i<count;i++){const x=lo[0]+post/2+(W-post)*i/(count-1);box('gate:pillar:'+i,x,H/2,z,post,H,post);box('gate:capital:'+i,x,H+.2,z,post*1.15,.4,post*1.15);}
  if(type==='tamquan'||type==='modern'){
   box('gate:blank-panel',(lo[0]+hi[0])/2,H-c.gateBeamH/2,z,W,c.gateBeamH,Math.min(D,c.pillarM),'wood');
   const P=carvedRect(frame,lo[0],lo[1],hi[0],hi[1]);roof('gate:roof',P,H,{rise:Math.min(W,D)*.45});
   if(type==='tamquan')roof('gate:upper-roof',carvedRect(frame,lo[0]+W*.25,lo[1]+D*.15,hi[0]-W*.25,hi[1]-D*.15),H+c.skirtH,{rise:D*.4});
  }
 }else if(spec.structure==='bell'){
  const r=.16,H=c.bellH;for(const x of [lo[0]+r,hi[0]-r])for(const z of [lo[1]+r,hi[1]-r])cylinder('bell:column:'+x+':'+z,x,H/2,z,.14,r,H,'wood');
  cylinder('bell:metal',(lo[0]+hi[0])/2,H-.8,(lo[1]+hi[1])/2,c.bellRadius*.78,c.bellRadius,c.bellMetalH,'metal');
  roof('bell:roof',rec.footprint,H,{rise:Math.min(W,D)*.45});
 }else if(spec.structure==='stupa'){
  const select=(q,weights)=>{let cumulative=0;for(let i=0;i<weights.length;i++){cumulative+=weights[i];if(q<cumulative)return i;}return weights.length-1;};
  const q=Math.max(0,Math.min(.999999,(p.flare-.4)/.4)),tiers=[3,5,7][select(q,c.stupaTierWeights)],
   shape=[4,6,8][select(Math.max(0,Math.min(.999999,((p.ridgeK??.45)-.35)/.25)),c.stupaPlanWeights)],
   cx=(lo[0]+hi[0])/2,cz=(lo[1]+hi[1])/2,base=Math.min(W,D),taper=c.stupaTaper;
  for(let tier=0;tier<tiers;tier++){
   const size=base*taper**tier,h=c.stupaTierH,y=tier*h;
   if(shape===4){box('stupa:tier:'+tier,cx,y+h*.43,cz,size*.8,h*.86,size*.8,'stone');box('stupa:corbel:'+tier,cx,y+h*.93,cz,size,h*.14,size,'stone');}
   else for(const [band,radius,bottom,top]of [['tier',size*.4,y,y+h*.86],['corbel',size*.5,y+h*.86,y+h]]){
    const P=Array.from({length:shape},(_,i)=>{const a=2*Math.PI*i/shape;return frame.world([cx+Math.cos(a)*radius,cz+Math.sin(a)*radius]);});
    const vertices=P.map(q=>[q[0],ground+top,q[1]]),sign=signedArea(P)>0?1:-1;
    for(let i=0;i<shape;i++){const a=P[i],b=P[(i+1)%shape],L=Math.hypot(b[0]-a[0],b[1]-a[1]);faces.push({key:'stupa:'+band+':'+tier+':'+i,vertices:[[a[0],ground+bottom,a[1]],[b[0],ground+bottom,b[1]],vertices[(i+1)%shape],vertices[i]],normal:[(b[1]-a[1])*sign/L,0,(a[0]-b[0])*sign/L],matRef:'stone',role:'front'});}
    faces.push({key:'stupa:'+band+':top:'+tier,vertices,normal:[0,1,0],matRef:'stone',role:'roof',surface:true});
   }
  }
  cylinder('stupa:finial',cx,tiers*c.stupaTierH+.3,cz,0,.18,.6,'stone');
 }else if(spec.structure==='statue'){
  const x=(lo[0]+hi[0])/2,z=(lo[1]+hi[1])/2;cylinder('statue:base',x,.5,z,.8,.9,1,'stone');
  cylinder('statue:abstract',x,2.3,z,.3,.45,2.6,'stone',{colourRef:c.statueWhite});
 }
 for(const part of parts)faces.push(...clipFootprintFaces(primitiveFaces(part),rec.footprint,triangulate));
 const roofFaces=roofs.flatMap(r=>r.faces),roofRecord={form:roofs.length?'vnRoof':'flat',faces:roofFaces,surfaces:roofFaces.filter(f=>f.surface)};
 // A tiny independent lantern keeps the existing temple schedule and glow encoder.
 if(spec.structure==='gate'||spec.structure==='bell')emit.push({key:spec.structure+':lantern',shape:'plane',centre:at((lo[0]+hi[0])/2,Math.min(lay.eave,2.2),lo[1]),size:[.16,.16],rot:[0,0,0],frame:fr,matRef:'emit',mode:3,secondary:true,window:windowSpec(rec.id,0,rec._bayOffset??0,{family:'temple',...p,unit:'lantern'})});
 return {id:rec.id,params:p,parts:[],faces,walls:[],roof:roofRecord,emit,lightGrid:[],cap:Infinity,partsByTier:{},dropped:[],decisions:[]};
}
