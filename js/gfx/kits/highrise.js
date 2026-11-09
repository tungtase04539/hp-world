// Generic subtype silhouettes, using only the existing F5 material rows.
import {KIT_RENDER} from './render_consts.js';
import {streetFrame,carvedRect,signedArea} from './massing.js';
const add=(a,b)=>a.map((x,i)=>x+b[i]);
export function highriseCrown({rec,lay,params:p,frames,profile}){
 const cfg=KIT_RENDER.artHighrise,frame=streetFrame(rec),{lo,hi,width:W,depth:D}=frame,
  ground=rec.groundHeight??0,eave=ground+lay.eave,parts=[],anchors=[];
 const at=(x,y,z)=>{const q=frame.world([x,z]);return [q[0],y,q[1]];},f={u:[frame.u[0],0,frame.u[1]],out:[-frame.n[0],0,-frame.n[1]],edge:rec.frontEdge??0,origin:[frame.origin[0],ground,frame.origin[1]]};
 const box=(key,x,y,z,w,h,d,matRef='f5.metal',extra={})=>{
  if(w<=0||h<=0||d<=0)return;
  parts.push({key,shape:'box',centre:at(x,y,z),size:[w,h,d],rot:[0,0,0],frame:f,matRef,role:'roof',
   tierMin:'T1',priority:0,massing:true,module:'crown',...extra});
 };
 const prism=(key,P,y,h,matRef,extra={})=>{
  if(P.length<3)return;const faces=[],top=P.map(q=>[q[0],y+h,q[1]]),bottom=P.map(q=>[q[0],y,q[1]]),sign=signedArea(P)>0?1:-1;
  for(let i=0;i<P.length;i++){const j=(i+1)%P.length,a=P[i],b=P[j],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
   faces.push({key:key+':wall:'+i,vertices:[bottom[i],bottom[j],top[j],top[i]],normal:[(b[1]-a[1])*sign/L,0,(a[0]-b[0])*sign/L],role:'roof',matRef});}
  faces.push({key:key+':top',vertices:top,normal:[0,1,0],role:'roof',matRef,surface:true});
  parts.push({key,shape:'mesh',meshFaces:faces,centre:at((lo[0]+hi[0])/2,y+h/2,(lo[1]+hi[1])/2),size:[W,h,D],rot:[0,0,0],matRef,role:'roof',tierMin:'T1',priority:0,massing:true,module:'crown',...extra});
 };
 const crown=p.crown,H=crown==='flat_parapet'?cfg.parapetH:crown==='fins'?Math.max(cfg.finH[0],Math.min(cfg.finH[1],p.crownH)):
  crown==='sloped_glass'?Math.max(cfg.slopedH[0],Math.min(cfg.slopedH[1],p.crownH)):
  crown==='frame'?cfg.frameH:crown==='rooftop_bar'?cfg.frameH:p.crownH??cfg.frameH;
 const t=cfg.memberM;
 if(crown==='flat_parapet')for(const edge of lay.edges){const fr=frames[edge.edge];parts.push({key:'crown:parapet:'+edge.edge,shape:'box',centre:add(fr.origin,[fr.u[0]*edge.length/2-fr.out[0]*t/2,lay.eave+H/2,fr.u[2]*edge.length/2-fr.out[2]*t/2]),size:[edge.length,H,t],frame:fr,rot:[0,0,0],matRef:'f5.metal',role:'roof',module:'crown',priority:0,massing:true,tierMin:'T1'});}
 else if(crown==='frame')for(const edge of lay.edges){
  const fr=frames[edge.edge],count=Math.max(1,Math.floor(edge.length/cfg.frameSpan));
  for(let i=0;i<=count;i++)parts.push({key:'crown:frame:post:'+edge.edge+':'+i,shape:'box',centre:add(fr.origin,[fr.u[0]*edge.length*i/count-fr.out[0]*t/2,lay.eave+H/2,fr.u[2]*edge.length*i/count-fr.out[2]*t/2]),size:[t,H,t],frame:fr,rot:[0,0,0],matRef:p.wallMat??'f5.render',role:'roof',module:'crown',priority:0,massing:true,tierMin:'T1'});
  for(let i=0;i<count;i++)parts.push({key:'crown:frame:mullion:'+edge.edge+':'+i,shape:'box',centre:add(fr.origin,[fr.u[0]*edge.length*(i+.5)/count-fr.out[0]*t/2,lay.eave+H/2,fr.u[2]*edge.length*(i+.5)/count-fr.out[2]*t/2]),size:[t*.6,H,t*.6],frame:fr,rot:[0,0,0],matRef:'f5.metal',role:'roof',module:'crown',priority:0,massing:true,tierMin:'T1'});
  parts.push({key:'crown:frame:beam:'+edge.edge,shape:'box',centre:add(fr.origin,[fr.u[0]*edge.length/2-fr.out[0]*t/2,lay.eave+H-cfg.frameBeamH/2,fr.u[2]*edge.length/2-fr.out[2]*t/2]),size:[edge.length,cfg.frameBeamH,t],frame:fr,rot:[0,0,0],matRef:'f5.acp',role:'roof',module:'crown',priority:0,massing:true,tierMin:'T1'});
 }
 else if(crown==='fins')for(const edge of lay.edges){const fr=frames[edge.edge],count=Math.max(1,Math.floor(edge.length/cfg.finSpacing));
  for(let i=0;i<count;i++)parts.push({key:'crown:fin:'+edge.edge+':'+i,shape:'box',centre:add(fr.origin,[fr.u[0]*edge.length*(i+.5)/count-fr.out[0]*cfg.finDepth/2,lay.eave+H/2,fr.u[2]*edge.length*(i+.5)/count-fr.out[2]*cfg.finDepth/2]),size:[cfg.finWidth,H,cfg.finDepth],frame:fr,rot:[0,0,0],matRef:'f5.metal',role:'roof',module:'crown',priority:0,massing:true,tierMin:'T1'});
 }
 else if(crown==='sloped_glass'){
  const angle=cfg.slopeDegrees[0]+(cfg.slopeDegrees[1]-cfg.slopeDegrees[0])*Math.max(0,Math.min(1,((p.crownH??6)-3)/6)),run=Math.min(D,H/Math.tan(angle*Math.PI/180)),P=carvedRect(frame,lo[0],lo[1],hi[0],lo[1]+run),faces=[];
  const top=P.map(q=>{const z=frame.local(q)[1];return [q[0],eave+(1-(z-lo[1])/run)*H,q[1]];}),bottom=P.map(q=>[q[0],eave,q[1]]);
  for(let i=0;i<P.length;i++){const j=(i+1)%P.length,d=[P[j][0]-P[i][0],P[j][1]-P[i][1]],L=Math.hypot(...d),sign=signedArea(P)>0?1:-1;faces.push({key:'crown:sloped:side:'+i,vertices:[bottom[i],bottom[j],top[j],top[i]],normal:[sign*d[1]/L,0,-sign*d[0]/L],matRef:p.glassMat??'f5.glass_neutral',role:'roof'});}
  faces.push({key:'crown:sloped:glass',vertices:top,normal:[0,1,0],matRef:p.glassMat??'f5.glass_neutral',role:'roof',surface:true});
  parts.push({key:'crown:sloped_glass',shape:'mesh',meshFaces:faces,centre:at((lo[0]+hi[0])/2,eave+H/2,lo[1]+run/2),size:[W,H,run],rot:[0,0,0],matRef:p.glassMat??'f5.glass_neutral',role:'roof',tierMin:'T1',priority:0,massing:true,module:'crown'});
 }
 else if(crown==='rooftop_bar'){
  const inset=Math.min(cfg.barSetback,W/5,D/5),P=carvedRect(frame,lo[0]+inset,lo[1]+inset,hi[0]-inset,hi[1]-inset);
  prism('crown:rooftop_bar',P,eave,.45,'f5.render');
  const glass=carvedRect(frame,lo[0]+inset,lo[1]+inset,hi[0]-inset,lo[1]+D*.5);
  prism('crown:bar:glass-box',glass,eave+.45,H-.45,p.glassMat??'f5.glass_neutral');
  box('crown:bar:canopy',(lo[0]+hi[0])/2,eave+H+cfg.canopyH/2,(lo[1]+hi[1])/2,W-2*inset,cfg.canopyH,D-2*inset,'f5.acp');
  for(const x of [lo[0]+inset+t/2,hi[0]-inset-t/2])box('crown:bar:post:'+x,x,eave+H/2,hi[1]-inset-t/2,t,H,t,'f5.metal');
  for(let i=0;i<cfg.barTreeAnchors;i++)anchors.push({kind:'tree',source:'rooftop_bar',at:at(lo[0]+inset+(W-2*inset)*(i+.5)/cfg.barTreeAnchors,eave,hi[1]-inset)});
 }
 // These dimensions have no XB1 param field. Map the existing crown-height draw
 // into the authored roof ranges; no second seed or signature override is made.
 const q=Math.max(0,Math.min(1,((p.crownH??6)-3)/6)),share=cfg.screenArea[0]+q*(cfg.screenArea[1]-cfg.screenArea[0]),
  screenH=cfg.screenH[0]+q*(cfg.screenH[1]-cfg.screenH[0]),hostArea=Math.abs(signedArea(rec.footprint));
 const screenPolygon=scale=>carvedRect(frame,(lo[0]+hi[0]-W*scale)/2,(lo[1]+hi[1]-D*scale)/2,
  (lo[0]+hi[0]+W*scale)/2,(lo[1]+hi[1]+D*scale)/2);
 let scale=Math.sqrt(share);
 if(Math.abs(hostArea-W*D)>1e-6){
  let low=0,high=1;
  for(let i=0;i<KIT_RENDER.artScreenClipIterations;i++){
   const mid=(low+high)/2;
   if(Math.abs(signedArea(screenPolygon(mid)))<hostArea*share)low=mid;else high=mid;
  }
  scale=(low+high)/2;
 }
 const sw=W*scale,sd=D*scale,plantBottom=eave,P=screenPolygon(scale);
 prism('roof:mechanical-screen',P,plantBottom,screenH,'f5.trim.screens',{module:'roof-screen'});
 const tanks=cfg.tanks[0]+Math.min(cfg.tanks[1]-cfg.tanks[0],Math.floor(q*(cfg.tanks[1]-cfg.tanks[0]+1)));
 for(let i=0;i<tanks;i++){
  const x=(lo[0]+hi[0]-sw)/2+sw*(i+.5)/tanks,z=(lo[1]+hi[1])/2;
  parts.push({key:'roof:tank:'+i,shape:'cyl',centre:at(x,plantBottom+screenH+cfg.tankH/2,z),size:[cfg.tankR,cfg.tankR,cfg.tankH],segments:KIT_RENDER.cylinderSegments[profile],rot:[0,0,0],matRef:'f5.inox',role:'roof',module:'roof-tank',tierMin:'T1',priority:3});
 }
 if(profile==='T3'||profile==='T2')for(const edge of lay.edges){const fr=frames[edge.edge];parts.push({key:'roof:bmu:'+edge.edge,shape:'box',centre:add(fr.origin,[fr.u[0]*edge.length/2-fr.out[0]*t,lay.eave+cfg.bmuH/2,fr.u[2]*edge.length/2-fr.out[2]*t]),size:[edge.length,cfg.bmuH,t/2],frame:fr,rot:[0,0,0],matRef:'f5.metal',role:'roof',module:'roof-bmu',tierMin:'T2',priority:3});}
 const antennas=Math.min(cfg.antennas,Math.floor(q*(cfg.antennas+1)));
 for(let i=0;i<antennas;i++)box('roof:antenna:'+i,(lo[0]+hi[0])/2+i*cfg.antennaSpacing,plantBottom+screenH+cfg.antennaH/2,(lo[1]+hi[1])/2,cfg.antennaWidth,cfg.antennaH,cfg.antennaWidth,'f5.metal',{module:'roof-antenna',priority:3,massing:false});
 return {parts,anchors,height:H,top:Math.max(eave+H+(crown==='rooftop_bar'?cfg.canopyH:0),plantBottom+screenH+cfg.tankH,antennas?plantBottom+screenH+cfg.antennaH:0)};
}
