/** Golden performance adapter. Image clocks/hooks are deliberately absent here. */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {loadScenes,resolveCamera,conditionToHook} from './golden_lib.mjs';
import {startServer,parseStreetArgs,loadStreetPlans,waitForStreet,STREET_PLANS_PATH} from './golden.mjs';
import {LM} from '../../../js/mapdata.js';
import {groundHeight} from '../../../js/terrain.js';
import {evaluate} from '../../../js/gfx/budget.js';
import {abba,CSV_HEADER,csvRow,validRow,pairedSummary,compareD13,enterSolo} from './perf_gate_lib.mjs';

export const COUNT_KEYS=['callsTotal','callsMain','trisTotal','programsOverBase','gfx2TexMiB','gpuMemMiB'];
export const TIMING_KEYS=['frameMs','cpuFrameMs','cpuRenderMs','gpuMs'];
const finite=v=>typeof v==='number'&&Number.isFinite(v);
export const sha256=b=>createHash('sha256').update(b).digest('hex');
export function loadAllocationCatalog(input,out) {
  if(!input)return null;
  const bytes=typeof input==='string'?fs.readFileSync(input):Buffer.from(JSON.stringify(input)),catalog=JSON.parse(bytes);
  if(catalog.schema!=='hp-xb10-allocation-catalog/1'||typeof catalog.source!=='string'||!catalog.source.trim())throw Error('Invalid explicit allocation catalog');
  const file='allocation_catalog.json',destination=path.join(out,file);fs.mkdirSync(out,{recursive:true});
  if(fs.existsSync(destination)){if(fs.lstatSync(destination).isSymbolicLink()||sha256(fs.readFileSync(destination))!==sha256(bytes))throw Error('Refusing to replace retained allocation catalog');}else fs.writeFileSync(destination,bytes);
  return {...catalog,file,sha256:sha256(bytes)};
}
export function flagsSuffix(flags='') {
  if(!flags)return '';
  const entries=[...new URLSearchParams(flags.replace(/^[?&]/,''))];
  if(entries.length!==1||entries[0][0]!=='gfx2'||!entries[0][1])throw Error('Only one gfx2 parameter is allowed in flags');
  return '&'+new URLSearchParams(entries).toString();
}
export function treeIdentity(root) {
  const sourceHashes={};
  for(const file of ['js/main.js','js/assets.js','js/terrain.js','js/weather.js','js/gfx/stats.js','js/gfx/budget.js','tools/qa/gfx/golden_scenes.json','content/gfx/look.json']) {
    const p=path.join(root,file);sourceHashes[file]=fs.existsSync(p)?sha256(fs.readFileSync(p)):null;
  }
  let commit=null;if(process.env.HPW_QA_SOURCE_ONLY!=='1')try{commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();}catch{const pin=path.join(root,'XB10_BASE');if(fs.existsSync(pin)&&/^[a-f0-9]{40}$/.test(fs.readFileSync(pin,'utf8').trim()))commit=fs.readFileSync(pin,'utf8').trim();}
  const assets=fs.readFileSync(path.join(root,'js/assets.js'),'utf8').match(/ASSETS_SHA\s*=\s*['"]([a-f0-9]{40})/);
  return {commit,assetsSha:assets?.[1]??null,scenesSha256:sourceHashes['tools/qa/gfx/golden_scenes.json'],lookSha256:sourceHashes['content/gfx/look.json'],sourceHashes};
}
export function goldenViews(json,render='pc',selection='all') {
  if(!['pc','phone'].includes(render)||!['all','main-walk-high'].includes(selection))throw Error('Invalid golden render/set');
  const result=[];
  for(const original of json.scenes)for(const cond of (selection==='all'?['main','variant']:['main']))for(const cam of (selection==='all'?['walk','bike','high']:['walk','high'])) {
    const scene=structuredClone(original),c=scene.cameras[cam];
    for(const key of ['yaw','fov'])if(c.renders?.[render]?.[key]!==undefined)c[key]=c.renders[render][key]; // Override before resolution.
    const pose=resolveCamera(scene,cam,LM),ground=groundHeight(pose.eye[0],pose.eye[2]);
    pose.eye[1]+=ground;pose.target[1]+=ground;
    if(![...pose.eye,...pose.target,pose.fov].every(finite))throw Error('Non-finite golden pose');
    result.push({id:`${scene.id}_${cond}_${cam}`,kind:'golden',scene:scene.id,cond,cam,render,pose,ground,conditions:scene.conditions[cond],pins:conditionToHook(scene.conditions[cond])});
  }
  return result;
}

export async function configureSession(page,{profile,targetFps=60,software=false}={}) {
  return page.evaluate(async({profile,targetFps,software})=>{
    const h=__hp,{resolveProfile}=await import('/js/gfx/bench.js'),{budgetFor}=await import('/js/gfx/budget.js');
    if(window.__goldenClock||h.golden||h.perfStatic||window.__xb10NativeClock?.clockFrozen)throw Error('Image clock/hook/perfstatic is forbidden for performance');
    const info=resolveProfile(h,profile);budgetFor(info.profile,{targetFps});
    const pin=h.pinQuality(true);h.gfx.stats.start();h.traffic?.setEnabled?.(true);
    if(software){const rt=h.post?.scenePass?.sceneRT;if(rt?.samples){rt.samples=0;rt.dispose();}}
    return {...info,tier:h.tier,gpu:h.gpu,qualityPin:pin,softwareOverrides:software?{msaa:0}:null};
  },{profile,targetFps,software});
}
export async function applyGoldenCell(page,cell,{hide=null,side='B'}={}) {
  return page.evaluate(async({cell,hide,side})=>{
    const h=__hp,{WEATHER_WET_U}=await import('/js/weather.js');
    window.__xb10CellRelease?.();h.aerialOff();h.camOcclusion(false);
    const expected=cell.pins;h.setTime(expected.time);
    if(h.weather.force(expected.weather,true)===false)throw Error('Weather force rejected');
    h.world.trees.setDate(expected.date.month,expected.date.day);
    const writer=h.weather.update;
    // Weather is the writer. Override wetness only after it has produced this frame.
    h.weather.update=function(...args){const w=writer.apply(this,args);if(expected.wetness!==null){WEATHER_WET_U.value=expected.wetness;if(w)w.wetness=expected.wetness;}return w;};
    h.weather.update();h.traffic?.setEnabled?.(true);
    const {eye,target,fov}=cell.pose;
    if(h.teleport(eye[0],eye[2],0,.05,.1)===false)throw Error('Teleport rejected');
    const aim=()=>{h.camera.position.set(...eye);h.camera.lookAt(...target);h.camera.fov=fov;h.camera.updateProjectionMatrix();h.camera.updateMatrixWorld(true);};
    aim();const off=h.hooks.on('camera',aim);
    window.__xb10CellRelease=()=>{off();h.weather.update=writer;};
    window.__xb10Cell={...cell,qualityPin:h.pinQuality(true),dynamics:{traffic:true,npc:true,seed:314159,paused:false},appliedAt:performance.now()};
    if(hide){const {tagRoots,hideSys}=await import('/js/gfx/subsys.js');tagRoots(h.scene,h);hideSys(h.scene,hide,side==='B');}
    h.player.group.visible=false;
  },{cell,hide,side});
}
export async function readPins(page) {
  return page.evaluate(async()=>{
    const h=__hp,{WEATHER_WET_U}=await import('/js/weather.js'),c=window.__xb10Cell;
    return {expected:c?.pins,time:h.dayNight.t,date:h.world.trees.getDate(),weather:h.weather.rendered?.state??null,wetness:WEATHER_WET_U.value,renderedWetness:h.weather.rendered?.wetness??null,
      camera:{eye:h.camera.position.toArray(),direction:h.camera.getWorldDirection(new h.THREE.Vector3()).toArray(),fov:h.camera.fov},qualityPin:c?.qualityPin,dynamics:c?.dynamics,trafficStats:h.traffic?.stats?.()??null,npcStats:h.npc4?.stats?.()??null,readAt:performance.now(),imageClock:!!window.__goldenClock,perfStatic:!!h.perfStatic,clockFrozen:!!window.__xb10NativeClock?.clockFrozen,
      query:Object.fromEntries(['gfx2','qaProfile','qaTier','traffic','aq','cityx','perfstatic'].map(k=>[k,new URLSearchParams(location.search).get(k)]))};
  });
}
export function pinIssues(pins,cell) {
  const issues=[],p=cell.pins;
  if(!p||!finite(p.time)||!finite(p.date?.month)||!finite(p.date?.day)||typeof p.weather!=='string')return ['invalid expected pins'];
  if(!finite(pins?.time)||Math.abs(pins.time-p.time)>1e-9)issues.push('time pin mismatch');
  if(pins?.date?.month!==p.date.month||pins?.date?.day!==p.date.day)issues.push('date pin mismatch');
  if(pins?.weather!==p.weather)issues.push('weather pin mismatch');
  if(p.wetness!==null&&(!finite(pins?.wetness)||Math.abs(pins.wetness-p.wetness)>1e-8||!finite(pins?.renderedWetness)||Math.abs(pins.renderedWetness-p.wetness)>1e-8))issues.push('wetness pin mismatch');
  if(!Array.isArray(pins?.camera?.eye)||pins.camera.eye.length!==3||!pins.camera.eye.every((v,i)=>finite(v)&&Math.abs(v-cell.pose.eye[i])<1e-5)||pins.camera.fov!==cell.pose.fov)issues.push('camera pin mismatch');
  const vector=cell.pose.target.map((v,i)=>v-cell.pose.eye[i]),length=Math.hypot(...vector);
  if(!Array.isArray(pins?.camera?.direction)||pins.camera.direction.length!==3||!pins.camera.direction.every((v,i)=>finite(v)&&Math.abs(v-vector[i]/length)<1e-5))issues.push('camera target pin mismatch');
  if(!pins?.qualityPin?.pinned)issues.push('quality pin missing');
  if(pins?.imageClock||pins?.perfStatic||pins?.clockFrozen||pins?.dynamics?.paused!==false||pins?.dynamics?.traffic!==true||pins?.dynamics?.npc!==true||pins?.dynamics?.seed!==314159)issues.push('dynamics/clock mismatch');
  return issues;
}

// Metadata only: null dimensions stay unknown, and no allocation is inferred
// from a released canvas, texture name, URL or material reference.
export function describeUnknownTexture(texture,reference=null) {
  const read=(o,k)=>{try{return o?.[k]??null;}catch{return null;}},text=v=>typeof v==='string'&&v.length?v:null;
  const source=read(texture,'source'),image=read(texture,'image')??read(source,'data'),data=read(texture,'userData');
  const dimension=k=>{const v=read(image,k)??read(data,k);return typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;};
  return {uuid:text(read(texture,'uuid')),name:text(read(texture,'name')),reference,rawBytes:0,
    width:dimension('width'),height:dimension('height'),depth:dimension('depth'),
    sourceUuid:text(read(source,'uuid')),sourceLabel:text(read(image,'currentSrc'))??text(read(image,'src'))??text(read(data,'sourceLabel'))??text(read(data,'source'))??text(read(texture,'name')),
    imageType:text(read(read(image,'constructor'),'name')),format:read(texture,'format'),type:read(texture,'type'),gfx2:read(data,'gfx2')===true};
}
// Browser function kept self-contained so CLI regression tests can use a mocked launcher.
export async function collectWindow(page,{frames=60,deadlineMs=1200000,cooperativeYield=false}={}) {
  return page.evaluate(async function collectWindowInPage({frames,deadlineMs,describeSource,cooperativeYield}) {
    const h=__hp,s=h.gfx.stats,start=performance.now();let completed=0,off=()=>{},timer;
    const pause=()=>cooperativeYield&&globalThis.scheduler?.yield?globalThis.scheduler.yield():new Promise(r=>setTimeout(r,0));
    const tick=setInterval(()=>s.bytes(),25);
    try{
      await new Promise((resolve,reject)=>{timer=setTimeout(()=>{off();reject(Error('Completed rendered-frame deadline exceeded'));},deadlineMs);off=h.hooks.on('rendered',()=>{if(++completed>=frames){off();clearTimeout(timer);resolve();}});});
      // Use a single cutoff; subsequent memory work must not extend the frame window backwards.
      const elapsedMs=performance.now()-start,w=s.window(elapsedMs);let bytes=s.bytes();
      const until=performance.now()+90000;
      while(bytes.pending||!Number.isFinite(bytes.measuredAt)){
        if(performance.now()>=until)throw Error('Cooperative bytes scan deadline exceeded');
        await pause();bytes=s.bytes();
      }
      const bytesAtWindowCutoff=Object.fromEntries(['texMiB','geoMiB','rtMiB','gfx2TexMiB','measuredAt','pending'].map(k=>[k,w[k]]));
      Object.assign(w,bytes); // The raw count window includes the completed memory scan.
      // Bounded, cooperative audit of compressed array allocations; raw bytes stay intact.
      const {textureBytes}=await import('/js/gfx/stats.js');
      const describe=(0,eval)('('+describeSource+')');
      const seen=new Set(),stack=[{value:h.scene,reference:'scene'},{value:h.post?.composer?.readBuffer,reference:'post.composer.readBuffer'},{value:h.post?.composer?.writeBuffer,reference:'post.composer.writeBuffer'},{value:h.post?.scenePass,reference:'post.scenePass'}],compressedArrayTextures=[],unknownTextureIds=[],unknownTextureDetails=[];
      let steps=0;while(stack.length){
        if(performance.now()>=until)throw Error('Texture audit deadline exceeded');
        const {value:o,reference}=stack.pop();if(!o||typeof o!=='object'||seen.has(o))continue;seen.add(o);
        if(o.isTexture){const rawBytes=textureBytes(o);if(!rawBytes){unknownTextureIds.push(o.uuid);unknownTextureDetails.push(describe(o,reference));}if(o.isCompressedArrayTexture)compressedArrayTextures.push({uuid:o.uuid,name:o.name,reference,width:o.image?.width,height:o.image?.height,depth:o.image?.depth,rawBytes,mipBytes:(o.mipmaps||[]).map(m=>m.data?.byteLength??0),gfx2:!!o.userData?.gfx2});continue;}
        if(o.isWebGLRenderTarget||o.isRenderTarget)continue;
        if(o.isBufferGeometry||o.isBufferAttribute||ArrayBuffer.isView(o)||o instanceof ArrayBuffer)continue;
        const push=(value,key)=>{if(value&&typeof value==='object')stack.push({value,reference:reference+key});};
        if(o.isObject3D){const label=o.name?'('+o.name+')':'';for(const k of ['children','material','background','environment'])push(o[k],label+'.'+k);push(o.skeleton?.boneTexture,label+'.skeleton.boneTexture');push(o.shadow?.map,label+'.shadow.map');push(o.shadow?.mapPass,label+'.shadow.mapPass');}
        else if(Array.isArray(o))o.forEach((value,i)=>push(value,'['+i+']'));
        else for(const k in o)if(!['parent','renderer','scene','camera','userData'].includes(k))push(o[k],'.'+k);
        if(++steps%64===0)await pause();
      }
      const {resolveProfile}=await import('/js/gfx/bench.js');
      unknownTextureDetails.sort((a,b)=>String(a.uuid).localeCompare(String(b.uuid)));unknownTextureIds.sort();
      return {w,bytes,completed,elapsedMs,tier:h.tier,gpu:h.gpu,...resolveProfile(h,new URLSearchParams(location.search).get('qaProfile')),memoryAudit:{bytesAtWindowCutoff,compressedArrayTextures,unknownTextureIds,unknownTextureDetails,unknownTextures:bytes.unknownTextures,unknownTextureCountMatches:unknownTextureDetails.length===bytes.unknownTextures},programs:h.renderer.info.programs?.length??null};
    }finally{off();clearTimeout(timer);clearInterval(tick);}
  },{frames,deadlineMs,cooperativeYield,describeSource:describeUnknownTexture.toString()});
}
const nonempty=v=>typeof v==='string'&&v.trim().length>0;
const usableUuid=v=>nonempty(v)&&!/^0+(?:-0+)*$/.test(v.trim());
function catalogAllocationsMatch(alloc,memoryAudit,unknownCount) {
  if(!Array.isArray(alloc))return false;
  // A name/reference selector is preferred for released images such as tree
  // leaves. Keep meaningful UUID selectors for older measured-run catalogs.
  const selectors=new Set();
  for(const a of alloc){
    if(!a||!finite(a.rawBytes)||a.rawBytes<0||!finite(a.bytes)||a.bytes<=0||!['texture','geometry','renderTarget'].includes(a.kind))return false;
    if(['name','reference','uuid'].some(k=>a[k]!==undefined&&!nonempty(a[k]))||a.uuid!==undefined&&!usableUuid(a.uuid))return false;
    const key=a.reference?['reference',a.reference]:a.name?['name',a.name]:a.uuid?['uuid',a.uuid]:null;
    if(!key)return false;
    const encoded=JSON.stringify([a.kind,...key]);if(selectors.has(encoded))return false;selectors.add(encoded);
  }
  const ids=memoryAudit.unknownTextureIds||[],details=memoryAudit.unknownTextureDetails;
  const unknown=Array.isArray(details)?details:ids.map(uuid=>({uuid,rawBytes:0}));
  if(unknown.length!==unknownCount||memoryAudit.unknownTextureCountMatches===false)return false;
  if(Array.isArray(details)&&memoryAudit.unknownTextureIds&&JSON.stringify(details.map(t=>t?.uuid).sort())!==JSON.stringify(ids.slice().sort()))return false;
  if(unknown.some(t=>!t||t.rawBytes!==0))return false;
  const textures=unknown.slice();
  for(const t of memoryAudit.compressedArrayTextures||[]){
    if(!t||!finite(t.rawBytes)||t.rawBytes<0)return false;
    // An unreadable compressed array occurs in both audits. Merge only that
    // overlap; two distinct textures sharing a placeholder UUID stay distinct.
    const overlap=unknown.filter(u=>t.reference?u.reference===t.reference:usableUuid(t.uuid)&&u.uuid===t.uuid);
    if(overlap.length>1)return false;
    if(overlap.length){if(t.rawBytes!==0||t.name!==undefined&&overlap[0].name!==t.name)return false;}
    else textures.push(t);
  }
  const matches=(a,t)=>a.kind==='texture'&&['name','reference','uuid'].every(k=>a[k]===undefined||a[k]===t[k]);
  // Every selector must be unambiguous in the observed uncertain textures.
  // Extra legacy UUID allocations can still describe explicit full residency.
  for(const a of alloc){const found=textures.filter(t=>matches(a,t));if(found.length>1||(a.name||a.reference)&&found.length!==1)return false;}
  return textures.every(t=>{
    const found=alloc.filter(a=>matches(a,t));
    return found.length===1&&found[0].rawBytes===t.rawBytes&&(typeof t.gfx2!=='boolean'||!!found[0].gfx2===t.gfx2);
  });
}
export function evaluateWindow(profile,window,bytes,baseline,{software=false,targetFps=60,memoryAudit={},catalog=null,profileSource}={}) {
  const raw={...window},corrected={...window,...bytes,programsBase:baseline?.programs},sources={counts:'__hp.gfx.stats.window p95, all passes',memory:'cooperative stats.bytes estimate',baseline:baseline?.source??'same-profile gfx2=0'};
  let measured=bytes?.pending===false&&finite(bytes?.measuredAt)&&bytes.measuredAt>0&&['texMiB','geoMiB','rtMiB','gfx2TexMiB'].every(k=>finite(bytes?.[k])&&bytes[k]>=0)&&bytes.texMiB+bytes.geoMiB+bytes.rtMiB>0;
  const uncertain=(bytes?.unknownTextures??1)>0||(memoryAudit.compressedArrayTextures?.length??0)>0||memoryAudit.fullAssetsRequired&&memoryAudit.assetFallback?.count>0;
  if(uncertain){
    // A catalog must explicitly account for EVERY uncertain allocation and identify its source.
    const alloc=catalog?.allocations;
    const accounted=catalog?.schema==='hp-xb10-allocation-catalog/1'&&catalogAllocationsMatch(alloc,memoryAudit,bytes?.unknownTextures??0)&&nonempty(catalog.source)&&catalog.unknownTexturesAccounted===(bytes?.unknownTextures??0)&&(!(memoryAudit.fullAssetsRequired&&memoryAudit.assetFallback?.count>0)||catalog.fullResidency===true&&catalog.assetsSha===memoryAudit.assetsSha&&alloc.length>0)&&['texMiB','geoMiB','rtMiB','gfx2TexMiB'].every(k=>finite(catalog[k])&&catalog[k]>=0)&&['texMiB','geoMiB','rtMiB','gfx2TexMiB'].every(k=>{
      const delta=alloc.filter(a=>k==='gfx2TexMiB'?a.kind==='texture'&&a.gfx2:a.kind===({texMiB:'texture',geoMiB:'geometry',rtMiB:'renderTarget'})[k]).reduce((n,a)=>n+a.bytes-a.rawBytes,0)/1048576;return Math.abs(catalog[k]-(bytes[k]+delta))<1e-6;
    });
    if(accounted){for(const k of ['texMiB','geoMiB','rtMiB','gfx2TexMiB'])corrected[k]=catalog[k];sources.memory=catalog.source;}else measured=false;
  }
  if(!measured)for(const k of ['texMiB','geoMiB','rtMiB','gfx2TexMiB'])corrected[k]=null;
  if(!finite(baseline?.programs)||baseline?.profile&&baseline.profile!==profile)corrected.programsBase=null;
  const evaluation=evaluate(profile,corrected,{targetFps,profileSource});
  const rows=evaluation.rows.map(row=>({...row,status:row.limit==null?'N/A':software&&TIMING_KEYS.includes(row.key)?'UNMEASURED-BOX':row.ok===null?'UNMEASURED':row.ok?'PASS':'FAIL'}));
  return {raw,corrected,rawBytes:bytes,memoryAudit,catalog,sources,evaluation,rows,countMeasured:COUNT_KEYS.every(key=>{const r=rows.find(r=>r.key===key);return !!r&&(r.limit===null||r.value!==null);}),countPass:COUNT_KEYS.every(key=>{const r=rows.find(r=>r.key===key);return !!r&&['PASS','N/A'].includes(r.status);}),complete:window.n>=60&&rows.every(r=>['PASS','N/A'].includes(r.status)),
    frameProxy:{label:'vsync-off frame proxy; not GPU time',value:window.frameP95??null,limit:16.7,status:software?'UNMEASURED-BOX':finite(window.frameP95)?window.frameP95<=16.7?'PASS':'FAIL':'UNMEASURED'}};
}

export async function runGoldenPerf(argv=process.argv.slice(2)) {
  const {streetReadyMs,streetPlans}=parseStreetArgs(argv); // --street-ready-ms / --street-plans
  const has=k=>argv.includes('--'+k),arg=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1];},args=k=>argv.flatMap((v,i)=>v==='--'+k?[argv[i+1]]:[]);
  const software=has('software'),pairs=+arg('pairs','5'),tier=+arg('tier','2'),profile=arg('profile',null),targetFps=+arg('targetFps','60'),selection=arg('golden-set','all'),oledCare=arg('oled-care','unknown');
  if(!Number.isInteger(pairs)||pairs<(software?1:5))throw Error('--pairs must be >=5 (>=1 for software smoke)');
  if(![0,1,2,3].includes(tier)||![60,120].includes(targetFps)||!['off','unknown'].includes(oledCare))throw Error('Invalid tier, targetFps or oled-care');
  if(process.env.HPW_QA_EXTRA)throw Error('Remove inherited HPW_QA_EXTRA before golden performance');
  const flags={A:flagsSuffix(arg('flags-a','')).slice(1),B:flagsSuffix(arg('flags-b','')).slice(1)};
  const roots={A:path.resolve(arg('a-root','.')),B:path.resolve(arg('b-root','.'))},out=path.resolve(arg('out','/work/evidence/xb10a/perf'));
  fs.mkdirSync(out,{recursive:true});
  const catalog=loadAllocationCatalog(arg('catalog',null),out);
  const phones=JSON.parse(fs.readFileSync(new URL('./phone_profiles.json',import.meta.url))),phoneId=arg('phone',null),phone=phoneId?phones[phoneId]:null;
  if(phoneId&&!phone)throw Error('Unknown phone profile');
  if(phone?.method==='device-lan'){fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify({method:'device-lan',phone:phoneId,url:phone.url,oledCare,note:phone.note},null,2));console.log(phone.url);return;}
  const vp=args('viewport');if(!vp.length)vp.push(phone?`${phone.viewport.width}x${phone.viewport.height}`:software?'640x360':'1280x720');
  const viewports=vp.map(s=>{const m=/^(\d+)x(\d+)$/.exec(s);if(!m||!+m[1]||!+m[2])throw Error('viewport must be WxH');return {width:+m[1],height:+m[2]};});
  const json=await loadScenes(path.join(roots.A,'tools/qa/gfx/golden_scenes.json'));let views=goldenViews(json,phone?'phone':'pc',selection);
  if(has('limit')){const limit=+arg('limit');if(!Number.isInteger(limit)||limit<1)throw Error('Invalid limit');views=views.slice(0,limit);}
  const rows=[],records=[],baselines=new Map(),servers={},identities=Object.fromEntries(Object.entries(roots).map(([s,r])=>[s,treeIdentity(r)])),hide=arg('hide-sys',null);
  const summary={schema:5,software,method:phone?'emulation':software?'software':'host',phone:phoneId,oledCare,viewport:vp,tier,profile,targetFps,pairs,order:abba(pairs),rows:0,framesPerView:60,errors:[],timingVerdict:null,renderSideDelta:hide?{subsystem:hide,label:'render-side delta; simulation CPU stays'}:null};
  const csv=path.join(out,'perf.csv');fs.writeFileSync(csv,CSV_HEADER+'\n');
  const sidecar={schema:'hp-xb10-windows/1',phase:hide?'render-side delta':'abba',software,method:summary.method,selection,flags,identities,pairs,order:abba(pairs),framesPerView:60,minSettleMs:1800,streetReadyMs,streetPlans,sessions:[],records,errors:summary.errors};
  const save=()=>{summary.rows=rows.length;fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify({...summary,...pairedSummary(rows)},null,2));sidecar.servers=Object.fromEntries(Object.entries(servers).map(([s,v])=>[s,{port:v.port,assetFallback:v.assetFallback,notFound:v.notFound}]));fs.writeFileSync(path.join(out,'windows.json'),JSON.stringify(sidecar,null,2));};
  const {openGame}=await import('../launch.mjs');
  const bakedPlans={},streetWait=flag=>({timeoutMs:streetReadyMs,enabled:!!flag&&new URLSearchParams(flag).get('gfx2')!=='0',injected:!!streetPlans});
  function failedCell(run,viewport,cell,error,streetReady){
    const record={...run,cell:cell.id,viewport:`${viewport.width}x${viewport.height}`,status:'FAILED',streetReady:streetReady??{status:'FAILED',error:String(error)},errors:[String(error)],error:String(error)};records.push(record);
    const row={schema:5,phase:sidecar.phase,...run,TIER:tier,profile,viewport:record.viewport,view:cell.id,targetFps,valid:false,errors:1};rows.push(row);fs.appendFileSync(csv,csvRow(row)+'\n');save();
  }
  async function launch(side,viewport,overrideFlags=flags[side]) {
    console.log(`Boot ${side} ${viewport.width}x${viewport.height}; flags=${overrideFlags||'(empty)'}; software=${software}`);
    const extra=`&qaTier=${tier}&time=10&timefreeze=1&weather=clear&traffic=on&aq=0&cityx=1&assetsrc=local${profile?'&qaProfile='+profile:''}${bakedPlans[side]&&streetWait(overrideFlags).enabled?'&streetplans='+STREET_PLANS_PATH:''}${flagsSuffix(overrideFlags)}`;
    const session={side,viewport,flags:overrideFlags};sidecar.sessions.push(session);
    let g,ownedPage;try{
      g=await openGame({port:servers[side].port,quality:null,software,viewport,mobile:!!phone,deviceScaleFactor:phone?.deviceScaleFactor??1,start:false,pin:false,blockServiceWorkers:true,seed:314159,
        chromeArgs:['--no-sandbox','--disable-dev-shm-usage',...(software?[]:['--disable-gpu-vsync','--disable-frame-rate-limit'])],extra,
        beforeNavigate:async page=>{ownedPage=page;if(phone){const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:phone.cpuThrottle});}await page.evaluate(()=>{}).catch(()=>{});}});
      if(!g.hpReadyMs)throw Error(`${side}: game not ready`);await enterSolo(g.pg);const device=await configureSession(g.pg,{profile,targetFps,software});if(!software&&(!device.gpu||/unknown/i.test(device.gpu)||!validRow(device.gpu)))throw Error('Hardware golden run requires an identified hardware GPU');session.streetReady=await waitForStreet(g.pg,streetWait(overrideFlags));g.streetReady=session.streetReady;save();if(session.streetReady.status==='FAILED')throw Error(session.streetReady.error);return g;
    }catch(e){session.status='FAILED';session.error=String(e);if(g)await g.close();else if(ownedPage)await ownedPage.context().browser()?.close();for(const cell of views)failedCell({run:'boot',side},viewport,cell,e,session.streetReady);throw e;}
  }
  async function measure(g,run,viewport,{baselineOnly=false}={}) {
    for(const cell of views){
      const viewportKey=`${viewport.width}x${viewport.height}`,key=`${run.run}|${run.side}|${viewportKey}|${cell.id}`,baselineKey=`${sha256(JSON.stringify(identities[run.side].sourceHashes))}|${viewportKey}|${cell.id}`,record={key,...run,cell:cell.id,conditions:cell.conditions,pose:cell.pose,expectedPins:cell.pins,viewport:viewportKey,requestedProfile:profile,targetFps,flags:baselineOnly?'gfx2=0':flags[run.side],identity:identities[run.side],errors:[]};
      record.catalog=catalog;records.push(record);save();const errorsBefore=g.errors.length;
      try{
        await applyGoldenCell(g.pg,cell,{hide,side:run.side});record.streetReady=await waitForStreet(g.pg,streetWait(record.flags));if(record.streetReady.status==='FAILED')throw Error(record.streetReady.error);await g.pg.waitForTimeout(1800);record.settleMs=1800;
        const m=await collectWindow(g.pg),pins=await readPins(g.pg);m.memoryAudit={...m.memoryAudit,assetFallback:servers[run.side].assetFallback,fullAssetsRequired:tier>=2,assetsSha:record.identity.assetsSha};Object.assign(record,{window:m.w,bytes:m.bytes,pins,profile:m.profile,profileSource:m.profileSource,tier:m.tier,gpu:m.gpu,completed:m.completed,elapsedMs:m.elapsedMs,memoryAudit:m.memoryAudit});
        record.errors.push(...pinIssues(pins,cell));
        if(m.profile!==profile&&profile)record.errors.push('profile mismatch');
        if(m.tier!==tier)record.errors.push('tier mismatch');
        if(m.w.n<60||m.completed<60)record.errors.push('Fewer than 60 completed rendered frames');
        if(record.errors.length)throw Error(record.errors.join('; '));
        const flag=new URLSearchParams(record.flags).get('gfx2');
        if(flag==='0'||!record.flags){const b={programs:m.w.programs,profile:m.profile,flags:record.flags,key,source:'same-profile flag-off completed window',identity:record.identity};baselines.set(baselineKey,b);}
        record.baseline=baselines.get(baselineKey)??null;
        const checked=evaluateWindow(m.profile,m.w,m.bytes,record.baseline,{software,targetFps,memoryAudit:m.memoryAudit,catalog,profileSource:m.profileSource});Object.assign(record,{evaluation:checked.evaluation,rows:checked.rows,correctedWindow:checked.corrected,estimateSources:checked.sources,frameProxy:checked.frameProxy});
        if(baselineOnly){record.baselineOnly=true;save();continue;}
        const w=m.w,b=m.bytes,row={schema:5,phase:hide?'render-side delta':'abba',...run,GPU:m.gpu,TIER:m.tier,profile:m.profile,profileSource:m.profileSource,renderScale:w.renderScale,viewport:viewportKey,view:cell.id,targetFps,valid:validRow(m.gpu,software),frame_p50:w.frameP50,frame_p95:w.frameP95,frame_p99:w.frameP99,frame_min:w.frameMin,cpu_frame_p50:w.cpuFrameP50,cpu_frame_p95:w.cpuFrameP95,cpu_render_p95:w.cpuRenderP95,gpu_p50:w.gpuP50,gpu_p95:w.gpuP95,calls_main:w.callsP95.main,calls_shadow:w.callsP95.shadow,calls_post:w.callsP95.post,calls_total:w.callsP95.total,tris_main:w.trisP95.main,tris_shadow:w.trisP95.shadow,tris_post:w.trisP95.post,tris_total:w.trisP95.total,programs:w.programs,tex_MiB:b.texMiB,geo_MiB:b.geoMiB,rt_MiB:b.rtMiB,host_stalls:w.hostStalls,errors:g.errors.length-errorsBefore};
        record.errors.push(...g.errors.slice(errorsBefore));rows.push(row);fs.appendFileSync(csv,csvRow(row)+'\n');save();console.log(`${run.side} ${run.run} ${cell.id}: ${m.w.n} frames; countMeasured=${checked.countMeasured}; timing=${software?'UNMEASURED-BOX':w.gpuP95===null?'UNMEASURED':'recorded'}`);
      }catch(error){record.status='FAILED';record.error=String(error.stack||error);if(!baselineOnly){const row={schema:5,phase:sidecar.phase,...run,TIER:tier,profile,viewport:viewportKey,view:cell.id,targetFps,valid:false,errors:1};rows.push(row);fs.appendFileSync(csv,csvRow(row)+'\n');}save();throw error;}
    }
  }
  try{
    if(streetPlans)for(const [side,root]of Object.entries(roots))if(streetWait(flags[side]).enabled){try{bakedPlans[side]=await loadStreetPlans(streetPlans,root,[profile??(phone?'T2M':['T0','T1','T2','T3'][tier])],identities[side]);}catch(error){for(const viewport of viewports)for(const cell of views)failedCell({run:'plans',side},viewport,cell,error);throw error;}}
    sidecar.planManifests=Object.fromEntries(Object.entries(bakedPlans).map(([side,p])=>[side,{dir:p.dir,manifestSha256:p.manifestSha256}]));
    for(const [side,root]of Object.entries(roots)){const server=await startServer(root,side==='A'?18270:18271,{env:software?'box':'host',streetPlans:bakedPlans[side]});servers[side]={...server,port:side==='A'?18270:18271};}save();
    if(!software)console.log('Nhắc chủ dự án tắt OLED Care trước lượt dài và bật lại sau lượt.');
    for(const viewport of viewports){
      for(const side of ['A','B'])if(flags[side]&&new URLSearchParams(flags[side]).get('gfx2')!=='0'&&(side==='A'||JSON.stringify(identities.A.sourceHashes)!==JSON.stringify(identities.B.sourceHashes))){const g=await launch(side,viewport,'gfx2=0');try{await measure(g,{run:'baseline',side},viewport,{baselineOnly:true});}finally{summary.errors.push(...g.errors);await g.close();}}
      if(software){summary.execution='software grouped AA/BB (two boots); no timing verdict';for(const side of ['A','B']){const g=await launch(side,viewport);try{for(const run of abba(pairs).filter(r=>r.side===side))await measure(g,run,viewport);}finally{summary.errors.push(...g.errors);await g.close();}}}
      else for(const run of abba(pairs)){const g=await launch(run.side,viewport);try{await measure(g,run,viewport);}finally{summary.errors.push(...g.errors);await g.close();}}
    }
    if(has('compare-d13'))fs.writeFileSync(path.join(out,'d13_ratios.json'),JSON.stringify(compareD13(rows,fs.readFileSync(arg('compare-d13'),'utf8'),tier),null,2));
    save();console.log(JSON.stringify({rows:rows.length,invalidRows:rows.filter(r=>!r.valid).length,timingVerdict:null,windows:'windows.json'}));
  }catch(error){summary.fatal=String(error.stack||error);save();throw error;}
  finally{for(const server of Object.values(servers))await server.close();save();}
}
