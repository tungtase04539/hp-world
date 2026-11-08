// Inactive parked-only adapter. No actors, physics, fleet or vehicle templates.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {motorbikeGeometry,motorbikeFarGeometry,kitMaterial,Kit,CH,OPT,optWord,BIKE_PAINT,box,beam,ell} from '../../models_kit.js';
import {bikeGeometry} from '../../vehicles.js';
import {STREET_KIT,STREET_RULES} from './street_data.js';
import {PARKED_ENVELOPE} from './parked.js';
import {registerWarm} from '../warmup.js';
import {BUDGET,SHARES} from '../budget.js';
import {SESSION_LIMITS} from './cull.js';

const PROFILES=['T3','T2','T2M','T1','T0'],ROW=STREET_KIT.bike_row;
const ADAPTERS=Object.freeze({scooter:'motorbikeGeometry(scooter, rider:none) / motorbikeFarGeometry(rider:false)',underbone:'motorbikeGeometry(underbone, rider:none) / local open underbone far',manual_sport:'local manual: open kit wheels + tank, engine, frame, exhaust',ebike:'local electric: bicycle frame + battery and rear hub',bicycle:'bikeGeometry(true) / local low-poly diamond frame'});
const MISSING_SOURCE_VARIANTS=Object.freeze([
 Object.freeze({type:'manual_sport',part:'body',lods:Object.freeze([0,1]),needsLookApproval:true}),
 Object.freeze({type:'ebike',part:'body',lods:Object.freeze([0,1]),needsLookApproval:true}),
 Object.freeze({type:'bicycle',part:'far_geometry',lods:Object.freeze([1]),needsLookApproval:true}),
]);
let serial=0;
const tris=g=>(g.index?.count??g.attributes.position.count)/3;
const bytes=g=>Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)+(g.index?.array.byteLength??0);
const attributes=['position','normal','color','aKit'];
function clean(g){for(const k of Object.keys(g.attributes))if(!attributes.includes(k))g.deleteAttribute(k);g.clearGroups();if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));return g;}
function convertBicycle(g){
 clean(g);const n=g.attributes.position.count,kit=new Float32Array(n*4),c=g.attributes.color;
 const frame=new THREE.Color(0x2f6f9f);
 for(let i=0;i<n;i++){
  kit[i*4]=Math.abs(c.getX(i)-frame.r)<1e-5&&Math.abs(c.getY(i)-frame.g)<1e-5?CH.PAINT:CH.FIX;
  kit[i*4+3]=.7;if(kit[i*4]===CH.PAINT)c.setXYZ(i,1,1,1);
 }g.setAttribute('aKit',new THREE.BufferAttribute(kit,4));return g;
}
function withoutPaint(g){
 const kit=g.attributes.aKit,index=g.index.array,keep=[];
 for(let i=0;i<index.length;i+=3)if(![index[i],index[i+1],index[i+2]].some(v=>kit.getX(v)===CH.PAINT))keep.push(index[i],index[i+1],index[i+2]);
 g.setIndex(keep);return g;
}
function lowBicycle(){
 const K=new Kit(),paint={ch:CH.PAINT,r:.6};
 for(const z of [-.52,.52]){
  K.add(new THREE.TorusGeometry(.34,.025,3,10).rotateY(Math.PI/2).translate(0,.34,z),{c:0x1c1d20,r:.9});
  for(const a of [0,Math.PI/2])K.add(beam([0,.34+Math.sin(a)*.30,z+Math.cos(a)*.30],[0,.34-Math.sin(a)*.30,z-Math.cos(a)*.30],.012,.012),{c:0xb8bcc2,r:.4,m:1});
 }
 const bb=[0,.3,-.02],seat=[0,.82,-.2],head=[0,.86,.38],back=[0,.34,-.52],front=[0,.34,.52];
 for(const [a,b] of [[bb,seat],[seat,head],[head,bb],[bb,back],[seat,back],[head,front]])K.add(beam(a,b,.035,.035),paint);
 K.add(box(.54,.035,.035,0,1.02,.33),{c:0xb8bcc2,r:.4,m:1});K.add(box(.15,.06,.26,0,.92,-.2),{c:0x1c1d20});return K.build();
}
function variant(type,lod){
 if(!Object.hasOwn(ADAPTERS,type))throw Error('Unknown parked semantic type '+type);
 if(type==='scooter')return lod===0?motorbikeGeometry('scooter',{rider:'none'}):motorbikeFarGeometry({rider:false});
 if(type==='bicycle')return lod===0?convertBicycle(bikeGeometry(true).clone()):lowBicycle();
 const K=new Kit();
 if(type==='ebike'){
  K.parts.push(lod===0?convertBicycle(bikeGeometry(true).clone()):lowBicycle());
  K.add(box(.15,.38,.16,0,.55,-.12,0,0,-.1),{ch:CH.PAINT,r:.5});
  K.add(new THREE.CylinderGeometry(.12,.12,.13,8).rotateZ(Math.PI/2).translate(0,.34,-.52),{c:0x33373a,r:.5,m:.3});
  K.add(box(.22,.04,.32,0,.74,-.57),{c:0x5c6166,r:.5});return K.build();
 }
 if(lod===0&&type==='underbone')return motorbikeGeometry('underbone',{rider:'none'});
 K.parts.push(withoutPaint(lod===0?motorbikeGeometry('underbone',{rider:'none'}):motorbikeFarGeometry({rider:false})));
 const paint={ch:CH.PAINT,r:.4};
 if(type==='manual_sport'){
  K.add(ell([0,.79,.14],.20,.17,.30,lod===0?8:5,4),paint);
  K.add(box(.32,.32,.30,0,.43,.02),{c:0x5c6166,r:.5,m:.5});
  for(const sign of [-1,1]){
   K.add(beam([sign*.12,.76,.39],[sign*.14,.4,-.25],.035,.035),{c:0x33373a,r:.5,m:.3});
   K.add(beam([sign*.12,.76,.39],[sign*.12,.76,-.42],.035,.035),paint);
  }
  K.add(beam([-.19,.34,-.10],[-.22,.40,-.82],.075,.075),{c:0xa8adad,r:.35,m:.7});
 }else{
  K.add(beam([0,.48,0],[0,.72,.44],.12,.12),paint);
  K.add(box(.24,.22,.40,0,.60,-.5),paint);
 }return K.build();
}
function accessories(b,lod,source){
 const K=new Kit(),n=lod===0?8:5;
 const helmet=(center,rx,ry,rz)=>{
  // The helmet shell is supplied by the kit where applicable. These two
  // near-only details keep every helmet on the shared CH.HELM channel: a
  // small visor/brim and one triangular ridge, 18 triangles per helmet.
  if(lod!==0)return;
  K.add(box(rx*1.8,.018,rz*.6,center[0],center[1]+ry*.12,center[2]+rz*.92),{ch:CH.HELM,r:.4,shade:.85});
  K.add(new THREE.CylinderGeometry(.009,.009,rz*1.4,3,1,true).rotateX(Math.PI/2).translate(center[0],center[1]+ry*.94,center[2]),{ch:CH.HELM,r:.4});
 };
 if(b.extras.helmetMirror){
  const stock=lod===0&&['scooter','underbone','manual_sport'].includes(b.type);
  if(stock){
   // Read the riderless source shell so details follow the kit grip position.
   const bounds=new THREE.Box3(),p=source.attributes.position,k=source.attributes.aKit;
   for(let i=0;i<k.count;i++)if(k.getX(i)===CH.HELM)bounds.expandByPoint(new THREE.Vector3().fromBufferAttribute(p,i));
   const center=bounds.getCenter(new THREE.Vector3());center.y=bounds.max.y-.115;
   helmet(center.toArray(),.125,.115,.145);
  }else{K.add(ell([.23,.95,.36],.12,.11,.14,n,4),{ch:CH.HELM,r:.4});helmet([.23,.95,.36],.12,.11,.14);}
 }
 if(b.extras.helmetSeat){K.add(ell([0,.98,-.40],.13,.12,.15,n,4),{ch:CH.HELM,r:.4});helmet([0,.98,-.40],.13,.12,.15);}
 if(b.extras.raincoat)K.add(ell([0,.92,-.5],.22,.045,.27,n,3),{c:Number.parseInt(STREET_KIT.colours['s.tarp_blue'].slice(1),16),r:.8});
 if(b.extras.cover){
  // Original plain draped cover, not a logo or a stock vehicle livery.
  K.add(ell([0,.73,-.06],.29,.49,.88,n,4),{c:Number.parseInt(STREET_KIT.colours['fb.indigo'].slice(1),16),r:.9});
 }
 return K.parts.length?K.build():null;
}
function bodyBounds(source,type,lod,lean){
 const bounds=new THREE.Box3(),p=source.attributes.position,k=source.attributes.aKit,point=new THREE.Vector3(),rotation=new THREE.Matrix4().makeRotationZ(lean);
 const stockMirrors=lod===0&&['scooter','underbone','manual_sport'].includes(type);
 for(const i of source.index.array){
  if(k.getX(i)===CH.HELM)continue;
  point.fromBufferAttribute(p,i);
  // models_kit.handlebar uses CH.FIX for mirrors: stem r=.4, shell r=.35,
  // face r=.08/m=1. Limit the filter to their stock handlebar bounds so
  // grips (r=.7), the bar (r=.5) and body panels still set the body size.
  if(stockMirrors&&k.getX(i)===CH.FIX&&point.y>1.06&&point.z>.35&&point.z<.55&&[.4,.35,2.08].some(r=>Math.abs(k.getW(i)-r)<1e-6))continue;
  bounds.expandByPoint(point.applyMatrix4(rotation));
 }
 return bounds;
}
function realized(b,lod,cache,measurements){
 if(!Number.isInteger(b.paintToken)||b.paintToken<0||b.paintToken>=0x100000000||!Number.isInteger(b.seed)||b.seed<0||b.seed>255)throw Error('Invalid parked paint token/seed '+b.id);
 const paintHex=BIKE_PAINT[b.paintToken%BIKE_PAINT.length];
 if(b.paint!==undefined&&b.paint!==paintHex)throw Error('Paint outside the resolved kit token '+b.id);
 if(!b.extras)throw Error('Parked extras missing '+b.id);
 const expected=optWord([OPT.PARKED,...(b.extras.helmetMirror?[OPT.MIRRORHELM]:[])],b.seed);
 if(b.opt!==undefined&&b.opt!==expected)throw Error('Incompatible parked options '+b.id);
 const key=b.type+':'+lod;let source=cache.get(key);
 if(!source){source=clean(variant(b.type,lod));cache.set(key,source);}
 const body=bodyBounds(source,b.type,lod,b.lean??0),fitKey=b.type+':fit';let fit=cache.get(fitKey);
 if(fit===undefined){
  // Cards and T0 can realize mid first; all LODs still use the near body.
  const nearKey=b.type+':0';let near=cache.get(nearKey);
  if(!near){near=clean(variant(b.type,0));cache.set(nearKey,near);}
  const size=(lod===0?body:bodyBounds(near,b.type,0,b.lean??0)).getSize(new THREE.Vector3());
  fit=Math.min(1,(PARKED_ENVELOPE.width-.02)/size.x,(PARKED_ENVELOPE.height-.02)/size.y,(PARKED_ENVELOPE.depth-.02)/size.z);
  cache.set(fitKey,fit);
 }
 const parts=[source.clone()],extra=accessories(b,lod,source);if(extra)parts.push(extra);
 const g=parts.length===1?parts[0]:mergeGeometries(parts,false);if(parts.length>1)parts.forEach(p=>p.dispose());
 g.rotateZ(b.lean??0);g.computeBoundingBox();const bb=g.boundingBox,size=new THREE.Vector3();bb.getSize(size);
 // Anchor the body in the envelope; mirrors/helmets may protrude by their
 // own extent without shrinking or shifting the bike when LOD changes.
 g.translate(-(body.min.x+body.max.x)/2,-body.min.y,-(body.min.z+body.max.z)/2);g.scale(fit,fit,fit);
 measurements[key]??={sourceTriangles:tris(source),sourceBounds:size.toArray(),bodyBounds:body.getSize(new THREE.Vector3()).toArray(),fitScale:[fit,fit,fit],adapter:ADAPTERS[b.type]};
 const k=g.attributes.aKit,c=g.attributes.color,paint=new THREE.Color(paintHex),opt=new Float32Array(k.count);
 for(let i=0;i<k.count;i++){
  if(k.getZ(i)!==0)throw Error('Rider limb in parked geometry');
  if(k.getX(i)===CH.PAINT){c.setXYZ(i,c.getX(i)*paint.r,c.getY(i)*paint.g,c.getZ(i)*paint.b);k.setX(i,CH.FIX);}
  opt[i]=expected;
 }
 g.setAttribute('aOpt',new THREE.BufferAttribute(opt,1));
 g.setAttribute('aParkedCard',new THREE.Float32BufferAttribute(new Float32Array(k.count),1));
 g.setAttribute('aParkedUV',new THREE.Float32BufferAttribute(new Float32Array(k.count*2),2));
 const p=b.pose,scale=b.scale??[1,1,1];
 const matrix=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.pitch??0,p.yaw,p.roll??0,'YZX'));
 matrix.scale(new THREE.Vector3(...scale));matrix.setPosition(p.x,p.y,p.z);g.applyMatrix4(matrix);return g;
}
function mergedBatch(parts,material,cell,lod,cast){
 const g=mergeGeometries(parts.map(p=>p.g),false);let offset=0,vertexOffset=0;
 const ranges=[];for(const p of parts){ranges.push({...p,vertexOffset,vertexCount:p.g.attributes.position.count,indices:g.index.array.slice(offset,offset+p.g.index.count)});offset+=p.g.index.count;vertexOffset+=p.g.attributes.position.count;delete ranges.at(-1).g;p.g.dispose();}
 g.computeBoundingBox();g.computeBoundingSphere();g.setDrawRange(0,0);
 const mesh=new THREE.Mesh(g,material);mesh.name='gfx_street_parked_'+cell+'_'+lod;
 Object.assign(mesh.userData,{gfxSys:'street',gfx2:true,noCull:true,dyn:true,streetCast:cast,cell,lod});
 mesh.userData.parkedRanges=Object.freeze(ranges.map(r=>Object.freeze({id:r.id,kind:r.kind,vertexOffset:r.vertexOffset,vertexCount:r.vertexCount})));
 mesh.castShadow=cast;mesh.receiveShadow=false;mesh.frustumCulled=false;mesh.raycast=()=>{};mesh.visible=false;
 if(cast)mesh.customDepthMaterial=material.userData.depth;
 return {mesh,ranges,cell,lod,capacity:g.index.count};
}
function setRanges(batch,selected){
 const index=batch.mesh.geometry.index;let n=0;
 for(const range of selected){index.array.set(range.indices,n);n+=range.indices.length;}
 index.needsUpdate=true;batch.mesh.geometry.setDrawRange(0,n);batch.mesh.visible=n>0;return n/3;
}
function lodPolicy(profile){
 const caps=STREET_RULES.caps.lod_radius_m[profile],near=({T3:40,T2:40,T2M:25,T1:20,T0:0})[profile];
 // Bike-specific 120m card transition overrides the generic street LOD1
 // radius; profile cull is still binding. T0 is mid only, T1 ends at 80m.
 return {near:Math.min(near,caps[0]),far:120,cull:Math.min(caps[2],profile==='T1'?80:Infinity),cards:profile!=='T0'&&profile!=='T1'};
}
function atlasLayout(rows,profile){
 const tileW=profile==='T2M'?128:256,tileH=tileW/4,limit=profile==='T2M'?1024:4096;
 const columns=Math.min(limit/tileW,Math.max(1,Math.ceil(Math.sqrt(rows*2/4))));
 const width=THREE.MathUtils.ceilPowerOfTwo(columns*tileW),height=THREE.MathUtils.ceilPowerOfTwo(Math.ceil(rows*2/columns)*tileH);
 if(width>limit||height>limit)throw Error('Parked row-card atlas capacity exceeded');
 return {width,height,tileW,tileH,columns};
}
function cardGeometry(bounds,S,origin,slots,A){
 const r=[S.nz,-S.nx],P=[],N=[],UV=[],front=[],back=[];
 for(const [u,y] of [[bounds[0],bounds[1]],[bounds[2],bounds[1]],[bounds[2],bounds[3]],[bounds[0],bounds[3]]]){
  P.push(origin[0]+r[0]*u,y,origin[1]+r[1]*u);N.push(S.nx,0,S.nz);
 }
 for(const [i,[u,v]] of [[0,0],[1,0],[1,1],[0,1]].entries()){
  const f=slots[0],b=slots[1],inset=.5;
  front.push((f.x+inset+u*(A.tileW-2*inset))/A.width,(f.y+inset+v*(A.tileH-2*inset))/A.height);
  back.push((b.x+inset+(1-u)*(A.tileW-2*inset))/A.width,(b.y+inset+v*(A.tileH-2*inset))/A.height);
  UV.push(front[i*2],front[i*2+1]);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(Array(12).fill(1),3));
 g.setAttribute('aKit',new THREE.Float32BufferAttribute(Array.from({length:4},()=>[CH.FIX,0,0,.8]).flat(),4));
 g.setAttribute('aOpt',new THREE.Float32BufferAttribute(Array(4).fill(optWord([OPT.PARKED],0)),1));
 g.setAttribute('aParkedCard',new THREE.Float32BufferAttribute(Array(4).fill(1),1));g.setAttribute('aParkedUV',new THREE.Float32BufferAttribute(UV,2));g.setIndex([0,1,2,0,2,3]);
 return {g,front,back};
}
function cardMaterial(base,texture){
 const m=base.clone();m.name='kit_parked_cards';m.side=THREE.DoubleSide;
 m.onBeforeCompile=shader=>{
  base.onBeforeCompile(shader);shader.uniforms.uParkedAtlas={value:texture};
  shader.vertexShader='attribute float aParkedCard; attribute vec2 aParkedUV; varying float vParkedCard; varying vec2 vParkedUV;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvParkedCard=aParkedCard; vParkedUV=aParkedUV;');
  shader.fragmentShader='uniform sampler2D uParkedAtlas; varying float vParkedCard; varying vec2 vParkedUV;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','if(vParkedCard>0.5){vec4 card=texture2D(uParkedAtlas,vParkedUV);if(card.a<0.5)discard;outgoingLight=card.rgb;diffuseColor.a=card.a;}\n#include <opaque_fragment>');
 };
 m.customProgramCacheKey=()=>base.customProgramCacheKey()+'|parked-row-atlas/1';return m;
}
function bakeCards(plan,renderer,base,cache,measurements,own){
 if(!renderer?.render||!renderer?.setRenderTarget)throw Error('Parked row cards require an injected renderer');
 const rows=plan.bikeRows,A=atlasLayout(rows.length,plan.profile),byId=new Map(plan.bikes.map(b=>[b.id,b])),sides=new Map(plan.input.sides.map(s=>[s.id,s]));
 const target=new THREE.WebGLRenderTarget(A.width,A.height,{depthBuffer:true,stencilBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});
 target.texture.name='parked_rows';target.texture.colorSpace=THREE.LinearSRGBColorSpace;own.target=target;
 own.targetBytes=A.width*A.height*8;const result=[];
 const previous={target:renderer.getRenderTarget(),viewport:renderer.getViewport(new THREE.Vector4()),scissor:renderer.getScissor(new THREE.Vector4()),test:renderer.getScissorTest(),color:renderer.getClearColor(new THREE.Color()).clone(),alpha:renderer.getClearAlpha(),autoClear:renderer.autoClear,tone:renderer.toneMapping,space:renderer.outputColorSpace};
 try{
  renderer.setRenderTarget(target);renderer.setViewport(0,0,A.width,A.height);renderer.setScissorTest(false);renderer.setClearColor(0,0);renderer.autoClear=false;renderer.toneMapping=THREE.NoToneMapping;renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.clear(true,true,true);
  for(let k=0;k<rows.length;k++){
   const row=rows[k],S=sides.get(row.side);if(!S)throw Error('Missing parked row side '+row.id);
   const members=row.members.map(id=>byId.get(id));if(!members.length||members.some(b=>!b))throw Error('Empty/orphan parked row '+row.id);
   const parts=[];let g;
   try{for(const b of members)parts.push(realized(b,1,cache,measurements));g=mergeGeometries(parts,false);}finally{parts.forEach(p=>p.dispose());}
   try{
    own.bakePeakBytes=Math.max(own.bakePeakBytes,2*bytes(g));
    const origin=[members.reduce((s,b)=>s+b.pose.x,0)/members.length,members.reduce((s,b)=>s+b.pose.z,0)/members.length],r=[S.nz,-S.nx];
    g.translate(-origin[0],0,-origin[1]);const p=g.attributes.position;
    let lo=Infinity,hi=-Infinity,bottom=Infinity,top=-Infinity,depth=0;
    for(let i=0;i<p.count;i++){const u=p.getX(i)*r[0]+p.getZ(i)*r[1];lo=Math.min(lo,u);hi=Math.max(hi,u);bottom=Math.min(bottom,p.getY(i));top=Math.max(top,p.getY(i));depth=Math.max(depth,Math.abs(p.getX(i)*S.nx+p.getZ(i)*S.nz));}
    lo-=.04;hi+=.04;bottom-=.02;top+=.02;
    const scene=new THREE.Scene(),mesh=new THREE.Mesh(g,base);mesh.frustumCulled=false;scene.add(mesh);
    scene.add(new THREE.HemisphereLight(0xffffff,0x7d7a73,3));
    const slots=[];
    for(let view=0;view<2;view++){
     const tile=k*2+view,x=tile%A.columns*A.tileW,y=Math.floor(tile/A.columns)*A.tileH;slots.push({x,y});
     const sign=view===0?1:-1,camera=new THREE.OrthographicCamera(-(hi-lo)/2,(hi-lo)/2,(top-bottom)/2,-(top-bottom)/2,.01,depth*2+25);
     const mid=(lo+hi)/2,cy=(bottom+top)/2;
     camera.position.set(r[0]*mid+S.nx*sign*(depth+10),cy,r[1]*mid+S.nz*sign*(depth+10));camera.lookAt(r[0]*mid,cy,r[1]*mid);camera.updateMatrixWorld(true);
     renderer.setViewport(x,y,A.tileW,A.tileH);renderer.setScissor(x,y,A.tileW,A.tileH);renderer.setScissorTest(true);renderer.render(scene,camera);
    }
    const card=cardGeometry([lo,bottom,hi,top],S,origin,slots,A);
    own.temporary.add(card.g);
    result.push({...card,id:row.id,kind:'card',members:[...row.members],cell:row.cell,normal:[S.nx,S.nz],origin});
   }finally{g.dispose();}
  }
 }finally{
  renderer.setRenderTarget(previous.target);renderer.setViewport(previous.viewport);renderer.setScissor(previous.scissor);renderer.setScissorTest(previous.test);renderer.setClearColor(previous.color,previous.alpha);renderer.autoClear=previous.autoClear;renderer.toneMapping=previous.tone;renderer.outputColorSpace=previous.space;
 }
 return result;
}
function activeTris(g){
 const index=g.index.array,k=g.attributes.aKit,o=g.attributes.aOpt;let n=0;
 const enabled=i=>{const gate=k.getY(i);if(!gate)return true;const on=(Math.floor(o.getX(i)/2**(Math.abs(gate)-1))%2)===1;return gate>0?on:!on;};
 for(let i=0;i<index.length;i+=3)if(enabled(index[i])&&enabled(index[i+1])&&enabled(index[i+2]))n++;
 return n;
}
function budget(profile,calls,submitted,shadow,other={},shadowCalls=0){
 const b=BUDGET[profile],reservation=SESSION_LIMITS[profile],callsTotal=Math.floor((b.callsMain??b.callsTotal)*STREET_RULES.caps.draw_calls_street_share[profile]);
 const streetTriangles=SHARES[profile]?SHARES[profile].trisTotal.street*b.trisTotal:null;
 const limits={calls:callsTotal-reservation.calls,callsStreetTotal:callsTotal,triangles:streetTriangles===null?null:streetTriangles-reservation.triangles,trianglesStreetTotal:streetTriangles,trianglesPipeline:b.trisTotal};
 limits.callsPipeline=b.callsTotal;
 const measured={callsStreet:calls+(other.callsStreet??reservation.calls),callsPipeline:calls+shadowCalls+(other.callsPipeline??reservation.calls),trianglesStreet:submitted+(other.trianglesStreet??reservation.triangles),trianglesPipeline:submitted+shadow+(other.trianglesPipeline??reservation.triangles)};
 const keys=['callsStreet','callsPipeline','trianglesStreet','trianglesPipeline'],valid=keys.every(k=>other[k]===undefined||Number.isFinite(other[k])&&other[k]>=0),complete=keys.every(k=>Number.isFinite(other[k]));
 const ok=valid&&calls<=limits.calls&&measured.callsStreet<=limits.callsStreetTotal&&measured.callsPipeline<=b.callsTotal&&(limits.triangles===null||submitted<=limits.triangles)&&(streetTriangles===null||measured.trianglesStreet<=streetTriangles)&&measured.trianglesPipeline<=b.trisTotal;
 return {ok,limits,measured,complete,pending:complete?[]:['other session-2 producers','full world pipeline']};
}

/** Common visual ABI. A renderer is required for profiles with far row cards.
 * All meshes stay unpublished until ready. At most two submitted batches per
 * cell: near kit and a combined mid-kit/far-card batch. No per-bike material. */
export function buildParkedRows(plan,options={}){
 const profile=options.profile??plan.profile;if(!PROFILES.includes(profile)||profile!==plan.profile)throw Error('Parked profile must match the finished plan');
 const policy=lodPolicy(profile),id='street.parked.'+(++serial),meshes=[],batches=[],warm=[],cache=new Map(),measurements={};
 const own={target:null,targetBytes:0,bakePeakBytes:0,material:null,temporary:new Set()},renderer=options.renderer;
 const maxBytes=Math.min(options.maxBufferBytes??Infinity,BUDGET[profile].gfx2TexMiB*1024*1024);
 let disposed=false,lost=false,initialized=false,epoch=0,promise,lastCamera=null,lastView={},last=null;
 const byId=new Map((plan.bikes??[]).map(b=>[b.id,b])),rowById=new Map((plan.bikeRows??[]).map(r=>[r.id,r]));
 const near=new Set((plan.bikeLods?.near??[]).filter(id=>byId.has(id)));
 const base=kitMaterial({name:'parked',walk:'none',shirts:false,std:!['T0','T1'].includes(profile)});
 function cleanup(){
  initialized=false;for(const off of warm.splice(0))off();
  for(const m of meshes.splice(0)){m.removeFromParent();m.geometry.dispose();}batches.length=0;
  own.material?.dispose();own.material=null;own.target?.dispose();own.target=null;own.targetBytes=0;
  for(const g of own.temporary)g.dispose();own.temporary.clear();
  for(const g of cache.values())if(g.isBufferGeometry)g.dispose();cache.clear();last=null;
 }
 function resources(){
  const gpuGeometry=meshes.reduce((n,m)=>n+bytes(m.geometry),0),rangeBytes=batches.reduce((n,b)=>n+b.ranges.reduce((s,r)=>s+r.indices.byteLength,0),0);
  const variants=[...cache.values()].filter(g=>g.isBufferGeometry),variantBytes=variants.reduce((n,g)=>n+bytes(g),0);
  return {geometries:meshes.length,buffers:meshes.reduce((n,m)=>n+Object.keys(m.geometry.attributes).length+1,0),variantGeometries:variants.length,textures:own.target?1:0,renderTargets:own.target?1:0,canvases:0,warmRegistrations:warm.length,gpuBytes:gpuGeometry+own.targetBytes,cpuBytes:gpuGeometry+rangeBytes+variantBytes,variantBytes,bakePeakBytes:own.bakePeakBytes};
 }
 function validate(){
  if(options.castShadow===true&&(!Number.isSafeInteger(options.shadowPasses)||options.shadowPasses<0))throw Error('Parked shadows require an explicit shadowPasses count');
  if(byId.size!==plan.bikes.length||rowById.size!==plan.bikeRows.length)throw Error('Duplicate parked IDs');
  const seen=new Set(),used=new Map(),nearUsed=new Map();
  for(const row of rowById.values()){
   if(!row.members.length||row.count!==0)throw Error('Parked row metadata must be nonempty and zero-cost');
   for(const id of row.members){const b=byId.get(id);if(!b||b.rowId!==row.id||seen.has(id))throw Error('Orphan/duplicate parked row member '+id);seen.add(id);}
  }
  for(const b of byId.values()){
   if(!seen.has(b.id)||b.count!==1||b.item!==undefined||!ADAPTERS[b.type])throw Error('Invalid parked member '+b.id);
   if(!b.pose||!['x','y','z','yaw'].every(k=>Number.isFinite(b.pose[k]))||!['pitch','roll'].every(k=>b.pose[k]===undefined||Number.isFinite(b.pose[k]))||!Array.isArray(b.scale)||b.scale.length!==3||!b.scale.every(x=>Number.isFinite(x)&&x>0))throw Error('Nonfinite parked transform '+b.id);
   used.set(b.cell,(used.get(b.cell)||0)+1);if(near.has(b.id))nearUsed.set(b.cell,(nearUsed.get(b.cell)||0)+1);
  }
  for(const n of used.values())if(n>STREET_RULES.caps.instances[profile].bikes_mid)throw Error('Parked cell mid cap exceeded');
  for(const n of nearUsed.values())if(n>STREET_RULES.caps.instances[profile].bikes_near)throw Error('Parked cell near cap exceeded');
 }
 function schedule(){
  const token=++epoch;
  promise=Promise.resolve().then(()=>{
   if(disposed||token!==epoch)return;
   cleanup();validate();if(!Number.isFinite(maxBytes)||maxBytes<=0)throw Error('Invalid parked buffer bound');
   if(!byId.size){initialized=true;return;}
   const cards=policy.cards?bakeCards(plan,renderer,base,cache,measurements,own):[];
   if(cards.length)own.material=cardMaterial(base,own.target.texture);
   const cells=new Map();
   const part=(cell,lod,p)=>{if(!cells.has(cell))cells.set(cell,[[],[]]);cells.get(cell)[lod].push(p);};
   const firstNear=new Set();
   for(const b of byId.values())for(const lod of [0,1]){
    // Near topology is streamed from actual visible members. Only one real
    // placeholder per cell is retained until a camera is supplied.
    if(lod===0&&(!near.has(b.id)||policy.near===0||firstNear.has(b.cell)))continue;
    if(lod===0)firstNear.add(b.cell);
    const g=realized(b,lod,cache,measurements);own.temporary.add(g);
    part(b.cell,lod,{id:b.id,kind:'bike',g,activeTriangles:activeTris(g)});
   }
   for(const card of cards)part(card.cell,1,{...card,activeTriangles:2});
   for(const [cell,parts] of cells)for(const lod of [0,1])if(parts[lod].length){
    const batch=mergedBatch(parts[lod],lod===0?base:own.material??base,cell,lod,options.castShadow===true&&lod===0);
    for(const p of parts[lod])own.temporary.delete(p.g);
    batch.dynamicNear=lod===0;batch.signature='';batch.placeholderId=parts[lod][0].id;
    batches.push(batch);meshes.push(batch.mesh);
   }
   const resident=resources();if(resident.gpuBytes>maxBytes||resident.cpuBytes>maxBytes)throw Error('Parked owned buffer budget exceeded: '+JSON.stringify(resident));
   const materials=new Map();for(const b of batches)if(!materials.has(b.mesh.material))materials.set(b.mesh.material,b.mesh);
   let i=0;for(const [material,object] of materials)warm.push(registerWarm({id:id+'.'+token+'.'+i++,material,object,profiles:[profile]}));
   if(options.castShadow===true&&batches.some(b=>b.mesh.castShadow))warm.push(registerWarm({id:id+'.'+token+'.depth',material:base.userData.depth,object:batches.find(b=>b.mesh.castShadow).mesh,profiles:[profile]}));
   if(disposed||token!==epoch){cleanup();return;}initialized=true;if(lastCamera)update(lastCamera,lastView);
  }).catch(error=>{if(token===epoch){cleanup();unlisten();}throw error;});
  // Context events may fire without a waiter; keep the rejected ready observable.
  promise.catch(()=>{});return promise;
 }
 function update(camera,view={}){
  try{return updateFrame(camera,view);}catch(error){
   // A failed update cannot retain over-budget or partly switched LOD meshes.
   cleanup();unlisten();throw error;
  }
 }
 function updateFrame(camera,view={}){
  lastCamera=camera;lastView=view;if(disposed||lost||!initialized)return;
  const p=camera.position??camera;if(!Number.isFinite(p.x)||!Number.isFinite(p.z))throw Error('Invalid parked camera');
  const distance=new Map([...byId].map(([id,b])=>[id,Math.hypot(b.pose.x-p.x,b.pose.z-p.z)])),farRows=new Set();
  if(policy.cards)for(const row of rowById.values())if(row.members.every(id=>distance.get(id)>policy.far&&distance.get(id)<=policy.cull))farRows.add(row.id);
  const lods=new Map();for(const [id,b] of byId){const d=distance.get(id);if(d>policy.cull)continue;lods.set(id,farRows.has(b.rowId)?2:policy.near>0&&near.has(id)&&d<=policy.near?0:1);}
  const visible={near:[],mid:[],far:[]},cells=new Map();let calls=0,submitted=0,active=0,shadow=0,shadowActive=0,shadowCalls=0;
  for(const batch of batches){
   if(batch.dynamicNear){
    const members=[...byId.values()].filter(b=>b.cell===batch.cell&&lods.get(b.id)===0),signature=members.map(b=>b.id).join('|');
    if(signature!==batch.signature){
     const parts=[];
     try{
      for(const b of members.length?members:[byId.get(batch.placeholderId)]){const g=realized(b,0,cache,measurements);parts.push({id:b.id,kind:'bike',g,activeTriangles:activeTris(g)});}
      const next=mergedBatch(parts,base,batch.cell,0,batch.mesh.castShadow);
      batch.mesh.geometry.dispose();batch.mesh.geometry=next.mesh.geometry;batch.mesh.userData.parkedRanges=next.mesh.userData.parkedRanges;batch.ranges=next.ranges;batch.capacity=next.capacity;
     }catch(error){for(const p of parts)p.g.dispose();throw error;}
    }
    batch.signature=signature;
   }
   const selected=[];
   for(const range of batch.ranges){
    if(range.kind==='card'){
     if(!farRows.has(range.id))continue;selected.push(range);visible.far.push(...range.members);
     const sign=(p.x-range.origin[0])*range.normal[0]+(p.z-range.origin[1])*range.normal[1];
     const uv=sign>=0?range.front:range.back,attribute=batch.mesh.geometry.attributes.aParkedUV;
     for(let j=0;j<4;j++)attribute.setXY(range.vertexOffset+j,uv[j*2],uv[j*2+1]);attribute.needsUpdate=true;
    }else if(lods.get(range.id)===batch.lod){selected.push(range);visible[batch.lod===0?'near':'mid'].push(range.id);}
   }
   const triangles=setRanges(batch,selected),activeTriangles=selected.reduce((n,r)=>n+r.activeTriangles,0);
   if(!cells.has(batch.cell))cells.set(batch.cell,{cell:batch.cell,calls:0,submittedTriangles:0,activeTriangles:0});
   const c=cells.get(batch.cell);if(triangles){calls++;c.calls++;}submitted+=triangles;active+=activeTriangles;c.submittedTriangles+=triangles;c.activeTriangles+=activeTriangles;
   if(batch.mesh.castShadow){shadow+=triangles*options.shadowPasses;shadowActive+=activeTriangles*options.shadowPasses;if(triangles)shadowCalls+=options.shadowPasses;}
  }
  for(const a of Object.values(visible))a.sort();
  const admission=budget(profile,calls,submitted,shadow,view.budgetUsage??options.budgetUsage,shadowCalls),memory=resources();
  admission.memoryOk=memory.gpuBytes<=maxBytes&&memory.cpuBytes<=maxBytes;admission.maxBufferBytes=maxBytes;admission.ok&&=admission.memoryOk;
  if(!admission.memoryOk)throw Error('Parked owned buffer budget exceeded during LOD update: '+JSON.stringify(memory));
  last={profile,calls,shadowCalls,callsTotal:calls+shadowCalls,activeTriangles:active,triangles:active,submittedTriangles:submitted,shadowTriangles:shadowActive,shadowSubmittedTriangles:shadow,visible,cells:[...cells.values()].sort((a,b)=>a.cell.localeCompare(b.cell)),budget:admission};
 }
 function frameStats(){
  const empty={profile,calls:0,shadowCalls:0,callsTotal:0,activeTriangles:0,triangles:0,submittedTriangles:0,shadowTriangles:0,shadowSubmittedTriangles:0,visible:{near:[],mid:[],far:[]},cells:[],budget:budget(profile,0,0,0,options.budgetUsage)};
  return JSON.parse(JSON.stringify({...(!disposed&&!lost&&last?last:empty),resources:resources(),adapters:ADAPTERS,geometry:measurements,lod:policy,plannedMembers:byId.size,plannedRows:rowById.size,missingSourceVariants:MISSING_SOURCE_VARIANTS}));
 }
 function contextLost(event){event.preventDefault?.();if(disposed)return;lost=true;epoch++;cleanup();}
 function contextRestored(){if(disposed)return;lost=false;schedule();}
 function unlisten(){renderer?.domElement?.removeEventListener('webglcontextlost',contextLost);renderer?.domElement?.removeEventListener('webglcontextrestored',contextRestored);}
 function dispose(){if(disposed)return;disposed=true;epoch++;cleanup();unlisten();lastCamera=null;}
 renderer?.domElement?.addEventListener('webglcontextlost',contextLost);
 renderer?.domElement?.addEventListener('webglcontextrestored',contextRestored);
 schedule();
 return {meshes,get ready(){return promise;},update,frameStats,dispose};
}
