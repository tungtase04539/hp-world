// Inactive visual adapter: one compact kit batch and one card batch per visible cell.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Kit, CH, OPT, optWord, BIKE_PAINT, box, seg, ell, motorbikeGeometry, motorbikeFarGeometry, kitMaterial} from '../../models_kit.js';
import {bikeGeometry} from '../../vehicles.js';
import {STREET_KIT, STREET_RULES} from './street_data.js';
import {BUDGET, SHARES} from '../budget.js';
import {SESSION_LIMITS} from './cull.js';
import {registerWarm} from '../warmup.js';

const RULE=STREET_KIT.bike_row,PROFILES=['T3','T2','T2M','T1','T0'];
const compare=(a,b)=>a<b?-1:a>b?1:0;
const triangles=g=>(g.index?.count??g.attributes.position.count)/3;
const bytes=g=>Object.values(g.attributes).reduce((s,a)=>s+a.array.byteLength,0)+(g.index?.array.byteLength??0);
const paint=new THREE.Color();
let serial=0;

// These caps derive from the dispatch budget, including its provisional street share.
export const PARKED_LIMITS=Object.freeze(Object.fromEntries(PROFILES.map(profile=>{
 const B=BUDGET[profile],first=SESSION_LIMITS[profile];
 const callsStreetTotal=Math.floor((B.callsMain??B.callsTotal)*STREET_RULES.caps.draw_calls_street_share[profile]);
 const trianglesStreetTotal=SHARES[profile]?B.trisTotal*SHARES[profile].trisTotal.street:null;
 return [profile,Object.freeze({calls:callsStreetTotal-first.calls,callsStreetTotal,
  triangles:trianglesStreetTotal===null?null:trianglesStreetTotal-first.triangles,trianglesStreetTotal,
  fullPipelineTriangles:B.trisTotal,textureBytes:B.gfx2TexMiB*1024*1024})];
})));

function mergeOwned(parts){const g=mergeGeometries(parts,false);for(const p of parts)p.dispose();if(!g)throw Error('Incompatible parked geometry');return g;}
function addPedals(K){
 K.add(seg([-.14,.3,0],[.14,.3,0],.025,.025,5),{c:0xa8adad,m:1});
 for(const s of [-1,1]){K.add(seg([s*.12,.3,0],[s*.12,.3+s*.13,0],.015,.015,4),{c:0xa8adad,m:1});K.add(box(.12,.03,.08,s*.16,.3+s*.13,0),{c:0x202022});}
}
function wheels(K,near,bicycle){
 for(const z of [-.58,.58]){
  const r=bicycle?.32:.29,g=new THREE.TorusGeometry(r,bicycle?.028:.065,near?6:3,near?16:7);
  g.rotateY(Math.PI/2).translate(0,r+.025,z);K.add(g,{c:0x202022,r:.9});
  K.add(seg([-.07,r+.025,z],[.07,r+.025,z],.06,.06,near?8:5),{c:0xa8adad,r:.35,m:1});
  if(bicycle)for(let i=0;i<3;i++){
   const a=i*Math.PI/3;K.add(seg([0,r+.025+Math.sin(a)*r,z+Math.cos(a)*r],[0,r+.025-Math.sin(a)*r,z-Math.cos(a)*r],.007,.007,3),{c:0xa8adad});
  }
 }
}
function localCycle(type,near){
 const K=new Kit(),bicycle=type!=='manual_sport',metal={c:0xa8adad,r:.35,m:1},tint={ch:CH.PAINT,r:.4};
 wheels(K,near,bicycle);
 const bb=[0,.31,0],seat=[0,.78,-.23],head=[0,.88,.39],rear=[0,.345,-.58],front=[0,.345,.58];
 for(const [a,b] of [[bb,seat],[seat,head],[head,bb],[seat,rear],[bb,rear]])K.add(seg(a,b,.025,.025,near?6:4),tint);
 K.add(seg(head,front,.022,.022,near?6:4),metal);
 K.add(seg(head,[0,1.03,.36],.022,.022,5),metal);
 K.add(seg([-.27,1.03,.36],[.27,1.03,.36],.02,.02,5),metal);
 K.add(box(bicycle?.18:.28,.08,bicycle?.27:.6,0,.86,bicycle?-.23:-.35),{c:0x30343a});
 if(type==='manual_sport'){
  // Raised fuel tank, exposed engine, exhaust and split forks: no scooter apron.
  K.add(ell([0,.76,.08],.2,.17,.28,near?8:5,near?5:3),tint);
  K.add(box(.24,.25,.29,0,.43,.03),{c:0x5c6166,r:.65});
  for(const y of [.36,.43,.5])K.add(box(.28,.025,.3,0,y,.03),metal);
  K.add(seg([-.16,.31,.04],[-.19,.35,-.69],.035,.05,near?6:4),metal);
  K.add(seg([.1,.36,.58],[.1,.85,.4],.022,.022,5),metal);
  K.add(box(.21,.13,.08,0,.92,.47),{c:0xd8d6ce,ch:CH.HEAD,r:.3});
 }else{
  addPedals(K);
  if(type==='ebike'){
   // A pedal frame with a battery and rear hub motor, visibly distinct from a scooter.
   K.add(box(.15,.34,.19,0,.53,-.07,0,-.12),tint);
   K.add(seg([-.09,.345,-.58],[.09,.345,-.58],.13,.13,near?10:6),{c:0x5c6166,r:.5});
   K.add(box(.27,.035,.4,0,.73,-.61),metal);
  }
 }
 if(type!=='bicycle')K.add(ell([.23,.94,.38],.11,.11,.13,6,3),{ch:CH.HELM,gate:OPT.MIRRORHELM+1,r:.4});
 const g=K.build();g.userData.adapterPath='local-'+type+(near?'-near':'-far');return g;
}
function bicycleKit(){
 const source=bikeGeometry(),g=source.clone(),K=new Kit();
 if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
 const n=g.attributes.position.count,a=new Float32Array(n*4),col=g.attributes.color,frame=new THREE.Color(0x2f6f9f);
 for(let i=0;i<n;i++){
  const isFrame=Math.abs(col.getX(i)-frame.r)<1e-5&&Math.abs(col.getY(i)-frame.g)<1e-5;
  a[i*4]=isFrame?CH.PAINT:CH.FIX;a[i*4+3]=.65;if(isFrame)col.setXYZ(i,1,1,1);
 }
 g.setAttribute('aKit',new THREE.BufferAttribute(a,4));addPedals(K);
 const out=mergeOwned([g,K.build()]);out.userData.adapterPath='vehicles.bikeGeometry+pedals';return out;
}
function baseGeometry(type,lod){
 if(type==='bicycle')return lod===0?bicycleKit():localCycle(type,false);
 if(type==='manual_sport'||type==='ebike')return localCycle(type,lod===0);
 if(lod===0){const g=motorbikeGeometry(type,{rider:'none'});g.userData.adapterPath='motorbikeGeometry:'+type+':none';return g;}
 const g=motorbikeFarGeometry({rider:false});g.userData.adapterPath='motorbikeFarGeometry:false';
 if(type==='underbone'){
  // Retain the actual riderless far wheels/seat/lights; replace its scooter shell.
  const kit=g.attributes.aKit,ix=g.index.array,kept=[];
  for(let i=0;i<ix.length;i+=3)if(kit.getX(ix[i])!==CH.PAINT)kept.push(ix[i],ix[i+1],ix[i+2]);g.setIndex(kept);
  const K=new Kit();K.add(seg([0,.4,-.1],[0,.82,.42],.055,.045,5),{ch:CH.PAINT});
  K.add(box(.25,.35,.06,0,.7,.42,.18),{ch:CH.PAINT});K.add(box(.22,.22,.3,0,.35,.02),{c:0x5c6166});
  const out=mergeOwned([g,K.build()]);out.userData.adapterPath='motorbikeFarGeometry:false+underbone-spine';return out;
 }
 return g;
}
function template(type,lod,appearance){
 const g=baseGeometry(type,lod),path=g.userData.adapterPath,parts=[g],K=new Kit();
 if(appearance.helmetOnSeat)K.add(ell([0,.99,-.4],.13,.12,.15,6,3),{ch:CH.HELM,r:.4});
 if(appearance.raincoat)K.add(ell([0,.9,-.37],.19,.035,.28,6,3),{c:0x2c6fb8,r:.8});
 if(appearance.cover)K.add(ell([0,.59,-.04],.27,.62,.86,8,4),{c:0x7fa58e,r:.9});
 if(K.parts.length)parts.push(K.build());
 const result=parts.length>1?mergeOwned(parts):g;
 result.rotateZ(RULE.extras.kickstand_side_lean_deg*Math.PI/180);result.computeBoundingBox();
 let b=result.boundingBox,size=b.getSize(new THREE.Vector3());
 // The complete silhouette (mirrors, lean and all extras) fits the planning envelope.
 const sy=Math.min(1,1.49/size.y);result.scale(Math.min(1,.598/size.x),sy,Math.min(1,1.898/size.z));result.computeBoundingBox();b=result.boundingBox;
 result.translate(-(b.min.x+b.max.x)/2,-b.min.y,-(b.min.z+b.max.z)/2);result.computeBoundingBox();result.computeBoundingSphere();
 result.userData={adapterPath:path,riderless:true,type,lod};return result;
}

function poseMatrix(b){
 const p=b.pose,s=b.scale??[1,1,1];
 return new THREE.Matrix4().makeTranslation(p.x,p.y,p.z)
  .multiply(new THREE.Matrix4().makeRotationY(p.yaw??0))
  .multiply(new THREE.Matrix4().makeRotationZ(p.roll??0))
  .multiply(new THREE.Matrix4().makeRotationX(p.pitch??0))
  .scale(new THREE.Vector3(...s));
}
function option(b){return optWord([OPT.PARKED,...(b.appearance.helmetOnMirror?[OPT.MIRRORHELM]:[])],b.appearance.optionSeed);}
function activeCount(g,opt){
 const kit=g.attributes.aKit,ix=g.index.array;let n=0;
 const enabled=i=>{const gate=kit.getY(i);return !gate||((opt&(1<<(Math.abs(gate)-1)))!==0)===(gate>0);};
 for(let i=0;i<ix.length;i+=3)if(enabled(ix[i])&&enabled(ix[i+1])&&enabled(ix[i+2]))n++;
 return n;
}
function batchGeometry(entries,getTemplate){
 const parts=[],members=[];let start=0;
 for(const {bike:b,lod} of entries){
  const base=getTemplate(b,lod),g=base.clone(),opt=option(b),hex=BIKE_PAINT[b.appearance.paintSeed%BIKE_PAINT.length];
  const color=g.attributes.color,kit=g.attributes.aKit;paint.setHex(hex);
  for(let i=0;i<color.count;i++)if(kit.getX(i)===CH.PAINT){color.setXYZ(i,color.getX(i)*paint.r,color.getY(i)*paint.g,color.getZ(i)*paint.b);kit.setX(i,CH.FIX);}
  g.setAttribute('aOpt',new THREE.Float32BufferAttribute(new Float32Array(color.count).fill(opt),1));
  g.applyMatrix4(poseMatrix(b));g.computeBoundingBox();
  const count=g.index.count;
  members.push({id:b.id,lod,paint:hex,opt,adapterPath:base.userData.adapterPath,riderless:true,start,count,
   triangles:count/3,activeTriangles:activeCount(g,opt),bounds:[...g.boundingBox.min.toArray(),...g.boundingBox.max.toArray()]});
  start+=count;parts.push(g);
 }
 const g=parts.length?mergeOwned(parts):new THREE.BufferGeometry();
 if(parts.length){g.computeBoundingSphere();g.computeBoundingBox();}
 g.userData.members=members;return g;
}
function tagged(mesh,name){mesh.name=name;mesh.frustumCulled=false;Object.assign(mesh.userData,{gfxSys:'street',gfx2:true,dyn:true,noCull:true,streetCast:false});return mesh;}
function radii(profile){
 const r=STREET_RULES.caps.lod_radius_m[profile];
 return {near:profile==='T0'?0:Math.min(profile==='T2M'?25:40,r[0]),far:120,cull:profile==='T0'?r[1]:profile==='T1'?Math.min(80,r[2]):r[2],cards:!['T0','T1'].includes(profile)};
}
function checkCosts(value,name){
 if(value===undefined||value===null)return;
 for(const key of ['calls','submittedTriangles','shadowTriangles']){
  if(key==='calls'&&name==='otherWorld'||key==='shadowTriangles'&&value[key]===undefined)continue;
  if(!Number.isSafeInteger(value[key])||value[key]<0)throw Error('Invalid parked '+name+'.'+key);
 }
}
function validate(plan){
 if(!PROFILES.includes(plan.profile))throw Error('Unknown parked profile');
 const bikes=new Map(),rows=new Map(),assigned=new Set(),caps=STREET_RULES.caps.instances[plan.profile],counts=new Map();
 for(const b of plan.bikes??[]){
  if(bikes.has(b.id)||!Object.hasOwn(RULE.type_mix,b.type)||!b.appearance||!['x','y','z','yaw'].every(k=>Number.isFinite(b.pose?.[k]))||!Number.isInteger(b.appearance.paintSeed)||b.appearance.paintSeed<0||!Number.isInteger(b.appearance.optionSeed)||b.appearance.optionSeed<0||b.appearance.optionSeed>255||!['pitch','roll'].every(k=>b.pose[k]===undefined||Number.isFinite(b.pose[k]))||(b.scale!==undefined&&(!Array.isArray(b.scale)||b.scale.length!==3||b.scale.some(x=>!Number.isFinite(x)||x<=0))))throw Error('Invalid parked member '+b.id);
  bikes.set(b.id,b);counts.set(b.cell,(counts.get(b.cell)??0)+1);if(counts.get(b.cell)>caps.bikes_mid)throw Error('Parked mid cell cap '+b.cell);
 }
 for(const row of plan.bikeRows??[]){
  if(rows.has(row.id)||!row.memberIds?.length||row.memberCount!==row.memberIds.length)throw Error('Empty/invalid parked row '+row.id);
  for(const id of row.memberIds){const b=bikes.get(id);if(!b||assigned.has(id)||b.rowId!==row.id||b.cell!==row.cell)throw Error('Parked row membership '+id);assigned.add(id);}
  rows.set(row.id,row);
 }
 if(assigned.size!==bikes.size)throw Error('Unrepresented parked members');
 const near=new Set((plan.bikeLods?.near??[]).filter(id=>bikes.has(id))),nearCounts=new Map();
 for(const id of near){const b=bikes.get(id),n=(nearCounts.get(b.cell)??0)+1;nearCounts.set(b.cell,n);if(n>caps.bikes_near)throw Error('Parked near cell cap '+b.cell);}
 return {bikes,rows,near};
}

/** COMMON visual ABI. A renderer can arrive in options.rendererReady or update's view.
 * ready stays pending until the injected renderer has baked the requested far rows.
 * setVisible and the explicit diagnostics are additive to the common factory ABI.
 */
export function buildParkedRows(plan,options={}){
 const {bikes,rows,near}=validate(plan),profile=plan.profile,R=radii(profile),limits=PARKED_LIMITS[profile];
 const id=++serial,meshes=[],cells=new Map(),cache=new Map(),owned=new Set(),unwarm=[];
 const material=kitMaterial({name:'parked',std:['T3','T2','T2M'].includes(profile)});
 const totals={geometriesCreated:0,geometriesDisposed:0,targetsCreated:0,targetsDisposed:0,materialsCreated:0,materialsDisposed:0,bakes:0,restores:0};
 const own=g=>{owned.add(g);totals.geometriesCreated++;return g;};
 const release=g=>{if(owned.delete(g)){
  g.dispose();for(const key of Object.keys(g.attributes))g.deleteAttribute(key);g.setIndex(null);g.userData={};g.boundingBox=null;g.boundingSphere=null;totals.geometriesDisposed++;
 }};
 const getTemplate=(b,lod)=>{
  const a=b.appearance,key=[b.type,lod,+a.helmetOnSeat,+a.raincoat,+a.cover].join('/');
  if(!cache.has(key))cache.set(key,own(template(b.type,lod,a)));return cache.get(key);
 };
 let renderer=null,target=null,cardMaterial=null,disposed=false,lost=false,shown=true,readyDone=false,failure=null;
 let camera=options.camera??{position:{x:0,y:2,z:0}},lastView={},snapshot=null;
 let resolveReady,rejectReady;const ready=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});
 // Consumers may attach their rejection handler after the next readiness/update tick.
 ready.catch(()=>{});
 const atlasSize=options.atlasSize??(['T3','T2'].includes(profile)?2048:1024),tileW=128,tileH=32,views=4;
 if(!Number.isInteger(atlasSize)||atlasSize<256||atlasSize>2048||atlasSize%tileW||atlasSize*atlasSize*8>limits.textureBytes)throw Error('Invalid parked atlas size');
 const capacity=Math.floor(atlasSize/tileW)*Math.floor(atlasSize/tileH)/views;
 const slots=new Map(),tileInfo=new Map();
 const resourceStats=()=>({geometries:owned.size,buffers:[...owned].reduce((s,g)=>s+Object.keys(g.attributes).length+(g.index?1:0),0),geometryBytes:[...owned].reduce((s,g)=>s+bytes(g),0),
  renderTargets:target?1:0,textures:target?1:0,textureBytes:target?atlasSize*atlasSize*4:0,renderTargetBytes:target?atlasSize*atlasSize*8:0,cpuBackingBytes:[...owned].reduce((s,g)=>s+bytes(g),0),canvases:0,
  ownedMaterials:cardMaterial?1:0,sharedMaterials:disposed?0:1,warmRegistrations:unwarm.length,contextListeners:renderer?.domElement&&!disposed?2:0,...totals});
 const makeCell=cell=>{
  const kit=tagged(new THREE.Mesh(own(new THREE.BufferGeometry()),material),'street.parked.kit.'+cell);
  kit.receiveShadow=true;kit.castShadow=options.castShadow===true;kit.userData.streetCast=kit.castShadow;kit.customDepthMaterial=material.userData.depth;kit.visible=false;
  const entry={cell,kit,card:null,key:'',cardKey:''};cells.set(cell,entry);meshes.push(kit);return entry;
 };
 for(const cell of [...new Set([...bikes.values()].map(b=>b.cell))].sort(compare))makeCell(cell);
 const first=bikes.values().next().value;
 let warmKit=null,warmCard=null;
 if(first){warmKit=tagged(new THREE.Mesh(own(batchGeometry([{bike:first,lod:1}],getTemplate)),material),'street.parked.warm');unwarm.push(registerWarm({id:`street.parked.${id}.kit`,object:warmKit,profiles:[profile]}));}
 if(first&&options.castShadow){const shadowWarm=new THREE.Mesh(warmKit.geometry,material.userData.depth);unwarm.push(registerWarm({id:`street.parked.${id}.depth`,object:shadowWarm,profiles:[profile]}));}
 function allocateAtlas(){
  if(target||!R.cards||!rows.size)return;
  target=new THREE.WebGLRenderTarget(atlasSize,atlasSize,{depthBuffer:true,stencilBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});totals.targetsCreated++;
  cardMaterial=new THREE.MeshLambertMaterial({map:target.texture,alphaTest:.08,side:THREE.DoubleSide,depthWrite:true});totals.materialsCreated++;
  for(const entry of cells.values()){
   entry.card=tagged(new THREE.Mesh(own(new THREE.BufferGeometry()),cardMaterial),'street.parked.card.'+entry.cell);entry.card.visible=false;meshes.push(entry.card);
  }
  warmCard=new THREE.Mesh(own(new THREE.PlaneGeometry(1,1)),cardMaterial);
  unwarm.push(registerWarm({id:`street.parked.${id}.card`,object:warmCard,profiles:[profile]}));
 }
 function bake(row,slot){
  const g=own(batchGeometry(row.memberIds.map(id=>({bike:bikes.get(id),lod:1})),getTemplate));
  const scene=new THREE.Scene(),mesh=new THREE.Mesh(g,material);scene.add(mesh,new THREE.AmbientLight(0xffffff,1.6));
  const sun=new THREE.DirectionalLight(0xffffff,1.4);sun.position.set(2,4,3);scene.add(sun);
  const old={target:renderer.getRenderTarget(),viewport:renderer.getViewport(new THREE.Vector4()).clone(),scissor:renderer.getScissor(new THREE.Vector4()).clone(),scissorTest:renderer.getScissorTest(),
   color:renderer.getClearColor(new THREE.Color()).clone(),alpha:renderer.getClearAlpha(),autoClear:renderer.autoClear,xr:renderer.xr?.enabled};
  const info=[];
  try{
   renderer.autoClear=false;if(renderer.xr)renderer.xr.enabled=false;renderer.setRenderTarget(target);renderer.setScissorTest(true);renderer.setClearColor(0x000000,0);
   const p=g.attributes.position,box=g.boundingBox,cy=(box.min.y+box.max.y)/2;
   for(let view=0;view<views;view++){
    const yaw=row.pose.yaw+view*Math.PI/2,c=Math.cos(yaw),s=Math.sin(yaw),projections=[];
    for(let i=0;i<p.count;i++)projections.push(p.getX(i)*c-p.getZ(i)*s);
    const lo=Math.min(...projections),hi=Math.max(...projections),w=(hi-lo)*1.04+.02,h=(box.max.y-box.min.y)*1.08+.02;
    const center=box.getCenter(new THREE.Vector3()),across=center.x*c-center.z*s;
    center.x+=((lo+hi)/2-across)*c;center.z-=((lo+hi)/2-across)*s;center.y=cy;
    const cam=new THREE.OrthographicCamera(-w/2,w/2,h/2,-h/2,.01,100);
    cam.position.copy(center).add(new THREE.Vector3(s*30,0,c*30));cam.lookAt(center);cam.updateMatrixWorld();
    const tile=slot*views+view,x=(tile%(atlasSize/tileW))*tileW,y=Math.floor(tile/(atlasSize/tileW))*tileH;
    renderer.setViewport(x,y,tileW,tileH);renderer.setScissor(x,y,tileW,tileH);renderer.clear(true,true,false);renderer.render(scene,cam);
    info.push({yaw,width:w,height:h,center:center.toArray(),uv:[(x+.5)/atlasSize,(y+.5)/atlasSize,(x+tileW-.5)/atlasSize,(y+tileH-.5)/atlasSize]});
    totals.bakes++;totals.bakeSubmittedTriangles=(totals.bakeSubmittedTriangles??0)+triangles(g);
   }
   tileInfo.set(row.id,info);
  }finally{
   renderer.setRenderTarget(old.target);renderer.setViewport(old.viewport);renderer.setScissor(old.scissor);renderer.setScissorTest(old.scissorTest);renderer.setClearColor(old.color,old.alpha);renderer.autoClear=old.autoClear;if(renderer.xr)renderer.xr.enabled=old.xr;
   release(g);scene.clear();
  }
 }
 function cardsFor(far){
  if(far.length>capacity)throw Error('Parked row atlas capacity exceeded: '+far.length+'/'+capacity);
  const keep=new Set(far.map(r=>r.id));
  for(const id of slots.keys())if(!keep.has(id)){slots.delete(id);tileInfo.delete(id);}
  const used=new Set(slots.values());
  for(const row of far)if(!slots.has(row.id)){
   let slot=0;while(used.has(slot))slot++;used.add(slot);slots.set(row.id,slot);bake(row,slot);
  }
 }
 function cardGeometry(far,position){
  const pos=[],uv=[],ix=[],members=[],P=new THREE.Vector3();
  for(const row of far){
   const angle=Math.atan2(position.x-row.pose.x,position.z-row.pose.z),choices=tileInfo.get(row.id);
   let choice=choices[0],best=-Infinity;
   for(const c of choices){const dot=Math.cos(c.yaw-angle);if(dot>best){best=dot;choice=c;}}
   const {yaw,width:w,height:h,center:C,uv:U}=choice,c=Math.cos(yaw),s=Math.sin(yaw),start=pos.length/3;
   for(const [x,y] of [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]){P.set(C[0]+x*c,C[1]+y,C[2]-x*s);pos.push(...P.toArray());}
   uv.push(U[0],U[1],U[2],U[1],U[2],U[3],U[0],U[3]);ix.push(start,start+1,start+2,start,start+2,start+3);
   members.push({rowId:row.id,memberIds:[...row.memberIds],viewYaw:yaw,triangles:2});
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);
  if(pos.length){g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();}g.userData.rows=members;return g;
 }
 function onLost(){lost=true;for(const mesh of meshes)mesh.visible=false;}
 function onRestored(){
  if(disposed)return;lost=false;slots.clear();tileInfo.clear();for(const cell of cells.values()){cell.key='';cell.cardKey='';}totals.restores++;
  try{update(camera,lastView);}catch(error){fail(error);}
 }
 function attach(r){
  if(disposed)return;if(renderer&&renderer!==r)throw Error('Parked renderer cannot change');
  for(const method of ['getRenderTarget','setRenderTarget','getViewport','setViewport','getScissor','setScissor','getScissorTest','setScissorTest','getClearColor','getClearAlpha','setClearColor','clear','render'])if(typeof r?.[method]!=='function')throw Error('Missing parked renderer method '+method);
  if(renderer)return;renderer=r;renderer.domElement?.addEventListener('webglcontextlost',onLost);renderer.domElement?.addEventListener('webglcontextrestored',onRestored);allocateAtlas();
  // Exercise the bake shader before ready, even when the initial camera is near.
  if(target){const row=rows.values().next().value;slots.set(row.id,0);bake(row,0);}
 }
 function update(nextCamera=camera,view={}){
  if(disposed)return;if(lost)return;
  try{
   camera=nextCamera;lastView=view;const p=camera.position??camera;
   if(!['x','z'].every(k=>Number.isFinite(p[k])))throw Error('Invalid parked camera');
   if(view.renderer)attach(view.renderer);
   if(R.cards&&rows.size&&!renderer){
    for(const mesh of meshes)mesh.visible=false;
    snapshot={profile,calls:0,activeTriangles:0,submittedTriangles:0,shadowTriangles:0,fullPipelineTriangles:0,visibleIds:[],counts:{near:0,mid:0,far:0},perCell:[],perPass:{},
     planned:bikes.size,cardRows:0,pendingCards:rows.size,ready:false,lost:false,budget:{pendingRenderer:true,totalStreetVerified:false,wholeWorldVerified:false}};
    return snapshot;
   }
   const far=[],farMembers=new Set(),entries=new Map([...cells.keys()].map(k=>[k,[]]));
   const distance=b=>Math.hypot(b.pose.x-p.x,b.pose.z-p.z);
   for(const row of rows.values())if(R.cards&&row.memberIds.every(id=>distance(bikes.get(id))>R.far&&distance(bikes.get(id))<=R.cull)){
    far.push(row);for(const id of row.memberIds)farMembers.add(id);
   }
   far.sort((a,b)=>compare(a.id,b.id));
   // Card and kit membership are mutually exclusive, including boundary rows.
   const canBake=!!renderer;
   if(canBake&&far.length)cardsFor(far);
   for(const b of bikes.values()){
    const d=distance(b);if(d>R.cull||canBake&&farMembers.has(b.id))continue;
    entries.get(b.cell).push({bike:b,lod:d<=R.near&&near.has(b.id)?0:1});
   }
   const perCell=[],visibleIds=[],counts={near:0,mid:0,far:0},perPass={kit:{calls:0,activeTriangles:0,submittedTriangles:0},cards:{calls:0,activeTriangles:0,submittedTriangles:0}};
   for(const entry of cells.values()){
    const list=entries.get(entry.cell).sort((a,b)=>compare(a.bike.id,b.bike.id)),key=list.map(e=>e.bike.id+':'+e.lod).join('|');
    if(entry.key!==key||entry.kit.geometry.userData.members===undefined){
     release(entry.kit.geometry);entry.kit.geometry=own(batchGeometry(list,getTemplate));entry.key=key;
    }
    entry.kit.visible=shown&&list.length>0;
    const cellFar=canBake?far.filter(r=>r.cell===entry.cell):[],cardKey=cellFar.map(r=>r.id+':'+slots.get(r.id)+':'+Math.round((Math.atan2(p.x-r.pose.x,p.z-r.pose.z)-r.pose.yaw)/(Math.PI/2))).join('|');
    if(entry.card){
     if(entry.cardKey!==cardKey||entry.card.geometry.userData.rows===undefined){release(entry.card.geometry);entry.card.geometry=own(cardGeometry(cellFar,p));entry.cardKey=cardKey;}
     entry.card.visible=shown&&cellFar.length>0;
    }
    const members=entry.kit.geometry.userData.members??[],cellStats={cell:entry.cell,calls:0,near:0,mid:0,far:0,activeTriangles:0,submittedTriangles:0,shadowTriangles:0,members:[],rows:[]};
    if(entry.kit.visible){
     cellStats.calls++;perPass.kit.calls++;
     for(const m of members){cellStats[m.lod===0?'near':'mid']++;counts[m.lod===0?'near':'mid']++;visibleIds.push(m.id);cellStats.members.push({...m});cellStats.activeTriangles+=m.activeTriangles;cellStats.submittedTriangles+=m.triangles;perPass.kit.activeTriangles+=m.activeTriangles;perPass.kit.submittedTriangles+=m.triangles;}
     if(entry.kit.castShadow)cellStats.shadowTriangles=cellStats.submittedTriangles;
    }
    if(entry.card?.visible){
     cellStats.calls++;perPass.cards.calls++;
     for(const r of cellFar){cellStats.far+=r.memberCount;counts.far+=r.memberCount;visibleIds.push(...r.memberIds);cellStats.rows.push(r.id);}
     const n=cellFar.length*2;cellStats.activeTriangles+=n;cellStats.submittedTriangles+=n;perPass.cards.activeTriangles+=n;perPass.cards.submittedTriangles+=n;
    }
    if(cellStats.calls>2)throw Error('Parked cell call allowance '+entry.cell);
    perCell.push(cellStats);
   }
   if(new Set(visibleIds).size!==visibleIds.length)throw Error('Duplicate parked LOD identity');
   const calls=perCell.reduce((s,c)=>s+c.calls,0),submittedTriangles=perCell.reduce((s,c)=>s+c.submittedTriangles,0),shadowTriangles=perCell.reduce((s,c)=>s+c.shadowTriangles,0);
   const otherStreet=view.otherStreet??options.otherStreet,otherWorld=view.otherWorld??options.otherWorld;
   checkCosts(otherStreet,'otherStreet');checkCosts(otherWorld,'otherWorld');
   const streetCalls=calls+(otherStreet?.calls??SESSION_LIMITS[profile].calls),streetTriangles=submittedTriangles+(otherStreet?.submittedTriangles??SESSION_LIMITS[profile].triangles);
   const fullPipeline=submittedTriangles+shadowTriangles+(otherWorld?.submittedTriangles??0)+(otherWorld?.shadowTriangles??0);
   const budget={limits,streetCalls,streetTriangles:profile==='T0'?null:streetTriangles,fullPipelineTriangles:fullPipeline,totalStreetVerified:!!otherStreet,wholeWorldVerified:!!otherWorld,
    callsRemaining:limits.calls-calls,trianglesRemaining:limits.triangles===null?null:limits.triangles-submittedTriangles};
   snapshot={profile,calls,activeTriangles:perCell.reduce((s,c)=>s+c.activeTriangles,0),submittedTriangles,shadowTriangles,fullPipelineTriangles:submittedTriangles+shadowTriangles,
    visibleIds:visibleIds.sort(compare),counts,perCell,perPass,budget,planned:bikes.size,cardRows:canBake?far.length:0,pendingCards:canBake?0:far.length,ready:readyDone,lost:false};
   if(calls>limits.calls||streetCalls>limits.callsStreetTotal)throw Error('Parked street call budget exceeded');
   if(limits.triangles!==null&&(submittedTriangles>limits.triangles||streetTriangles>limits.trianglesStreetTotal))throw Error('Parked street triangle budget exceeded');
   if(fullPipeline>limits.fullPipelineTriangles)throw Error('Parked full pipeline triangle budget exceeded');
   const resources=resourceStats();if(resources.geometryBytes+resources.renderTargetBytes>limits.textureBytes)throw Error('Parked resident resource budget exceeded');
   if(!readyDone&&(!R.cards||!rows.size||renderer)){readyDone=true;resolveReady(api);}
   return snapshot;
  }catch(error){fail(error);throw error;}
 }
 function dispose(){
  if(disposed)return;disposed=true;
  for(const mesh of meshes){mesh.visible=false;mesh.removeFromParent();}
  for(const remove of unwarm.splice(0))remove();
  for(const g of [...owned])release(g);cache.clear();
  if(target){target.dispose();target=null;totals.targetsDisposed++;}
  if(cardMaterial){cardMaterial.dispose();cardMaterial=null;totals.materialsDisposed++;}
  renderer?.domElement?.removeEventListener('webglcontextlost',onLost);renderer?.domElement?.removeEventListener('webglcontextrestored',onRestored);
  renderer=null;warmKit=null;warmCard=null;slots.clear();tileInfo.clear();
  if(!readyDone)rejectReady(failure??Error('Parked adapter disposed before readiness'));
 }
 function fail(error){failure=error;rejectReady(error);dispose();}
 const api={meshes,ready,update,frameStats(){return {...structuredClone(snapshot??{profile,calls:0,activeTriangles:0,submittedTriangles:0,shadowTriangles:0,visibleIds:[],counts:{near:0,mid:0,far:0}}),
  ...(disposed||lost?{calls:0,activeTriangles:0,submittedTriangles:0,shadowTriangles:0,fullPipelineTriangles:0,visibleIds:[],counts:{near:0,mid:0,far:0},perCell:[],perPass:{},cardRows:0,
   budget:{...snapshot?.budget,inactive:true,totalStreetVerified:false,wholeWorldVerified:false}}:{}),ready:readyDone,disposed,lost,failure:failure?.message??null,resources:resourceStats()};},
  dispose,setVisible(value){shown=!!value;if(!disposed&&!lost)update(camera,lastView);}};
 try{
  if(options.renderer)attach(options.renderer);
  update(camera);
  if(options.rendererReady)Promise.resolve(options.rendererReady).then(r=>{if(!disposed){attach(r);update(camera,lastView);}},fail).catch(fail);
 }catch(error){fail(error);}
 return api;
}
