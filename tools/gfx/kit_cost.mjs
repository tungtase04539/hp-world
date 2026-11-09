// Original LOD0 accounting plus opt-in LOD1/2. Box CPU samples never measure GPU performance.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {budgetFor,SHARES,PROFILES} from '../../js/gfx/budget.js';
import {KIT_RENDER} from '../../js/gfx/kits/render_consts.js';
import {loadPlanTable,recordFromPlan} from '../../js/gfx/kits/plan.js';
import packed from '../../js/gfx/kits/plan_core_data.js';
import {buildBuildingChunks} from '../../js/gfx/kits/lod0.js';
import {variantOf} from '../../js/gfx/kits/variant.js';
import {layout} from '../../js/gfx/kits/grammar.js';
import {loadCore,loadKits,LM} from './xb1_lib/data.mjs';
import {d13Views} from '../qa/gfx/perf_gate_lib.mjs';
import {buildLod1Chunks,packLod1Entries} from '../../js/gfx/kits/lod1.js';
import {buildLod2Chunks} from '../../js/gfx/kits/lod2.js';
import cardCatalog from '../../js/gfx/kits/cards_data.js';
import {coreInputs} from './bake_kit_cards.mjs';
const root=new URL('../../',import.meta.url),read=p=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a);return a.map(x=>x/l);};
export function cameraView(view){
 if(view.position&&view.quaternion){const [x,y,z,w]=view.quaternion,rotate=v=>{const q=[x,y,z],t=cross(q,v).map(x=>2*x),c=cross(q,t);return v.map((n,i)=>n+w*t[i]+c[i]);};return {eye:view.position,right:rotate([1,0,0]),up:rotate([0,1,0]),forward:rotate([0,0,-1]),fov:view.fov||60,aspect:view.aspect||16/9,near:view.near??.1,far:view.far??1e6};}
 const x=view.X??view.x??0,z=view.Z??view.z??0,yaw=view.h==null?view.yaw:-view.h*Math.PI/180,pitch=view.pitch||0,dist=view.dist||0;
 if(yaw==null)return {eye:[x,view.y??1.6,z],fullCircle:true};
 const direction=view.direct||view.kind==='golden'?1:-1,forward=[direction*Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),direction*Math.cos(yaw)*Math.cos(pitch)],right=unit(cross(forward,[0,1,0])),up=cross(right,forward),eye=[x-forward[0]*dist,(view.y??view.height??1.6)-forward[1]*dist,z-forward[2]*dist];return {eye,right,up,forward,fov:view.fov??60,aspect:view.aspect??16/9,near:.1,far:1e6};
}
export function visibleEntry(entry,view,radius=Infinity){
 const camera=view.eye?view:cameraView(view),box=entry.bbox||{min:[entry.cx,0,entry.cz],max:[entry.cx,entry.height||0,entry.cz]},centre=box.min.map((v,i)=>(v+box.max[i])/2),half=box.min.map((v,i)=>(box.max[i]-v)/2),d=centre.map((v,i)=>v-camera.eye[i]);
 const nearestX=Math.max(box.min[0],Math.min(camera.eye[0],box.max[0])),nearestZ=Math.max(box.min[2],Math.min(camera.eye[2],box.max[2]));if(Math.hypot(nearestX-camera.eye[0],nearestZ-camera.eye[2])>radius)return false;
 if(camera.fullCircle)return true;
 const tanY=Math.tan(camera.fov*Math.PI/360),tanX=tanY*camera.aspect,support=n=>half.reduce((s,x,i)=>s+x*Math.abs(n[i]),0),f=dot(d,camera.forward);
 if(f+support(camera.forward)<camera.near||f-support(camera.forward)>camera.far)return false;
 for(const [axis,tan]of [[camera.right,tanX],[camera.up,tanY]])for(const sign of [-1,1]){const n=camera.forward.map((x,i)=>x*tan+sign*axis[i]);if(dot(d,n)+support(n)<0)return false;}return true;
}
function visibleSphere(sphere,camera){
 if(camera.fullCircle)return true;const d=sphere.centre.map((x,i)=>x-camera.eye[i]),r=sphere.radius,f=dot(d,camera.forward);if(f+r<camera.near||f-r>camera.far)return false;const ty=Math.tan(camera.fov*Math.PI/360),tx=ty*camera.aspect;
 for(const [axis,tan]of [[camera.right,tx],[camera.up,ty]])for(const sign of [-1,1]){const n=camera.forward.map((x,i)=>x*tan+sign*axis[i]);if(dot(d,n)+r*Math.hypot(...n)<0)return false;}return true;
}
function boundsOf(positions,vertices){const box={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};for(const v of vertices)for(let a=0;a<3;a++){box.min[a]=Math.min(box.min[a],positions[v*3+a]);box.max[a]=Math.max(box.max[a],positions[v*3+a]);}const centre=box.min.map((x,i)=>(x+box.max[i])/2);let radius=0;for(const v of vertices)radius=Math.max(radius,Math.hypot(...centre.map((x,i)=>positions[v*3+i]-x)));return {box,sphere:{centre,radius}};}
/** Exact submitted-geometry model for the standalone probe; it includes cell/instance culling. */
export function drawBatchesFor(entries,{profile,mode='batched',multiDrawSupported=true}={}){
 const groups=new Map();for(const e of entries)for(const c of [...e.chunks,e.emit].filter(c=>c.tris)){
  const cell=e.cell||[Math.floor(e.rec.cx/KIT_RENDER.cellM),Math.floor(e.rec.cz/KIT_RENDER.cellM)],key=cell.join(',')+'/'+c.poolKey+'/'+c.kind;let g=groups.get(key);if(!g){g={key,cell,poolKey:c.poolKey,kind:c.kind,instances:[],positions:[],bytes:0,box:{min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]}};groups.set(key,g);}
  const parts=c.kind==='emit'?[{vertices:Array.from({length:c.positions.length/3},(_,i)=>i),triangles:{length:c.tris}}]:c.paramGroups.filter(p=>p.triangles.length);
  for(const p of parts){const b=boundsOf(c.positions,p.vertices);g.instances.push({sphere:b.sphere,tris:p.triangles.length});for(let a=0;a<3;a++){g.box.min[a]=Math.min(g.box.min[a],b.box.min[a]);g.box.max[a]=Math.max(g.box.max[a],b.box.max[a]);}for(const v of p.vertices)g.positions.push(c.positions[v*3],c.positions[v*3+1],c.positions[v*3+2]);}g.bytes+=c.bytes;
 }
 return [...groups.values()].map(g=>{const centre=g.box.min.map((x,i)=>(x+g.box.max[i])/2),sphere={centre,radius:Math.hypot(...g.box.max.map((x,i)=>(x-g.box.min[i])/2))};if(mode==='merged'){const b=boundsOf(g.positions,Array.from({length:g.positions.length/3},(_,i)=>i));g.instances=[{sphere:b.sphere,tris:g.instances.reduce((s,i)=>s+i.tris,0)}];}delete g.positions;return {...g,sphere,perObject:mode==='batched'&&!['T2M','T1','T0'].includes(profile)||mode==='merged'&&g.kind==='emit'&&!['T2M','T1','T0'].includes(profile),drawPerInstance:mode==='batched'&&!multiDrawSupported};});
}
function boxUnion(chunks){const box={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};for(const c of chunks)for(let j=0;j<3;j++){box.min[j]=Math.min(box.min[j],c.bbox.min[j]);box.max[j]=Math.max(box.max[j],c.bbox.max[j]);}return box;}
export async function kitCost({profile,views,entries,drawBatches,plan,radius,records,kits,catalog,residency,onBuilding,measure=true,includeLods=false,lodEntries,cellM=KIT_RENDER.cardLodCellM}={}){
 if(includeLods)return combinedKitCost({profile,views,entries,drawBatches,plan,radius,records,kits,catalog,residency,onBuilding,measure,lodEntries,cellM});
 const budget=budgetFor(profile),share=SHARES[profile]||null,R=radius??budget.kitLodRadiusM[0],shadow=KIT_RENDER.shadow[profile],samples=[];views=views||standardViews();
 if(drawBatches){const rows=views.map(view=>{const camera=cameraView(view);let callsMain=0,trisMain=0,bytes=0;for(const batch of drawBatches){if(!visibleSphere(batch.sphere,camera))continue;const visible=batch.instances.filter(i=>!batch.perObject||visibleSphere(i.sphere,camera));if(!visible.length)continue;callsMain+=batch.drawPerInstance?visible.length:1;trisMain+=visible.reduce((s,i)=>s+i.tris,0);bytes+=batch.bytes;}return {id:view.id,callsMain,trisMain,callsShadow:0,trisShadow:0,bytes};});return {profile,mode:'resident draw geometry, no shadow pass',views:rows};}
 if(!entries){const core=loadCore();plan=plan||loadPlanTable(packed);records=records||Array.from({length:plan.count},(_,b)=>recordFromPlan(plan,core.D,b));kits=kits||loadKits();catalog=catalog||read('content/gfx/materials.json');residency=residency||read('content/gfx/material_residency.json');entries=[];
  if(profile!=='T0')for(const rec of records){if(!rec.type.kitted)continue;const bbox={min:[Math.min(...rec.footprint.map(p=>p[0])),0,Math.min(...rec.footprint.map(p=>p[1]))],max:[Math.max(...rec.footprint.map(p=>p[0])),rec.height+10,Math.max(...rec.footprint.map(p=>p[1]))]},candidate={cx:rec.cx,cz:rec.cz,bbox};
   if(!views.some(v=>visibleEntry(candidate,v,R)||shadow.live>0&&visibleEntry(candidate,{eye:cameraView(v).eye,fullCircle:true},R)))continue;
   const kitRaw=kits.raw[rec.kit],params=variantOf(kits.variants[rec.kit],rec.variantSeed,rec.k,rec.ctx),lay=layout(rec,kitRaw,params),t=performance.now(),built=buildBuildingChunks({rec,kitRaw,params,lay},{profile,catalog,budget:{residency}});if(measure)samples.push(performance.now()-t);
   const chunks=built.chunks.map(c=>({poolKey:c.poolKey,kind:c.kind,tris:c.tris,bytes:c.bytes,instances:c.paramGroups.length})),entry={id:rec.id,index:rec.index,family:kitRaw.family,cx:rec.cx,cz:rec.cz,cell:[Math.floor(rec.cx/KIT_RENDER.cellM),Math.floor(rec.cz/KIT_RENDER.cellM)],bbox:boxUnion([...built.chunks,built.emit].filter(c=>c.tris)),chunks,emit:{tris:built.emit.tris,bytes:built.emit.bytes},cap:built.cap,tris:built.tris,capTris:built.capTris,shellTris:built.shellTris,moduleTris:built.moduleTris,capScope:built.capScope};entries.push(entry);onBuilding?.(entry,built);
  }
 }
 const limits={share:share?{calls:share.callsTotal.kits,tris:share.trisTotal.kits}:null,calls:budget.callsTotal*(share?.callsTotal.kits??1),tris:budget.trisTotal*(share?.trisTotal.kits??1),programsOverBase:budget.programsOverBase};
 const rows=views.map(view=>{
  const camera=cameraView(view),main=new Set(),shadowCalls=new Set(),cached=new Set();let trisMain=0,trisShadow=0,trisCached=0,bytes=0,buildings=0,instances=0;
  if(profile!=='T0'&&R!=null)for(const e of entries){const inMain=visibleEntry(e,camera,R),resident=visibleEntry(e,{eye:camera.eye,fullCircle:true},R),live=resident&&shadow.live>0&&visibleEntry(e,{eye:camera.eye,fullCircle:true},shadow.radius),far=resident&&shadow.cached>0&&visibleEntry(e,{eye:camera.eye,fullCircle:true},shadow.cachedRadius);if(!inMain&&!live&&!far)continue;if(inMain)buildings++;
   for(const c of e.chunks){const key=e.cell.join(',')+'/'+c.poolKey+'/'+c.kind;if(inMain){main.add(key);trisMain+=c.tris;bytes+=c.bytes;instances+=c.instances??1;}if(live){shadowCalls.add(key);trisShadow+=c.tris*shadow.live;}if(far){cached.add(key);trisCached+=c.tris*shadow.cached;}}
   if(inMain&&e.emit?.tris){main.add(e.cell.join(',')+'/emit');trisMain+=e.emit.tris;bytes+=e.emit.bytes;instances++;}
  }
  const callsMain=main.size,callsShadow=shadowCalls.size*shadow.live,callsTotal=callsMain+callsShadow,trisTotal=trisMain+trisShadow;
  return {id:view.id,upperBound:!!camera.fullCircle,buildings,instances,callsMain,callsShadow,callsTotal,trisMain,trisShadow,trisTotal,callsCached:cached.size*shadow.cached,trisCached,bytes,callsUse:callsTotal/limits.calls,trisUse:trisTotal/limits.tris,remainingCalls:limits.calls-callsTotal,remainingTris:limits.tris-trisTotal};
 });
 const sorted=samples.slice().sort((a,b)=>a-b),quantile=p=>sorted.length?sorted[Math.floor((sorted.length-1)*p)]:null,worst=rows.slice().sort((a,b)=>Math.max(b.callsUse,b.trisUse)-Math.max(a.callsUse,a.trisUse))[0]||null,maximum=key=>rows.reduce((a,b)=>!a||b[key]>a[key]?b:a,null);
 return {profile,radius:R,limits,views:rows,worst,worstCalls:maximum('callsTotal'),worstTris:maximum('trisTotal'),worstBytes:maximum('bytes'),assembly:{buildings:samples.length,medianMs:quantile(.5),p95Ms:quantile(.95),label:'box CPU regression guard only'},entries,overCap:entries.filter(e=>(e.capTris??e.tris)>e.cap).map(e=>({id:e.id,index:e.index,family:e.family,tris:e.tris,capTris:e.capTris??e.tris,shellTris:e.shellTris,capScope:e.capScope,cap:e.cap,reason:'mandatory or nested parts and post-clipping triangles exceed cap'})),ok:!share||rows.every(r=>r.callsUse<=1&&r.trisUse<=1),xb2bWarning:share&&rows.some(r=>Math.max(r.callsUse,r.trisUse)>.6)};
}
/** Additive accounting: the unmodified LOD0 result remains available as .lod0. */
export async function combinedKitCost(options){
 const {profile,cellM=KIT_RENDER.cardLodCellM}=options,views=options.views||standardViews(),budget=budgetFor(profile),radius1=budget.kitLodRadiusM[1],radius0=budget.kitLodRadiusM[0]??0;
 const lod0=await kitCost({...options,includeLods:false,views}),world=fs.readFileSync(new URL('js/world.js',root),'utf8'),match=world.match(/export const BUILD_RADIUS\s*=\s*(\d+(?:\.\d+)?)/);if(!match)throw Error('BUILD_RADIUS anchor missing');const buildRadius=Number(match[1]);
 let entries=options.lodEntries;
 if(!entries){const {inputs}=coreInputs(),catalog=options.catalog||read('content/gfx/materials.json');entries=[];
  for(const input of inputs){const {rec}=input;if(Math.hypot(rec.cx,rec.cz)>buildRadius+Math.sqrt(rec.area))continue;const lods=[buildLod1Chunks(input,{profile,cards:cardCatalog,catalog}),buildLod2Chunks(input,{profile,catalog})];entries.push({id:rec.id,family:input.kitRaw.family,cx:rec.cx,cz:rec.cz,bbox:boxUnion(lods.flatMap(b=>b.chunks)),geometry:{features:lods[0].features,decisions:lods[0].decisions,roofForm:lods[0].roofForm},lods:lods.map(b=>({tris:b.tris,bytes:b.bytes,chunks:b.chunks.map(c=>({poolKey:c.poolKey,kind:c.kind,tris:c.tris,bytes:c.bytes,...(c.cardSets?{cardSets:c.cardSets}:{})}))}))});}
 }
 const baseEntries=new Map(lod0.entries.map(e=>[e.id,e])),packedBySize=new Map();
 const packedFor=size=>{if(!packedBySize.has(size))packedBySize.set(size,packLod1Entries(entries.map(e=>({rec:e,chunks:e.lods[0].chunks})),{cellM:size}));return packedBySize.get(size);};
 function rowsFor(size,r1=radius1){const packed=packedFor(size);return views.map((v,vi)=>{const camera=cameraView(v),groups=[new Set(),new Set()],shadowGroups=new Set(),tris=[0,0],buildings=[0,0];let shadowTris=0,bytes=0;for(const [entryIndex,e] of entries.entries()){const radial={eye:camera.eye,fullCircle:true};if(profile!=='T0'&&visibleEntry(baseEntries.get(e.id)??e,radial,radius0)||!visibleEntry(e,radial,buildRadius))continue;const level=visibleEntry(e,radial,r1)?0:1,b=e.lods[level],visible=visibleEntry(e,camera,buildRadius),live=level===0&&visibleEntry(e,radial,KIT_RENDER.shadow[profile].radius)&&KIT_RENDER.shadow[profile].live>0,cell=[Math.floor(e.cx/size),Math.floor(e.cz/size)].join(',');if(!visible&&!live)continue;
  for(const c of level===0?packed[entryIndex].chunks:b.chunks){const key=cell+'/'+c.poolKey+'/'+c.kind;if(visible){groups[level].add(key);tris[level]+=c.tris;bytes+=c.bytes;}if(live){shadowGroups.add(key);shadowTris+=c.tris*KIT_RENDER.shadow[profile].live;}}if(visible)buildings[level]++;}
  const base=lod0.views[vi],callsMain=base.callsMain+groups[0].size+groups[1].size,callsShadow=base.callsShadow+shadowGroups.size*KIT_RENDER.shadow[profile].live,callsTotal=callsMain+callsShadow,trisMain=base.trisMain+tris[0]+tris[1],trisShadow=base.trisShadow+shadowTris,trisTotal=trisMain+trisShadow;
  return {...base,callsMain,callsShadow,callsTotal,trisMain,trisShadow,trisTotal,bytes:base.bytes+bytes,callsUse:callsTotal/lod0.limits.calls,trisUse:trisTotal/lod0.limits.tris,remainingCalls:lod0.limits.calls-callsTotal,remainingTris:lod0.limits.tris-trisTotal,lod1:{buildings:buildings[0],calls:groups[0].size,tris:tris[0],callsShadow:shadowGroups.size*KIT_RENDER.shadow[profile].live,trisShadow:shadowTris},lod2:{buildings:buildings[1],calls:groups[1].size,tris:tris[1]}};});}
 // T0 has no kit-share allocation, but still has the total-scene limits already
 // resolved by lod0.limits. An absent share must not turn an over-budget scene
 // into a passing result or suppress its owner radius options.
 const rows=rowsFor(cellM),max=key=>rows.reduce((a,b)=>!a||b[key]>a[key]?b:a,null),ok=rows.every(r=>r.callsUse<=1&&r.trisUse<=1),alternatives=[300,450].map(size=>({cellM:size,maxCalls:Math.max(...rowsFor(size).map(r=>r.callsTotal)),maxTris:Math.max(...rowsFor(size).map(r=>r.trisTotal))}));
 const ownerOptions=ok?[]:[...new Set([Math.max(radius0,radius1/2),radius0])].map(r=>{const a=rowsFor(cellM,r);return {lod1RadiusM:r,cellM,maxCalls:Math.max(...a.map(r=>r.callsTotal)),maxTris:Math.max(...a.map(r=>r.trisTotal)),fits:a.every(v=>v.callsUse<=1&&v.trisUse<=1)};});
 return {...lod0,lod0,entries:lod0.entries,lodEntries:entries,cellM,buildRadius,radius1,views:rows,worst:rows.slice().sort((a,b)=>Math.max(b.callsUse,b.trisUse)-Math.max(a.callsUse,a.trisUse))[0]??null,worstCalls:max('callsTotal'),worstTris:max('trisTotal'),worstBytes:max('bytes'),ok,cellAlternatives:alternatives,fitOption:ok?null:{ownerOptions:[...ownerOptions,...alternatives]}};
}
/** Exact post-clipping counts for every core record, with adjacent-tier nesting. */
export function auditCoreCaps({onProfile,onProgress}={}){
 const {D}=loadCore(),plan=loadPlanTable(packed),kits=loadKits(),catalog=read('content/gfx/materials.json'),profiles=['T1','T2M','T2','T3'],result={schema:'hp.gfx.kitcaps/1',count:plan.count,profiles:[]},previous=new Map();
 for(const profile of profiles){const row={profile,total:plan.count,kitted:0,overCap:[],nestingFailures:[],roofMethods:{},totals:{tris:0,shellTris:0,moduleTris:0}};
  for(let b=0;b<plan.count;b++){const rec=recordFromPlan(plan,D,b);if(!rec.type.kitted)continue;const kitRaw=kits.raw[rec.kit],params=variantOf(kits.variants[rec.kit],rec.variantSeed,rec.k,rec.ctx),built=buildBuildingChunks({rec,kitRaw,params,lay:layout(rec,kitRaw,params)},{profile,catalog,budget:{countOnly:true}});row.kitted++;
   for(const key of Object.keys(row.totals))row.totals[key]+=built[key];
   if(built.capTris>built.cap)row.overCap.push({id:rec.id,index:b,family:rec.kit,tris:built.tris,capTris:built.capTris,shellTris:built.shellTris,moduleTris:built.moduleTris,cap:built.cap,capScope:built.capScope,reason:'mandatory or nested parts and post-clipping triangles exceed cap'});
   const keys=new Set(built.parts);for(const key of previous.get(b)||[])if(!keys.has(key))row.nestingFailures.push({index:b,id:rec.id,key});previous.set(b,keys);
   if(built.roofMethod)row.roofMethods[built.roofMethod]=(row.roofMethods[built.roofMethod]||0)+1;
   if(row.kitted%2000===0)onProgress?.({profile,kitted:row.kitted,overCap:row.overCap.length});
  }row.fraction=row.overCap.length/row.total;row.ok=row.fraction<=.005&&!row.nestingFailures.length;result.profiles.push(row);onProfile?.(result,row);
 }result.ok=result.profiles.every(p=>p.ok);return result;
}
/** An owner option only: find the largest fitting radius to centimetre precision. */
export async function fittingRadius(result,views){
 if(result.ok)return null;
 let lo=0,hi=Math.ceil(result.radius*100),best=await kitCost({profile:result.profile,views,entries:result.entries,radius:0,measure:false});
 if(!best.ok)return {fits:false,radius:0,worstCalls:best.worstCalls,worstTris:best.worstTris};
 while(lo+1<hi){const mid=Math.floor((lo+hi)/2),candidate=await kitCost({profile:result.profile,views,entries:result.entries,radius:mid/100,measure:false});if(candidate.ok){lo=mid;best=candidate;}else hi=mid;}
 return {fits:true,radius:best.radius,worstCalls:best.worstCalls,worstTris:best.worstTris,note:'Owner/DESIGN option; budget.js remains authoritative'};
}
export function standardViews(){const v=d13Views(read('tools/qa/views_std.json')),gold=read('tools/qa/gfx/golden_scenes.json');return [...v,...gold.scenes.map(s=>{const c=s.cameras.walk,a=LM[c.lm]||[0,0];return {id:'golden_'+s.id,x:a[0]+c.dx,z:a[1]+c.dz,y:c.eyeAboveGround??1.6,direct:true,yaw:c.yaw,pitch:c.pitch,fov:60};})];}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const args=process.argv.slice(2);if(!args.includes('--all')&&!args.includes('--core-caps'))throw Error('Use --all and/or --core-caps --out report.json');
 const out=args.includes('--out')?args[args.indexOf('--out')+1]:'/work/evidence/xb2afu/cost.json',result={schema:'hp.gfx.kitcost/1',profiles:[]};
 // Offline boxes may isolate profiles without changing any view, radius or cap.
 const selectedProfiles=args.includes('--profile')?[args[args.indexOf('--profile')+1]]:PROFILES;
 if(selectedProfiles.some(p=>!PROFILES.includes(p)))throw Error('Unknown --profile');
 const save=()=>{fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result)+'\n');};
 if(args.includes('--core-caps'))result.coreCaps=auditCoreCaps({onProgress:row=>console.log(JSON.stringify({auditProgress:row})),onProfile:(partial,row)=>{result.coreCaps=partial;save();console.log(JSON.stringify({auditProfile:row.profile,overCap:row.overCap.length,total:row.total,fraction:row.fraction,nestingFailures:row.nestingFailures.length,ok:row.ok}));}});
 if(args.includes('--all')){const views=standardViews();for(const profile of selectedProfiles){const row=await kitCost({profile,views,includeLods:!args.includes('--lod0-only')});if(args.includes('--lod0-only'))row.fitOption=await fittingRadius(row,views);result.profiles.push(row);save();console.log(JSON.stringify({profile,assembled:row.entries.length,worstCalls:row.worstCalls,worstTris:row.worstTris,limits:row.limits,assembly:row.assembly,overCap:row.overCap.length,ok:row.ok}));}}
 save();process.exitCode=result.profiles.every(p=>p.ok)&&(result.coreCaps?.ok??true)?0:2;
}
