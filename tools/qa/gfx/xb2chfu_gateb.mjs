// Gate B evidence capture. Importing this module starts no server or browser.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {captureOptions} from './xb9_boot.mjs';
import {PW_URL} from '../pw.mjs';
import {acquireGpu} from '../gpulock.mjs';
import {decodePng} from './png.mjs';

const repoRoot=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const software=/SwiftShader|SwANGLE|llvmpipe|\bWARP\b|Software|Basic Render|Microsoft Basic|Mesa OffScreen/i;
const matrixColumns=new Map([[35674,2],[35675,3],[35676,4],[35685,2],[35686,2],[35687,3],[35688,3],[35689,4],[35690,4]]);
const scalarAttributeTypes=new Set([5124,5125,5126,35664,35665,35666,35667,35668,35669,36294,36295,36296]);
const array=value=>Array.isArray(value)?value:[];
const profileId=value=>typeof value==='string'?value:value?.id;
const hash=data=>createHash('sha256').update(data).digest('hex');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const nonnegativeInteger=value=>Number.isSafeInteger(value)&&value>=0;
const validCache=cache=>cache&&['hits','misses','bytes','errors'].every(key=>nonnegativeInteger(cache[key]));
const laneId=(tier,kits)=>(tier===3?'pc':'phone')+'-'+(kits?'on':'off');
const observedProfileMatches=(profile,tier,kits)=>kits===false&&profile===null||profileId(profile)==='T'+tier;
const poseMatches=(camera,pose)=>{
 if(!camera||!pose||![pose.yaw,pose.pitch,pose.fov].every(finite)||!Array.isArray(camera.eye)||!Array.isArray(pose.eye)||camera.eye.length!==3||pose.eye.length!==3)return false;
 const direction=[Math.sin(pose.yaw)*Math.cos(pose.pitch),-Math.sin(pose.pitch),Math.cos(pose.yaw)*Math.cos(pose.pitch)];
 return camera.eye.every((v,i)=>finite(v)&&finite(pose.eye[i])&&Math.abs(v-pose.eye[i])<1e-9)&&camera.fov===pose.fov&&array(camera.direction).length===3&&camera.direction.every((v,i)=>finite(v)&&Math.abs(v-direction[i])<1e-9);
};

// Input is getActiveAttrib data plus getAttribLocation: {name,type,size,location}.
// Arrays occupy size * columns consecutive locations, even when one name is active.
export function occupiedLocations(attributes){
 const locations=new Set(),errors=[];
 if(!Array.isArray(attributes))return {locations:[],count:0,highest:-1,valid:false,errors:['attributes must be an array']};
 for(const a of attributes){
  // ES 3 draw identifiers are shader inputs, not generic vertex attributes.
  // Preserve their observed metadata while assigning no generic input slot.
  if(typeof a?.name==='string'&&a.name.startsWith('gl_')){
   if((a.name==='gl_VertexID'||a.name==='gl_InstanceID')&&a.type===5124&&a.size===1&&a.location===-1)continue;
   errors.push('invalid built-in attribute '+a.name);continue;
  }
  const namedType=typeof a?.type==='string'?a.type.replace(/^GL_/i,'').toUpperCase():null;
  const namedColumns=namedType?/^(?:FLOAT_)?MAT([234])(?:X[234])?$/.exec(namedType)?.[1]:null;
  const namedScalar=namedType&&/^(?:(?:FLOAT|INT|UNSIGNED_INT)(?:_VEC[234])?|[IU]?VEC[234])$/.test(namedType);
  const columns=matrixColumns.get(a?.type)??(namedColumns?Number(namedColumns):scalarAttributeTypes.has(a?.type)||namedScalar?1:null),size=a?.size;
  if(columns===null||!Number.isSafeInteger(a?.location)||a.location<0||!Number.isSafeInteger(size)||size<1){errors.push('invalid active attribute '+(a?.name??'<unnamed>'));continue;}
  // No public input can create an unbounded array of locations.
  if(size*columns>1024){errors.push('attribute array too large '+(a.name??'<unnamed>'));continue;}
  for(let element=0;element<size;element++)for(let column=0;column<columns;column++)locations.add(a.location+element*columns+column);
 }
 const sorted=[...locations].sort((a,b)=>a-b),highest=sorted.at(-1)??-1;
 if(highest>=16)errors.push('occupied attribute location '+highest+' is not below 16');
 return {locations:sorted,count:sorted.length,highest,valid:errors.length===0,errors};
}

// Explicit native-PNG rectangle: never guess an ROI from image brightness.
// Zero clipped pixels is a conservative interpretation of the requested ~0;
// this numerical check cannot approve sign readability or the night appearance.
export function luminanceCeiling(image,roi){
 const result={status:'FAIL',ceiling:.98,maxFraction:0,colourSpace:'sRGB-decoded PNG',roi:roi??null,image:{width:image?.width,height:image?.height},pixels:0,aboveCeiling:0,fractionAboveCeiling:null,reasons:[]};
 const {width,height,data}=image??{};
 if(!Number.isSafeInteger(width)||width<1||!Number.isSafeInteger(height)||height<1||!(data instanceof Uint8Array||data instanceof Uint8ClampedArray)||data.length!==width*height*4){result.reasons.push('complete 8-bit RGBA image required');return result;}
 if(!roi||!['x','y','width','height'].every(key=>Number.isSafeInteger(roi[key]))||roi.x<0||roi.y<0||roi.width<1||roi.height<1||roi.x+roi.width>width||roi.y+roi.height>height){result.reasons.push('explicit nonempty near-right ROI inside native PNG required');return result;}
 const linear=byte=>{const v=byte/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
 result.pixels=roi.width*roi.height;
 for(let y=roi.y;y<roi.y+roi.height;y++)for(let x=roi.x;x<roi.x+roi.width;x++){
  const i=(y*width+x)*4;
  if(data[i+3]!==255){result.reasons.push('ROI contains nonopaque pixels');return result;}
  if(.2126*linear(data[i])+.7152*linear(data[i+1])+.0722*linear(data[i+2])>result.ceiling)result.aboveCeiling++;
 }
 result.fractionAboveCeiling=result.aboveCeiling/result.pixels;
 if(result.fractionAboveCeiling>result.maxFraction)result.reasons.push('near-right ROI luminance exceeds ceiling');
 result.status=result.reasons.length?'FAIL':'PASS';return result;
}

function validCeilingProof(proof,capture){
 const roi=proof?.roi,image=proof?.image;
 return proof?.status==='PASS'&&proof.ceiling===.98&&proof.maxFraction===0&&proof.colourSpace==='sRGB-decoded PNG'&&Array.isArray(proof.reasons)&&proof.reasons.length===0&&
  ['width','height'].every(key=>Number.isSafeInteger(image?.[key])&&image[key]>0)&&['x','y','width','height'].every(key=>Number.isSafeInteger(roi?.[key]))&&
  roi.x>=0&&roi.y>=0&&roi.width>0&&roi.height>0&&roi.x+roi.width<=image.width&&roi.y+roi.height<=image.height&&
  proof.pixels===roi.width*roi.height&&proof.aboveCeiling===0&&proof.fractionAboveCeiling===0&&proof.png===capture.png&&proof.sha256===capture.sha256;
}

// Rows are additive: concatenate captureGateB(...).checklistRows for all four
// device/OFF/ON lanes. Missing facts are failures; caller-supplied PASS is ignored.
// expectedRendererDpr is an explicit number or a partial lane->number map.
// Omitted lanes retain requested DPR; context DPR and every other gate stay binding.
export function checklistVerdict(rows,{expectedRendererDpr}={}){
 const source=array(rows),items=[];
 const rendererDprFor=(tier,kits,requested)=>expectedRendererDpr===undefined?requested:typeof expectedRendererDpr==='number'?expectedRendererDpr:
  expectedRendererDpr&&typeof expectedRendererDpr==='object'&&!Array.isArray(expectedRendererDpr)?Object.hasOwn(expectedRendererDpr,laneId(tier,kits))?expectedRendererDpr[laneId(tier,kits)]:requested:NaN;
 const rowsFor=item=>source.filter(row=>row?.item===item);
 const validate=(item,fn)=>{
  const matching=rowsFor(item),reasons=[];
  if(!matching.length)reasons.push('missing checklist row '+item);
  else try{fn(matching,reasons);}catch(error){reasons.push('malformed checklist evidence: '+error.message);}
  items.push({item,status:reasons.length?'FAIL':'PASS',reasons,evidence:matching.flatMap(r=>array(r.evidence))});
 };
 const empty=(value,label,reasons)=>{if(!Array.isArray(value)||value.length)reasons.push(label+' must be an observed empty array');};
 const requiredProfiles=(values,reasons)=>{for(const p of ['T3','T1'])if(!values.includes(p))reasons.push('missing '+p+' evidence');};
 const requireLanes=(matching,reasons,onOnly=false,allowOffNull=false)=>{
  const lane=(profile,kits)=>(profile==='T3'?'pc':'phone')+'-'+(kits?'on':'off');
  const identity=r=>allowOffNull&&r.kits===false&&r.profile===null?'T'+r.tier:r.profile;
  for(const r of matching){const profile=identity(r);if(!['T3','T1'].includes(profile)||typeof r.kits!=='boolean'||r.tier!==Number(profile.slice(1))||r.lane!==lane(profile,r.kits))reasons.push('missing/mismatched lane/profile/kits identity');}
  for(const profile of ['T3','T1'])for(const kits of onOnly?[true]:[false,true])if(!matching.some(r=>identity(r)===profile&&r.kits===kits&&r.lane===lane(profile,kits)&&r.tier===Number(profile.slice(1))))reasons.push('missing '+lane(profile,kits)+' evidence');
 };
 validate(1,(matching,reasons)=>{
  requiredProfiles(matching.map(r=>r.kits===false&&r.profile===null?'T'+r.tier:profileId(r.profile)),reasons);
  for(const r of matching){
   const q=r.requested??{},rendererDpr=rendererDprFor(q.tier,r.kits,q.dpr);
   const expected=q.tier===3?[1280,720,1,false]:q.tier===1?[390,844,3,true]:null;
   if(!expected||!exact([q.width,q.height,q.dpr,q.phone],expected))reasons.push('explicit requested device/tier identity required');
   if(typeof r.chromeVersion!=='string'||!r.chromeVersion)reasons.push('Chrome version missing');
   if(typeof r.gpu!=='string'||!r.gpu||software.test(r.gpu)||!/ANGLE/i.test(r.gpu)||!/D3D11|Direct3D11/i.test(r.gpu))reasons.push('hardware ANGLE D3D11 renderer required');
   if(r.tier!==q.tier||!observedProfileMatches(r.profile,q.tier,r.kits))reasons.push('tier/profile mismatch');
   if(r.viewport?.width!==q.width||r.viewport?.height!==q.height)reasons.push('viewport mismatch');
   if(!finite(rendererDpr)||rendererDpr<=0||r.contextDpr!==q.dpr||r.rendererDpr!==rendererDpr)reasons.push('context/renderer DPR mismatch');
   if(r.drawingBuffer?.width!==Math.floor(q.width*rendererDpr)||r.drawingBuffer?.height!==Math.floor(q.height*rendererDpr))reasons.push('drawing-buffer size mismatch');
   empty(r.assetFallbacks,'FULL assetFallbacks',reasons);
  }
 });
 validate(2,(matching,reasons)=>{
  const captures=matching.flatMap(r=>array(r.captures));
  for(const r of matching)for(const c of array(r.captures))if(!c||c.tier!==r.tier||c.kits!==r.kits||!['day','night'].includes(c.condition))reasons.push('capture/row lane or condition identity mismatch');
  for(const tier of [3,1])for(const condition of ['day','night']){
   const pair=[false,true].map(kits=>{const found=captures.filter(c=>c?.tier===tier&&c.kits===kits&&c.condition===condition);if(found.length>1)reasons.push('duplicate T'+tier+' '+condition+' '+(kits?'ON':'OFF')+' capture');return found[0];});
   if(pair.some(c=>!c)){reasons.push('missing T'+tier+' '+condition+' OFF/ON capture');continue;}
   const [off,on]=pair,expected=tier===3?[1280,720,1,false]:[390,844,3,true];
   for(const c of pair){
    if(typeof c.png!=='string'||!c.png.trim()||typeof c.url!=='string'||!c.url.trim()||typeof c.sha256!=='string'||!/^[a-f0-9]{64}$/.test(c.sha256)||!c.pose||!c.settings||!c.snapshot?.camera)reasons.push('capture evidence missing or malformed');
    if(!poseMatches(c.snapshot?.camera,c.pose))reasons.push('actual camera does not match saved pose');
    if(!Array.isArray(c.snapshot?.camera?.projection)||c.snapshot.camera.projection.length!==16||!c.snapshot.camera.projection.every(finite))reasons.push('actual camera projection missing');
    if(c.time!==(condition==='day'?10/24:21/24))reasons.push('capture time mismatch');
    if(!finite(c.settings?.dayNightTime)||Math.abs(c.settings.dayNightTime-c.time)>1e-12||!finite(c.settings?.exposure)||!finite(c.settings?.toneMapping)||c.settings?.weather?.state!=='clear'||c.settings?.date?.month!==10||c.settings?.date?.day!==4||c.settings?.quality?.pinned!==true||c.settings?.profile!=='T'+tier||c.settings?.tier!==tier)reasons.push('actual capture environment/renderer settings missing or mismatched');
    if(!exact([c.requested?.width,c.requested?.height,c.requested?.dpr,c.requested?.phone],expected))reasons.push('capture requested device mismatch');
    const renderer=c.snapshot?.renderer,rendererDpr=rendererDprFor(tier,c.kits,expected[2]);
    if(!finite(rendererDpr)||rendererDpr<=0||renderer?.viewport?.width!==expected[0]||renderer?.viewport?.height!==expected[1]||renderer?.contextDpr!==expected[2]||renderer?.rendererDpr!==rendererDpr||renderer?.drawingBuffer?.width!==Math.floor(expected[0]*rendererDpr)||renderer?.drawingBuffer?.height!==Math.floor(expected[1]*rendererDpr))reasons.push('actual capture viewport/DPR/drawing-buffer mismatch');
    if(tier===3&&c.kits&&condition==='night'&&!validCeilingProof(c.luminanceCeiling,c))reasons.push('near-right ROI luminance ceiling failed or unmeasured');
    try{const flag=new URL(c.url).searchParams.get('gfx2');if(c.kits?flag!=='kits':flag!==null)reasons.push('capture gfx2 URL mismatch');}catch{reasons.push('invalid capture URL');}
   }
   if(!exact(off.pose,on.pose)||!exact(off.settings,on.settings)||!exact(off.snapshot?.camera,on.snapshot?.camera))reasons.push('OFF/ON actual camera/settings mismatch');
  }
  for(const r of matching)empty(r.assetFallbacks,'FULL assetFallbacks',reasons);
 });
 validate(3,(matching,reasons)=>{
  const on=matching.filter(r=>r.kits===true);requiredProfiles(on.map(r=>r.profile),reasons);
  requireLanes(on,reasons,true);
  for(const r of on){
   if(!array(r.snapshots).length)reasons.push('missing resident snapshots');
   for(const s of array(r.snapshots)){
    if(!s||typeof s!=='object'){reasons.push('resident snapshot missing');continue;}
    if(s.kitsState?.on!==true||!Number.isInteger(s.kitsState?.cells?.lod0)||s.kitsState.cells.lod0<10)reasons.push('resident LOD0 cells below ten');
    if(!Array.isArray(s.residentCells)||!Array.isArray(s.residentBuildings)||!s.residentBuildings.length)reasons.push('resident cell/building list missing');
    if(array(s.residentCells).some(c=>!c||typeof c!=='object')||array(s.residentBuildings).some(b=>!b||typeof b!=='object'))reasons.push('malformed resident cell/building row');
    if(array(s.residentCells).filter(c=>c?.lod===0).length!==s.kitsState?.cells?.lod0)reasons.push('resident list/state count mismatch');
    if(s.unchangedBudgets!==true||s.budgetMatchesInitial!==true||!exact(s.budget?.radius,s.budget?.expectedRadius)||!exact(s.budget?.profileBudget?.kitLodRadiusM,s.budget?.expectedRadius)||!Array.isArray(s.budget?.radius))reasons.push('unchanged streaming budget proof missing');
    if(!s.budgetSourceHashes||!['js/gfx/budget.js','js/gfx/kits/runtime.js','js/gfx/kits/render_consts.js'].every(file=>/^[a-f0-9]{64}$/.test(s.budgetSourceHashes[file]??'')))reasons.push('budget source hash evidence missing');
   }
  }
 });
 validate(4,(matching,reasons)=>{
  requireLanes(matching,reasons);
  for(const r of matching){
   if(r.installedBeforeWorld!==true||!array(r.audits).length)reasons.push('pre-world link audit missing');
   for(const a of array(r.audits)){
    if(!array(a?.links).length)reasons.push('no observed shader links');
    for(const link of array(a?.links)){if(link?.linked!==true)reasons.push('LINK_STATUS false');const occupied=occupiedLocations(link?.attributes);if(!occupied.valid)reasons.push('invalid occupied attribute locations');}
    empty(a?.shaderErrors,'shaderErrors',reasons);empty(a?.glErrors,'GL errors',reasons);
   }
   empty(r.shaderConsoleErrors,'Shader Error console messages',reasons);
   if(!Number.isInteger(r.programFallbacks)||r.programFallbacks!==0||!Number.isInteger(r.legacyFallbacks)||r.legacyFallbacks!==0)reasons.push('program/legacy fallback observed or unmeasured');
  }
 });
 items.push({item:5,status:'PENDING-OWNER',reasons:['paired image appearance requires owner review'],evidence:rowsFor(5).flatMap(r=>array(r.evidence))});
 validate(6,(matching,reasons)=>{
  const on=matching.filter(r=>r.kits===true);requiredProfiles(on.map(r=>r.profile),reasons);
  requireLanes(matching,reasons,false,true);
  for(const r of matching){
   if(r.captureError)reasons.push('capture did not complete: '+r.captureError);
   if(r.browserAudit?.status!=='PASS')reasons.push('one-browser audit is not PASS');
   for(const key of ['pageErrors','consoleErrors','httpErrors','resourceFailures','glErrors','assetFallbacks'])empty(r[key],key,reasons);
   if(!Array.isArray(r.workerObservations)||!r.workerObservations.length)reasons.push('capture worker/cache observations missing');
   for(const observation of array(r.workerObservations))if(!observation||observation.workerTimeouts!==0||observation.workerFallback||r.kits&&(!Object.hasOwn(observation,'workerFallback')||observation.workerFallback!==null||!validCache(observation.cache)||observation.cache.errors!==0||observation.kitsState?.error))reasons.push('capture cache/worker failure');
   if(!Array.isArray(r.requestfailed))reasons.push('complete requestfailed log missing');
   else if(r.requestfailed.some(failure=>!failure||failure.error!=='net::ERR_ABORTED'))reasons.push('non-aborted request failure observed');
   if(!Array.isArray(r.reloads)||r.reloads.length!==2){reasons.push('two same-context reload observations required');continue;}
   if(r.reloads[0]?.origin!==r.reloads[1]?.origin||r.reloads[0]?.profile!==r.reloads[1]?.profile||!r.reloads[0]?.origin)reasons.push('reload origin/profile mismatch');
   for(const reload of r.reloads){
    if(!reload||typeof reload!=='object'){reasons.push('reload observation missing');continue;}
    if(!(r.kits===false&&reload.profile===null)&&(!['T1','T3'].includes(reload.profile)||reload.profile!==r.profile))reasons.push('reload profile does not match lane');
    if(reload.workerTimeouts!==0)reasons.push('worker timeout observed or unmeasured');
    if(r.kits&&(!validCache(reload.cache)||reload.cache.errors!==0||!Number.isInteger(reload.kitsState?.cells?.lod0)||reload.kitsState.cells.lod0<1||!Object.hasOwn(reload,'workerFallback')||reload.workerFallback!==null||reload.kitsState?.error))reasons.push('reload cache/worker/streaming failure');
    if(!r.kits&&reload.cacheApplicable!==false)reasons.push('OFF cache applicability unmeasured');
   }
   if(r.kits&&(!nonnegativeInteger(r.reloads[1]?.cache?.hits)||!(r.reloads[1].cache.hits>0)))reasons.push('second-load cache hits must be a positive finite integer');
  }
 });
 return {status:items.some(r=>r.status==='FAIL')?'FAIL':'PASS',lookDecision:'PENDING-OWNER',items};
}

export function installPageAudit(){
 // This runs before any page script. It never changes hardware limits, shaders,
 // clocks, budgets, renderer DPR or worker/cache deadlines.
 let seed=314159;Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
 const audit=globalThis.__xb2chfuGateB={links:[],shaderErrors:[],glErrors:[],gaps:[],installedAt:performance.now(),installedBeforeWorld:!globalThis.__hp};
 const contexts=new Map();
 globalThis.__xb2chfuGateBDrain=()=>{for(const [gl,read]of contexts){let error,drained=0;while((error=read.call(gl))!==0&&drained++<64)audit.glErrors.push({method:'snapshotDrain',error,at:performance.now()});}};
 let previous=performance.now();setInterval(()=>{const at=performance.now();audit.gaps.push({start:previous,at,gapMs:at-previous});previous=at;},100);
 for(const name of ['WebGLRenderingContext','WebGL2RenderingContext']){
  const P=globalThis[name]?.prototype;if(!P)continue;
  const link=P.linkProgram,compile=P.compileShader,getError=P.getError;
  P.linkProgram=function(program){
   contexts.set(this,getError);
   const value=link.call(this,program),linked=this.getProgramParameter(program,this.LINK_STATUS),attributes=[];
   const count=this.getProgramParameter(program,this.ACTIVE_ATTRIBUTES);
   for(let i=0;i<count;i++){const a=this.getActiveAttrib(program,i);if(a)attributes.push({name:a.name,type:a.type,size:a.size,location:this.getAttribLocation(program,a.name)});}
   audit.links.push({at:performance.now(),linked,log:this.getProgramInfoLog(program)||'',attributes,maxVertexAttribs:this.getParameter(this.MAX_VERTEX_ATTRIBS)});return value;
  };
  P.compileShader=function(shader){contexts.set(this,getError);const value=compile.call(this,shader);if(this.getShaderParameter(shader,this.COMPILE_STATUS)!==true)audit.shaderErrors.push({at:performance.now(),log:this.getShaderInfoLog(shader)||'',type:this.getShaderParameter(shader,this.SHADER_TYPE)});return value;};
  P.getError=function(){contexts.set(this,getError);const error=getError.call(this);if(error)audit.glErrors.push({method:'getError',error,at:performance.now()});return error;};
  for(const method of ['texStorage2D','texSubImage2D','generateMipmap','bufferData','bufferSubData','vertexAttribPointer','vertexAttribIPointer','drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
   const original=P[method];if(!original)continue;
   P[method]=function(...args){contexts.set(this,getError);const result=original.apply(this,args),error=getError.call(this);if(error)audit.glErrors.push({method,error,at:performance.now()});return result;};
  }
 }
}

async function pageSnapshot(page){
 const snapshot=await page.evaluate(async()=>{
  const h=window.__hp,{kitsState,xb2chGateBSession}=await import('/js/gfx/kits/runtime.js'),s=xb2chGateBSession(),state=kitsState();
  const {budgetFor}=await import('/js/gfx/budget.js'),profileBudget=state.on?budgetFor(state.profile):null,expectedRadius=profileBudget?.kitLodRadiusM??null;
  const residentCells=[...(s?.loaded??[])].map(([id,c])=>({id,lod:c.lod,cell:c.packet?.cell,indices:[...c.indices],bytes:c.bytes}));
  const residentIndices=new Set(residentCells.flatMap(c=>c.indices)),residentBuildings=[...residentIndices].map(index=>{const e=s.records.get(index);return {index,id:e.rec.id,x:e.rec.cx,z:e.rec.cz,available:[...e.available],level:e.level,target:e.target,desired:e.desired,initial:e.initial,runnable:s.runnable.has(index),fallback:s.fallback.get(index)??null};});
  const a=globalThis.__xb2chfuGateB,events=arrayCopy(s?.cacheEvents).map(row=>({...row,longestMainThreadGapMs:Math.max(0,...a.gaps.filter(g=>g.at>=(row.start??row.at)&&g.start<=row.at).map(g=>g.gapMs))}));
  function arrayCopy(v){return Array.isArray(v)?v:[];}
  const material=h.world?.shopSignAtlas?.mesh?.material,properties=material?h.renderer.properties.get(material):null;
  const programs=properties?.programs?.values?[...properties.programs.values()]:[],gl=h.renderer.getContext();
  const signFace=material?{customProgramCacheKey:material.customProgramCacheKey(),hasKitSignFaceGain:Object.prototype.hasOwnProperty.call(material.userData,'kitSignFaceGain'),kitSignFaceGain:material.userData.kitSignFaceGain??null,
   uSignGlow:properties?.uniforms?.uSignGlow?.value??null,compiledPrograms:programs.map(p=>{const location=gl.getUniformLocation(p.program,'uSignGlow');return {cacheKey:p.cacheKey,linked:gl.getProgramParameter(p.program,gl.LINK_STATUS),uSignGlow:location===null?null:gl.getUniform(p.program,location),uSignGlowCache:p.getUniforms().map?.uSignGlow?.cache??null};})}:null;
  if(signFace)signFace.numericGlowObserved=signFace.compiledPrograms.some(p=>typeof p.uSignGlow==='number'&&Number.isFinite(p.uSignGlow));
  const size=h.renderer.getDrawingBufferSize(new h.THREE.Vector2()),camera=h._aerialCam||h.camera;
  globalThis.__xb2chfuGateBDrain?.();
  return {kitsState:state,residentCells,residentBuildings,cacheEvents:events,unchangedBudgets:!state.on||JSON.stringify(s.radius)===JSON.stringify(expectedRadius),budget:{radius:s?.radius??null,expectedRadius,profileBudget,geoBytes:s?.geoBytes??null},signFace,
   renderer:{gpu:h.gpu,tier:h.tier,profile:typeof h.gfx?.profile==='string'?h.gfx.profile:h.gfx?.profile?.id??null,viewport:{width:innerWidth,height:innerHeight},contextDpr:devicePixelRatio,rendererDpr:h.renderer.getPixelRatio(),drawingBuffer:{width:size.x,height:size.y}},
   camera:{eye:camera.position.toArray(),direction:camera.getWorldDirection(new h.THREE.Vector3()).toArray(),fov:camera.fov,near:camera.near,far:camera.far,aspect:camera.aspect,matrix:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray()},workerTimeouts:state.worker?.timeouts??0,workerFallback:state.workerFallback??null,
   cache:state.cache,cacheApplicable:state.on,programDiagnostics:state.programDiagnostics??[],fallback:state.fallback??{buildings:0,rows:[]},audit:{...a,gaps:a.gaps.slice()}};
 });
 snapshot.audit.links=snapshot.audit.links.map(link=>({...link,occupiedLocations:occupiedLocations(link.attributes)}));
 return snapshot;
}

async function startWorld(page){
 await page.waitForFunction(()=>!!window.__hp?.teleport,null,{timeout:180000,polling:500});
 await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:180000,polling:500});
 await page.evaluate(()=>{
  __hp.pinQuality(true);document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
  const solo=document.getElementById('mpSolo'),start=document.getElementById('startBtn');
  (solo&&!solo.disabled&&getComputedStyle(solo).display!=='none'?solo:start)?.click();
 });
 await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:90000,polling:500});
 await page.evaluate(()=>{__hp.pinQuality(true);__hp.camOcclusion(false);__hp.traffic.setEnabled(false);__hp.weather.force('clear',true);__hp.world.trees.setDate(10,4);});
}

const streetPose={eye:[0,3.6,202],yaw:.9,pitch:0,fov:62};
async function setPose(page,pose,time){
 return page.evaluate(({pose,time})=>{
  const h=__hp;h.setTime(time);h.weather.force('clear',true);h.world.trees.setDate(10,4);h.pinQuality(true);h.teleport(pose.eye[0],pose.eye[2],pose.yaw,pose.pitch,.1);h.camOcclusion(false);
  const c=new h.THREE.PerspectiveCamera(pose.fov,h.camera.aspect,.1,16000);c.position.fromArray(pose.eye);
  c.lookAt(pose.eye[0]+Math.sin(pose.yaw)*100,pose.eye[1]-Math.tan(pose.pitch)*100,pose.eye[2]+Math.cos(pose.yaw)*100);c.updateMatrixWorld(true);h._aerialCam=c;h.camera.copy(c);h.player.group.visible=false;
  return {player:h.pState.pos.toArray(),eye:c.position.toArray(),fov:c.fov};
 },{pose,time});
}

async function settleFrames(page,count=6){
 await page.evaluate(count=>new Promise(resolve=>{let frames=0;const h=__hp,previous=h.scene.onAfterRender;let timer;
  const finish=()=>{clearTimeout(timer);h.scene.onAfterRender=previous;resolve({frames});};
  h.scene.onAfterRender=function(...args){previous?.apply(this,args);if(++frames>=count)finish();};timer=setTimeout(finish,15000);
 }),count);
}

async function traverseStreet(page,kits,saveRow,out){
 const positions=[-600,-450,-300,-150,0,150,300,450,600,450,300,150,0];
 for(const offset of positions){
  const eye=[streetPose.eye[0]+Math.sin(streetPose.yaw)*offset,streetPose.eye[1],streetPose.eye[2]+Math.cos(streetPose.yaw)*offset];
  await setPose(page,{...streetPose,eye},10/24);await sleep(1800);await settleFrames(page,3);
  const snapshot=await pageSnapshot(page),png=path.join(out,'traversal-'+String(offset).replace('-','minus')+'-'+Date.now()+'.png');
  await page.screenshot({path:png,timeout:60000});
  await saveRow({offset,position:eye,camera:snapshot.camera,cells:snapshot.kitsState.cells,residentCells:snapshot.residentCells,residentBuildings:snapshot.residentBuildings,budget:snapshot.budget,queue:snapshot.kitsState.queue,png,sha256:hash(fs.readFileSync(png)),lookDecision:'PENDING-OWNER'});
  if(kits&&snapshot.kitsState.cells.lod0>=10&&offset===0)break;
 }
 await setPose(page,streetPose,10/24);
 if(kits)try{await page.waitForFunction(()=>__hp.gfx?.kits?.cells?.lod0>=10,null,{timeout:45000,polling:1000});}catch{/* A failed coverage gate remains measurable. */}
 await settleFrames(page);
}

function writeContact(out,report){
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const records=[...report.captures,...report.inspectionCaptures,...report.traversal].map(c=>`<figure><figcaption>${escape(report.lane+' '+(c.condition??'street traversal '+c.offset))}; lookDecision: PENDING-OWNER</figcaption><a href="${escape(c.png)}"><img src="${escape(path.basename(c.png))}" alt="${escape(report.lane+' '+(c.condition??'traversal'))}"></a><p>${escape(c.url??report.url??'')}</p><pre>${escape(JSON.stringify({pose:c.pose,camera:c.camera,cells:c.cells,luminanceCeiling:c.luminanceCeiling,observations:c.observations},null,2))}</pre></figure>`).join('\n');
 fs.writeFileSync(path.join(out,'contact.html'),'<!doctype html><meta charset="utf-8"><title>Gate B owner review</title><style>body{font:16px sans-serif;background:#eee;color:#111}img{max-width:100%;height:auto}figure{margin:1em 0;padding:1em;background:white}pre{white-space:pre-wrap}</style><h1>Gate B owner review</h1><p>lookDecision: PENDING-OWNER. Inspect flashes, holes, double signs, alignment and LOD0 to LOD1 transitions; day facade and phone readability; night sign bands, interiors and closing lights. Native still sequences show both street directions and traversal residency. Temporal flashes and transitions remain PENDING-OWNER; these still images cannot approve their absence.</p>'+records+'\n');
}

function reportRows(report){
 const evidence=[path.join(report.out,'result.json')],q=report.requested,common={evidence,lane:report.lane,profile:'T'+q.tier,kits:report.kits,tier:q.tier},first=report.captures[0]?.snapshot?.renderer??report.renderer??{};
 const shots=[...report.captures,...report.inspectionCaptures],snapshots=shots.map(c=>c.snapshot),boundaries=array(report.navigationAudits),allSnapshots=[...snapshots,...report.reloads,...boundaries.map(b=>b.snapshot)];
 const audits=[...shots.map(c=>({...c.snapshot.audit,label:c.condition})),...report.reloads.map((r,i)=>({...r.audit,label:'reload-'+(i+1)})),...boundaries.map(b=>({...b.snapshot.audit,label:b.label}))];
 return [
  {item:1,...common,...first,tier:first.tier??null,profile:first.profile??null,chromeVersion:report.chromeVersion,requested:q,assetFallbacks:report.assetFallbacks},
  {item:2,...common,captures:report.captures,assetFallbacks:report.assetFallbacks},
  {item:3,...common,kits:report.kits,profile:'T'+q.tier,snapshots},
  {item:4,...common,audits,installedBeforeWorld:audits.length>0&&audits.every(a=>a.installedBeforeWorld===true),shaderConsoleErrors:report.consoleErrors.filter(e=>/Shader Error|VALIDATE_STATUS|not compiled/i.test(e.text)),
   programFallbacks:allSnapshots.length?allSnapshots.reduce((n,s)=>n+array(s.programDiagnostics).filter(p=>p.runnable===false).length+array(s.kitsState?.warmErrors).length,0):null,
   legacyFallbacks:allSnapshots.length?Math.max(...allSnapshots.map(s=>s.fallback?.buildings??0)):null},
  {item:5,...common,lookDecision:'PENDING-OWNER',evidence:[path.join(report.out,'contact.html')]},
  {item:6,...common,kits:report.kits,profile:'T'+q.tier,reloads:report.reloads,pageErrors:report.pageErrors,consoleErrors:report.consoleErrors,httpErrors:report.httpErrors,requestfailed:report.requestfailed,
   workerObservations:allSnapshots,browserAudit:report.browserAudit??null,captureError:report.fatal??report.cleanupError??report.quietCleanupError??report.browserAuditError??report.boundaryAuditError??null,
   resourceFailures:report.requestfailed.filter(r=>r.error!=='net::ERR_ABORTED'),glErrors:audits.flatMap(a=>array(a.glErrors)),assetFallbacks:report.assetFallbacks}
 ];
}

export async function captureGateB(options={}){
 const phone=!!options.phone,tier=Number(options.tier??(phone?1:3)),width=Number(options.width??(phone?390:1280)),height=Number(options.height??(phone?844:720)),dpr=Number(options.dpr??(phone?3:1));
 if(![1,3].includes(tier)||![width,height].every(n=>Number.isSafeInteger(n)&&n>0)||!Number.isFinite(dpr)||dpr<=0)throw Error('invalid Gate B tier/viewport/DPR');
 if(process.env.HPW_GPU!=='dgpu'||process.env.HPW_GPU_SLOTS!=='1'||!process.env.HPWORLD_GPU_LOCK_DGPU)throw Error('Gate B requires HPW_GPU_SLOTS=1 gpulock.mjs run --gpu dgpu --');
 const root=path.resolve(options.root??repoRoot),out=path.resolve(options.out??'gateb'),assetRoot=path.resolve(options.assetRoot??root),kits=!!options.kits;
 fs.mkdirSync(out,{recursive:true});
 const report={schema:'hp-xb2chfu-gateb/1',out,lane:(phone?'phone':'pc')+'-'+(kits?'on':'off'),kits,assetRoot,requested:{tier,width,height,dpr,phone},phase:'setup',startedAt:new Date().toISOString(),lookDecision:'PENDING-OWNER',
  captures:[],inspectionCaptures:[],traversal:[],reloads:[],navigationAudits:[],pageErrors:[],consoleErrors:[],httpErrors:[],requestfailed:[],assetFallbacks:[],missing:[],overrides:[],checklistRows:[],pass:false};
 report.assetSourceRoots={checkout:root,exported:assetRoot,policy:'exact checkout file first, then exact exported asset path if absent',served:{}};
 report.sourceHashes=Object.fromEntries(['js/gfx/budget.js','js/gfx/kits/runtime.js','js/gfx/kits/render_consts.js','js/gfx/kits/cache.js'].map(file=>[file,hash(fs.readFileSync(path.join(root,file)))]));
 const snapshotPage=async page=>{const snapshot=await pageSnapshot(page);report.initialBudget??=snapshot.budget;snapshot.budgetMatchesInitial=exact(snapshot.budget.radius,report.initialBudget.radius)&&exact(snapshot.budget.profileBudget,report.initialBudget.profileBudget);snapshot.budgetSourceHashes=report.sourceHashes;return snapshot;};
 const save=()=>{report.checklistRows=reportRows(report);fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');writeContact(out,report);};
 const mimes={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.ogg':'audio/ogg','.mp3':'audio/mpeg','.ktx2':'image/ktx2'};
 const server=http.createServer((req,res)=>{
  let rel;try{rel=decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '')||'index.html';}catch{res.writeHead(400).end();return;}
  if(rel.split('/').includes('..')||rel.includes('\\')||rel.includes('\0')){res.writeHead(403).end();return;}
  try{
   let file=path.join(root,rel),sourceRoot=root;
   if(!fs.existsSync(file)&&/^assets(?:_lite)?\//.test(rel)){file=path.join(assetRoot,rel);sourceRoot=assetRoot;}
   let data=fs.readFileSync(file);
   if(/^assets(?:_lite)?\//.test(rel))report.assetSourceRoots.served[rel]={root:sourceRoot,file};
   if(rel==='js/gfx/kits/runtime.js'){
    const before=hash(data);data=Buffer.from(data.toString()+'\nexport const xb2chGateBSession=()=>session;\n');
    if(!report.overrides.some(o=>o.rel===rel))report.overrides.push({rel,reason:'append-only session inspection export',before,after:hash(data)});
   }
   res.writeHead(200,{'Content-Type':mimes[path.extname(rel)]||'application/octet-stream','Content-Length':data.length,'Cache-Control':'no-store'});res.end(data);
  }catch{if(!report.missing.includes(rel))report.missing.push(rel);res.writeHead(404).end();}
 });
 let browser,page,browserAudit,releaseGpu,quiet,quietEntered=false,timer,progress;
 const previousChromeAudit=process.env.HPW_CHROME_AUDIT;
 const quietLabel=report.lane+' item-6 same-origin reload pair';
 save();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 try{
  quiet=options.quietHelper?await import(pathToFileURL(path.resolve(options.quietHelper)).href):null;
  if(!quiet?.enterQuiet||!quiet?.exitQuiet)throw Error('--quiet-helper must export enterQuiet and exitQuiet');
  releaseGpu=await acquireGpu('XB2cHFU3 Gate B '+report.lane,120000,'dgpu');
  const pw=await import(PW_URL),{chromium}=pw,capture=captureOptions({width,height,dpr,phone,gpu:true});
  const {createBrowserAudit}=await import('./xb5b_accept.mjs');process.env.HPW_CHROME_AUDIT=path.join(out,'chrome-processes.jsonl');
  browserAudit=createBrowserAudit(pw,{onChange:a=>{report.browserAudit=a;fs.writeFileSync(path.join(out,'browser-audit.json'),JSON.stringify(a,null,2)+'\n');save();}});
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,timeout:90000,args:['--no-sandbox','--disable-dev-shm-usage',...capture.rendererArgs,'--hpw-job=XB2cHFU3','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  report.chromeVersion=browser.version();const context=await browser.newContext(capture.context);
  report.contextOptions=capture.context;await context.addInitScript(installPageAudit);
  await context.route('**/*',route=>route.request().url().startsWith(origin)||/^(data|blob):/.test(route.request().url())?route.continue():route.abort());
  page=await context.newPage();page.setDefaultTimeout(90000);
  page.on('pageerror',e=>{report.pageErrors.push({message:e.message,stack:e.stack,url:page.url()});save();});
  page.on('console',m=>{if(m.type()==='error'){report.consoleErrors.push({text:m.text(),location:m.location(),url:page.url()});save();}});
  page.on('requestfailed',r=>{report.requestfailed.push({url:r.url(),status:null,type:r.resourceType(),resourceType:r.resourceType(),error:r.failure()?.errorText??null,phase:report.phase});save();});
  page.on('response',r=>{if(r.status()>=400){report.httpErrors.push({url:r.url(),status:r.status(),type:r.request().resourceType(),resourceType:r.request().resourceType(),phase:report.phase});save();}});
  timer=setTimeout(()=>{report.fatal='Gate B capture watchdog (600000 ms)';report.phase='failed';save();void browser.close();},600000);timer.unref();progress=setInterval(save,15000);progress.unref();
  const qs=new URLSearchParams({qa:'1',quality:'full',qaTier:String(tier),qaProfile:'T'+tier,server:'off',aq:'0',labels:'0',perfstatic:'1',time:'10:00',timefreeze:'1',weather:'clear',date:'2026-10-04',traffic:'off'});if(kits)qs.set('gfx2','kits');
  report.url=origin+'/index.html?'+qs;report.phase='boot';save();await page.goto(report.url,{waitUntil:'domcontentloaded',timeout:180000});await startWorld(page);
  report.renderer=(await snapshotPage(page)).renderer;
  if(software.test(report.renderer.gpu)||!/ANGLE/i.test(report.renderer.gpu)||!/D3D11|Direct3D11/i.test(report.renderer.gpu))throw Error('hardware ANGLE D3D11 renderer rejected: '+report.renderer.gpu);
  await page.addStyleTag({content:'body * { visibility:hidden !important; } canvas { visibility:visible !important; }'});
  report.phase='street traversal';save();await traverseStreet(page,kits,row=>{report.traversal.push(row);save();},out);
  for(const [condition,time]of [['day',10/24],['night',21/24]]){
   report.phase='capture '+condition;save();await setPose(page,streetPose,time);await sleep(2000);await settleFrames(page);
   const snapshot=await snapshotPage(page),png=path.join(out,condition+'.png');await page.screenshot({path:png,timeout:60000});
   const pngBytes=fs.readFileSync(png),sha256=hash(pngBytes);
   const ceiling=tier===3&&condition==='night'&&(kits||options.nearRightRoi)?{...luminanceCeiling(decodePng(pngBytes),options.nearRightRoi),png,sha256}:undefined;
   const settings=await page.evaluate(()=>{const w=__hp.weather.rendered;return {profile:typeof __hp.gfx?.profile==='string'?__hp.gfx.profile:__hp.gfx?.profile?.id??null,tier:__hp.tier,dayNightTime:__hp.dayNight.t,hour:__hp.dayNight.hours,weather:{state:w?.state,cloud:w?.cloud,precipitation:w?.precipitation,humidity:w?.humidity,fog:w?.fog,wind:w?.wind,wetness:w?.wetness},date:__hp.world.trees.getDate(),quality:__hp.pinQuality(),toneMapping:__hp.renderer.toneMapping,exposure:__hp.renderer.toneMappingExposure,outputColorSpace:__hp.renderer.outputColorSpace,shadowMap:{enabled:__hp.renderer.shadowMap.enabled,type:__hp.renderer.shadowMap.type},sceneSamples:__hp.post?.scenePass?.sceneRT?.samples??null};});
   report.captures.push({tier,kits,condition,time,requested:report.requested,png,sha256,url:page.url(),pose:streetPose,settings,snapshot,luminanceCeiling:ceiling,
    observations:{flashes:'PENDING-OWNER',holes:'PENDING-OWNER',doubleSigns:'PENDING-OWNER',alignment:'PENDING-OWNER',lod0ToLod1:'PENDING-OWNER',lookDecision:'PENDING-OWNER'}});save();
   if(tier===3&&kits)fs.writeFileSync(path.join(out,'t3-sign-face-'+condition+'.json'),JSON.stringify({profile:snapshot.renderer.profile,gpu:snapshot.renderer.gpu,...snapshot.signFace},null,2)+'\n');
   const reversePose={...streetPose,yaw:streetPose.yaw+Math.PI};await setPose(page,reversePose,time);await sleep(1200);await settleFrames(page);
   const reversePng=path.join(out,condition+'-opposite.png'),reverseSnapshot=await snapshotPage(page);await page.screenshot({path:reversePng,timeout:60000});
   report.inspectionCaptures.push({condition:condition+' opposite direction',pose:reversePose,png:reversePng,sha256:hash(fs.readFileSync(reversePng)),url:page.url(),snapshot:reverseSnapshot,observations:{lookDecision:'PENDING-OWNER',temporalFlashes:'PENDING-OWNER',lodTransitions:'PENDING-OWNER'}});save();
  }
  report.phase='item 6 quiet entry';save();clearTimeout(timer);quietEntered=true;await quiet.enterQuiet(quietLabel);
  timer=setTimeout(()=>{report.fatal='Gate B reload watchdog (600000 ms)';report.phase='failed';save();void browser.close();},600000);timer.unref();
  for(let i=0;i<2;i++){
   report.phase='reload '+(i+1);save();
   report.navigationAudits.push({label:'before reload '+(i+1),at:new Date().toISOString(),url:page.url(),snapshot:await snapshotPage(page)});save();
   await page.reload({waitUntil:'domcontentloaded',timeout:180000});await startWorld(page);
   // Use one deterministic sparse neighbourhood so production LRU caps can
   // retain the repeat's working set. No radius, budget or deadline is changed.
   if(kits){
    report.reloadTarget??=await page.evaluate(async()=>{
     const {xb2chGateBSession}=await import('/js/gfx/kits/runtime.js'),s=xb2chGateBSession(),{WORLD_BOUNDS}=await import('/js/world.js');
     const candidates=[...s.cells].filter(([key,list])=>key!==s.bootCell&&list[0].rec.cx>WORLD_BOUNDS.minX+31&&list[0].rec.cx<WORLD_BOUNDS.maxX-31&&list[0].rec.cz>WORLD_BOUNDS.minZ+31&&list[0].rec.cz<WORLD_BOUNDS.maxZ-31)
      .map(([cell,list])=>{const rec=list[0].rec;let neighbours=0;for(const e of s.records.values())if(Math.hypot(e.rec.cx-rec.cx,e.rec.cz-rec.cz)<=s.radius[1]+300)neighbours++;return {cell,x:rec.cx,z:rec.cz,neighbours};})
      .sort((a,b)=>a.neighbours-b.neighbours||a.cell.localeCompare(b.cell));return candidates[0]??null;
    });
    if(!report.reloadTarget)throw Error('no native streaming reload target');
    await page.evaluate(target=>{__hp.teleport(target.x,target.z,.9,0,.1);__hp.world.updateFarHide(target.x,target.z);},report.reloadTarget);
    await page.waitForFunction(async cell=>{const {xb2chGateBSession}=await import('/js/gfx/kits/runtime.js');return xb2chGateBSession().loaded.has('lod0:'+cell);},report.reloadTarget.cell,{timeout:90000,polling:1000});
   }
   await settleFrames(page);await sleep(2000);const snapshot=await snapshotPage(page);report.reloads.push({...snapshot,origin,profile:snapshot.renderer.profile,reloadNumber:i+1,url:page.url()});save();
  }
  await quiet.exitQuiet(quietLabel);quietEntered=false;report.phase='complete';
  report.pass=report.captures.length===2&&report.reloads.length===2&&!report.pageErrors.length&&!report.consoleErrors.length&&!report.httpErrors.length&&!report.requestfailed.some(r=>r.error!=='net::ERR_ABORTED')&&report.captures.every(c=>c.tier!==3||!c.kits||c.condition!=='night'||validCeilingProof(c.luminanceCeiling,c));
 }catch(error){report.fatal=String(error.stack||error);report.phase='failed';report.pass=false;}
 finally{
  clearTimeout(timer);clearInterval(progress);
  if(page&&!page.isClosed())try{report.navigationAudits.push({label:'before browser close',at:new Date().toISOString(),url:page.url(),snapshot:await snapshotPage(page)});}catch(error){report.boundaryAuditError=String(error);report.pass=false;}
  try{await browser?.close();}catch(error){report.cleanupError=String(error);report.pass=false;}
  // finish() observes all browser parents after close, including UNKNOWN rows;
  // preserve the audit's verdict and process observations without reclassifying.
  try{if(browserAudit)report.browserAudit=browserAudit.finish();}catch(error){report.browserAuditError=String(error);report.pass=false;}
  if(report.browserAudit?.status!=='PASS'){report.browserAuditError??='one-browser audit '+(report.browserAudit?.status??'unmeasured');report.pass=false;}
  if(previousChromeAudit===undefined)delete process.env.HPW_CHROME_AUDIT;else process.env.HPW_CHROME_AUDIT=previousChromeAudit;
  try{if(quietEntered)await quiet?.exitQuiet(quietLabel);}catch(error){report.quietCleanupError=String(error);report.pass=false;}
  try{releaseGpu?.();}finally{await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});}
  report.finishedAt=new Date().toISOString();save();
 }
 return report;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const args=process.argv.slice(2),arg=(key,fallback)=>args.includes('--'+key)?args[args.indexOf('--'+key)+1]:fallback;
 const roi=arg('near-right-roi',undefined)?.split(',').map(Number),nearRightRoi=roi?.length===4?Object.fromEntries(['x','y','width','height'].map((key,i)=>[key,roi[i]])):undefined;
 const result=await captureGateB({root:arg('root',repoRoot),tier:arg('tier',undefined),phone:args.includes('--phone'),width:arg('width',undefined),height:arg('height',undefined),dpr:arg('dpr',undefined),kits:args.includes('--kits'),assetRoot:arg('asset-root',repoRoot),out:arg('out',undefined),quietHelper:arg('quiet-helper',undefined),nearRightRoi});
 console.log(JSON.stringify({lane:result.lane,phase:result.phase,pass:result.pass,fatal:result.fatal??null,lookDecision:result.lookDecision,evidence:path.join(result.out,'result.json')}));
 if(!result.pass)process.exitCode=1;
}
