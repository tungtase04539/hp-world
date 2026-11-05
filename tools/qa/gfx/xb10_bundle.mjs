#!/usr/bin/env node
/** Read-only evidence validation. Integrity, technical completion and owner approval differ. */
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {conditionToHook} from './golden_lib.mjs';
import {decodePng,pixelStats} from './png.mjs';
import {CSV_HEADER,parseCSV} from './perf_gate_lib.mjs';
import {evaluateWindow,COUNT_KEYS,TIMING_KEYS,pinIssues} from './xb10_perf_golden.mjs';
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v),commit=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v);
const sha=b=>createHash('sha256').update(b).digest('hex');
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const fields=['commit','assetsSha','scenesSha256','lookSha256'];
const sameCandidate=(a,b)=>!!a&&!!b&&fields.every(k=>a[k]===b[k]);
const identity=c=>!!c&&commit(c.commit)&&commit(c.assetsSha)&&digest(c.scenesSha256)&&digest(c.lookSha256);
const software=g=>!g||/SwiftShader|llvmpipe|software|Basic Render|Mesa OffScreen|unknown/i.test(g);
const profileTier={T3:3,T2:2,T2M:1,T1:1,T0:0};
const cells=()=>Array.from({length:8},(_,i)=>['main','variant'].flatMap(c=>['walk','bike','high'].map(v=>`C${i+1}_${c}_${v}`))).flat();
const stable=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const samePose=(a,b)=>!!a&&!!b&&['eye','target'].every(k=>Array.isArray(a[k])&&Array.isArray(b[k])&&a[k].length===3&&b[k].length===3&&a[k].every((v,i)=>finite(v)&&finite(b[k][i])&&Math.abs(v-b[k][i])<1e-5))&&finite(a.fov)&&finite(b.fov)&&Math.abs(a.fov-b.fov)<1e-8;
function safeRelative(p) {
  return typeof p==='string'&&p.length>0&&!path.isAbsolute(p)&&!/^([a-z]:|\/)/i.test(p)&&!/[\\\0]/.test(p)&&p.split('/').every(s=>s&&s!=='.'&&s!=='..'&&s!=='.git');
}
function state() {
  const issues=[],rows=[];
  return {issues,rows,bad:(code,detail)=>issues.push({code,detail,severity:'integrity'}),technical:(id,status,detail={})=>rows.push({id,status,...detail}),finish(requireComplete=false){
    const complete=!issues.length&&rows.length>0&&rows.filter(r=>r.gating!==false).every(r=>['PASS','N/A'].includes(r.status));
    if(requireComplete&&!complete)issues.push({code:'incomplete',detail:'Applicable technical gates are not all measured and passing',severity:'integrity'});
    return {valid:!issues.length,complete,issues,rows};
  }};
}
export function validateBundle(bundle,options={}) {
  const s=state(),{root=process.cwd(),candidate,requireComplete=false}=options;
  let realRoot;try{realRoot=fs.realpathSync(root);}catch{s.bad('root','Missing raw bundle directory');return s.finish(requireComplete);}
  if(bundle?.schema!=='hp-xb10-bundle/1'||![1,2].includes(bundle?.round))s.bad('schema','Expected hp-xb10-bundle/1 round 1 or 2');
  if(!identity(bundle?.candidate))s.bad('candidate','Invalid candidate identity');
  if(candidate&&!sameCandidate(bundle?.candidate,candidate))s.bad('stale-candidate','Expected candidate does not match bundle');
  if(!bundle||typeof bundle!=='object')return s.finish(requireComplete);
  const inventory=new Map(),cache=new Map();
  function resolve(rel) {
    if(!safeRelative(rel))throw Error('Unsafe relative path: '+rel);
    let file=realRoot;
    for(const part of rel.split('/')){file=path.join(file,part);if(fs.lstatSync(file).isSymbolicLink())throw Error('Symlink evidence: '+rel);}
    const actual=fs.realpathSync(file);if(!actual.startsWith(realRoot+path.sep)||!fs.statSync(actual).isFile())throw Error('Evidence escapes root or is not a regular file: '+rel);
    return actual;
  }
  for(const f of Array.isArray(bundle.files)?bundle.files:[]) {
    if(inventory.has(f?.path)){s.bad('duplicate-file',f.path);continue;}
    inventory.set(f?.path,f);
    try{if(!digest(f.sha256))throw Error('Missing SHA256');const b=fs.readFileSync(resolve(f.path));if(sha(b)!==f.sha256)throw Error('SHA256 mismatch');cache.set(f.path,b);}catch(e){s.bad('file',`${f?.path}: ${e.message}`);}
  }
  if(!inventory.size)s.bad('inventory','No raw file inventory');
  function read(rel) {
    if(!safeRelative(rel)||!inventory.has(rel)||!cache.has(rel))throw Error('Referenced file absent from verified inventory: '+rel);
    return cache.get(rel);
  }
  function json(rel){return JSON.parse(read(rel));}
  const sourceHashes={},sourceRecords=new Map();
  if(bundle.sourceIdentity&&!Array.isArray(bundle.sourceIdentity))s.bad('source','sourceIdentity must be an array');
  for(const src of Array.isArray(bundle.sourceIdentity)?bundle.sourceIdentity:[]) {
    try{if(typeof src.source!=='string'||!safeRelative(src.source)||sourceRecords.has(src.source))throw Error('Duplicate/invalid source');if(sha(read(src.path))!==src.sha256)throw Error('Source hash mismatch');sourceHashes[src.source]=src.sha256;sourceRecords.set(src.source,src);}catch(e){s.bad('source',e.message);}
  }
  // Sources may be directly inventoried, or staged beneath source/ without rewriting them.
  for(const source of ['js/assets.js','tools/qa/gfx/golden_scenes.json','content/gfx/look.json'])if(!sourceRecords.has(source)){
    const item=inventory.get(source)||inventory.get('source/'+source);if(item&&cache.has(item.path)){sourceRecords.set(source,{source,...item});sourceHashes[source]=item.sha256;}
  }
  function verifySource(source,hash){
    if(!sourceRecords.has(source)){const item=inventory.get(source)||inventory.get('source/'+source);if(item&&cache.has(item.path)){sourceRecords.set(source,{source,...item});sourceHashes[source]=item.sha256;}}
    if(!digest(hash)||sourceHashes[source]!==hash)throw Error('Source snapshot missing or mismatched: '+source);
  }
  function verifyIdentity(value){
    if(!sameCandidate(value,bundle.candidate)||!value.sourceHashes||!Object.keys(value.sourceHashes).length)throw Error('Source/candidate identity missing');
    for(const [source,hash]of Object.entries(value.sourceHashes))verifySource(source,hash);
    if(value.sourceHashes['tools/qa/gfx/golden_scenes.json']!==bundle.candidate.scenesSha256||value.sourceHashes['content/gfx/look.json']!==bundle.candidate.lookSha256)throw Error('Raw source pins differ from candidate');
  }
  let sceneData=null;
  for(const [source,expected]of [['tools/qa/gfx/golden_scenes.json',bundle.candidate?.scenesSha256],['content/gfx/look.json',bundle.candidate?.lookSha256]]) {
    if(sourceHashes[source]!==expected)s.bad('source-identity','Missing/mismatched '+source);
    if(source.endsWith('golden_scenes.json'))try{sceneData=json(sourceRecords.get(source)?.path);if(sceneData.schema!=='hp-golden-scenes/1'||sceneData.scenes?.map(x=>x.id).join(',')!=='C1,C2,C3,C4,C5,C6,C7,C8')throw Error('Scene schema/IDs');}catch(e){s.bad('scenes',e.message);}
  }
  try{const text=read(sourceRecords.get('js/assets.js')?.path).toString(),pin=text.match(/ASSETS_SHA\s*=\s*['"]([a-f0-9]{40})/);if(pin?.[1]!==bundle.candidate?.assetsSha)throw Error('Asset pin mismatch');}catch(e){s.bad('asset-identity',e.message);}
  const captureSets=new Map(),poses=new Map(),commonSources=new Map();
  for(const capture of Array.isArray(bundle.captures)?bundle.captures:[]) {
    try{
      const m=json(capture.manifest),label=m.label,setKey=`${capture.render}|${label}`;
      if(!['pc','phone'].includes(capture.render)||!['before','new'].includes(label)||m.render!==capture.render||captureSets.has(setKey))throw Error('Invalid/duplicate render and label');
      captureSets.set(setKey,m);
      if(m.schema!=='hp-golden-run/1'||m.head!==bundle.candidate?.commit)throw Error('Capture schema/candidate mismatch');
      if(m.flags!==capture.flags)throw Error('Capture flags mismatch');
      const flag=new URLSearchParams(capture.flags).get('gfx2');if(label==='before'?flag!=='0':!flag||flag==='0')throw Error('Capture flag-off/on provenance mismatch');
      if([...new URLSearchParams(capture.flags).keys()].some(k=>k!=='gfx2'))throw Error('Unexpected capture flags');
      if(m.seed!==314159)throw Error('Capture seed mismatch');
      if(m.assetsSha&&m.assetsSha!==bundle.candidate.assetsSha)throw Error('Capture asset pin mismatch');
      if(m.sourceHashes?.['tools/qa/gfx/golden_scenes.json']!==bundle.candidate.scenesSha256)throw Error('Capture scene source mismatch');
      for(const [p,h]of Object.entries(m.sourceHashes||{})){
        verifySource(p,h);if(commonSources.has(p)&&commonSources.get(p)!==h)throw Error('Capture source hash mismatch: '+p);commonSources.set(p,h);
      }
      if((m.dirtyFiles||[]).some(f=>/^(?:..\s)?(?:js\/|content\/gfx\/|lib\/)/.test(f)))throw Error('Capture has uncommitted runtime/source changes');
      if(m.env==='host'&&(m.assetFallback?.count||0)>0)throw Error('Host capture used asset fallback');
      let device=m;
      if(capture.device){device=json(capture.device);if(device.schema!=='hp-xb10-device/1'||device.head!==m.head||device.render!==m.render||device.label!==m.label||device.gpu!==m.gpu||device.tier!==m.tier)throw Error('Capture device evidence mismatch');}
      const actualProfile=typeof device.profile==='string'?device.profile:device.profile?.id??device.profile?.profile;
      s.technical(setKey+'/device',m.env==='host'&&!software(m.gpu)&&m.tier===(capture.render==='pc'?3:1)&&actualProfile===(capture.render==='pc'?'T3':'T2M')?'PASS':'UNMEASURED',{gpu:m.gpu,tier:m.tier,profile:actualProfile??null,profileSource:device.profileSource??null,env:m.env});
      const preset=sceneData?.renders?.[capture.render];
      s.technical(setKey+'/render',preset&&m.viewport?.width===preset.width&&m.viewport?.height===preset.height&&m.dpr===preset.dpr?'PASS':'UNMEASURED',{viewport:m.viewport??null,dpr:m.dpr??null});
      s.technical(setKey+'/errors',!m.fatal&&!(m.failures?.length||m.pageErrors?.length||m.consoleErrors?.length||m.requestFailures?.length||m.notFound?.length||m.assetFallback?.count)?'PASS':'FAIL');
      const seen=new Set();
      for(const image of m.images||[]) {
        const id=`${image.scene}_${image.cond}_${image.cam}`;
        if(!cells().includes(id)||seen.has(id))throw Error('Invalid/duplicate capture cell '+id);seen.add(id);
        const rowKey=setKey+'/'+id;
        if(image.error){s.technical(rowKey,'FAIL',{error:image.error});continue;}
        if(!digest(image.sha256))throw Error('Capture cell lacks hash or retained error: '+id);
        if(!safeRelative(image.file)||image.file.includes('/')||!image.file.endsWith('.png'))throw Error('Unsafe PNG path');
        const rel=path.posix.join(path.posix.dirname(capture.manifest),image.file),png=read(rel);if(sha(png)!==image.sha256)throw Error('PNG hash mismatch '+id);
        const decoded=decodePng(png);if(m.viewport&&m.dpr&&(decoded.width!==Math.round(m.viewport.width*m.dpr)||decoded.height!==Math.round(m.viewport.height*m.dpr)))throw Error('PNG dimensions mismatch '+id);
        const a=image.state?.applied,pose=a?.camera;
        if(!pose||!Array.isArray(pose.eye)||!Array.isArray(pose.target)||pose.eye.length!==3||pose.target.length!==3||![...pose.eye,...pose.target,pose.fov].every(finite))throw Error('Missing/invalid capture pose '+id);
        const byRender=capture.render+'|'+id;if(!poses.has(byRender))poses.set(byRender,{});poses.get(byRender)[label]=pose;
        const condition=sceneData?.scenes?.find(x=>x.id===image.scene)?.conditions?.[image.cond],expected=condition&&conditionToHook(condition),st=image.state;
        const t=st?.dayNight?.t??st?.time,date=st?.trees??st?.date;
        if(!expected||!finite(t)||Math.abs(t-expected.time)>1e-9||st?.weather?.state!==expected.weather||date?.month!==expected.date.month||date?.day!==expected.date.day||expected.wetness!==null&&(!finite(st?.weather?.wetness)||Math.abs(st.weather.wetness-expected.wetness)>1e-8))throw Error('Capture pin mismatch '+id);
        if(a.condition&&stable(a.condition)!==stable(condition))throw Error('Applied capture condition differs from source '+id);
        const queues=image.settle?.queues??st.queues??{},busy=['landmarks','assets','shopSigns','cityx','cityxTransitions','horizon'].some(k=>!!queues[k]);
        const settled=image.settle?.settled===true&&image.settle.frames>=6&&!busy&&(!image.settle.signFade||image.settle.signFade.ready===true&&image.settle.signFade.elapsedMs>=500);
        const pixels=pixelStats(decoded);s.technical(rowKey,image.pass===true&&!(image.warnings?.length)&&settled&&pixels.std>=4&&pixels.colors>=16?'PASS':'FAIL',{frames:image.settle?.frames??null,pixelStats:pixels});
      }
      for(const id of cells())if(!seen.has(id))s.bad('missing-cell',setKey+'/'+id);
    }catch(e){s.bad('capture',`${capture?.manifest}: ${e.message}`);}
  }
  for(const render of ['pc','phone'])for(const label of ['before','new'])if(!captureSets.has(`${render}|${label}`))s.bad('missing-capture-set',`${render}|${label}`);
  for(const [id,p]of poses)if(p.before&&p.new&&!samePose(p.before,p.new))s.bad('pose-pair',id+' before/new camera mismatch');
  const coverage=new Set();
  for(const perf of Array.isArray(bundle.performance)?bundle.performance:[]) {
    try{
      if(!Object.hasOwn(profileTier,perf.profile)||!['host','emulation','software'].includes(perf.method))throw Error('Unknown performance profile/method');
      const rawPath=perf.file.endsWith('.csv')?path.posix.join(path.posix.dirname(perf.file),'windows.json'):perf.file;
      if(path.posix.basename(rawPath)!=='windows.json')throw Error('Raw sidecar must be named windows.json');
      const raw=json(rawPath);
      if(raw.schema!=='hp-xb10-windows/1'||!Array.isArray(raw.records))throw Error('Missing full raw windows');
      const byKey=new Map(),groups=new Map(),csvRows=perf.file.endsWith('.csv')?parseCSV(read(perf.file).toString()):null;
      if(csvRows&&read(perf.file).toString().split(/\r?\n/)[0]!==CSV_HEADER)throw Error('CSV schema 5 header mismatch');
      const phase=raw.phase??csvRows?.[0]?.phase??'abba';if(!['abba','render-side delta'].includes(phase))throw Error('Unknown performance phase');
      const isSoftware=raw.software===true||perf.method==='software';
      if(raw.method!==perf.method)throw Error('Performance method mismatch');
      const supplemental=raw.selection==='main-walk-high'||phase==='render-side delta',metric=(id,status,detail={})=>s.technical(id,status,{...detail,gating:!supplemental});
      if(!['all','main-walk-high'].includes(raw.selection))throw Error('Missing golden-set selection');
      if(!supplemental){if(coverage.has(perf.profile))throw Error('Duplicate gating performance profile');coverage.add(perf.profile);}
      if(raw.pairs<5||!Number.isInteger(raw.pairs))metric(perf.profile+'/ABBA','UNMEASURED',{groups:raw.pairs??null});
      const summaryPath=path.posix.join(path.posix.dirname(rawPath),'summary.json');
      if(!inventory.has(summaryPath)||!csvRows)metric(perf.profile+'/raw-files','UNMEASURED',{reason:'CSV and summary are required with full raw windows'});
      else{const summary=json(summaryPath);if(summary.schema!==5||summary.rows!==csvRows.length||summary.software!==raw.software||summary.pairs!==raw.pairs)throw Error('Summary/raw window schema mismatch');if(summary.fatal||summary.errors?.length)metric(perf.profile+'/summary-errors','FAIL',{fatal:summary.fatal??null,errors:summary.errors??[]});}
      if(!finite(raw.framesPerView)||raw.framesPerView<60||!finite(raw.minSettleMs)||raw.minSettleMs<1800)throw Error('Insufficient performance sample contract');
      for(const side of ['A','B'])verifyIdentity(raw.identities?.[side]);
      for(const record of raw.records){if(typeof record.key!=='string'||byKey.has(record.key))throw Error('Duplicate/missing raw window key');byKey.set(record.key,record);}
      const mainCells=raw.selection==='main-walk-high'?cells().filter(c=>c.includes('_main_')&&!c.endsWith('_bike')):cells();
      let measuredRows=0;
      for(const record of raw.records){
        const id=`${perf.profile}/${record.key}`;
        if(!mainCells.includes(record.cell)||!['A','B'].includes(record.side))throw Error('Unknown performance cell/side');
        verifyIdentity(record.identity);
        if(record.error){metric(id,'FAIL',{error:record.error});continue;}
        const window=record.window,bytes=record.bytes;
        if(!window||!bytes||!record.pins||!record.baseline)throw Error('Raw window/bytes/pins/program baseline absent');
        if(!Number.isInteger(window.n)||window.n<60||!Number.isInteger(record.completed)||record.completed<60||!finite(record.settleMs)||record.settleMs<1800)throw Error('Insufficient rendered frames/settle');
        if(record.profile!==perf.profile||record.tier!==profileTier[perf.profile]||!record.gpu)throw Error('Actual GPU/profile/tier mismatch');
        const flag=new URLSearchParams(record.flags).get('gfx2');
        const query=record.pins.query;
        if(!query)metric(id+'/query-pins','UNMEASURED',{reason:'Missing actual URL flag/profile/dynamics readback'});
        else if(query.gfx2!==flag||(query.qaProfile===null?record.profile!==({0:'T0',1:'T1',2:'T2',3:'T3'})[record.tier]:query.qaProfile!==record.profile)||query.qaTier!==String(record.tier)||query.traffic==='off'||query.perfstatic==='1'||query.aq!=='0'||query.cityx!=='1')throw Error('Actual URL flag/profile/dynamics readback mismatch');
        if(query?.qaProfile===null)metric(id+'/explicit-profile','UNMEASURED',{reason:'Profile was inferred from tier, not explicitly pinned'});
        if(!record.baselineOnly&&phase==='abba'&&(record.side==='A'?flag!=='0'&&record.flags!=='':!flag||flag==='0'))throw Error('Main ABBA must retain flag-off A and flag-on B');
        const [scene,cond]=record.cell.split('_'),condition=sceneData?.scenes?.find(c=>c.id===scene)?.conditions?.[cond],expected=condition&&conditionToHook(condition);
        if(!expected||stable(record.expectedPins)!==stable(expected)||stable(record.pins.expected)!==stable(expected))throw Error('Raw performance pins differ from scene source');
        const paired=poses.get((['T1','T2M','T0'].includes(perf.profile)?'phone':'pc')+'|'+record.cell);
        if(paired?.new&&!samePose(paired.new,record.pose))throw Error('Performance pose differs from same-render capture');
        const pinProblems=pinIssues(record.pins,{pins:record.expectedPins,pose:record.pose});if(pinProblems.length)throw Error(pinProblems.join('; '));
        const base=record.baseline,source=byKey.get(base.key);
        if(!finite(base.programs)||base.profile!==perf.profile||!sameCandidate(base.identity,bundle.candidate)||!source||source.error||source.profile!==perf.profile||source.cell!==record.cell||source.viewport!==record.viewport||source.window?.n<60||source.completed<60||source.window?.programs!==base.programs||new URLSearchParams(source.flags).get('gfx2')!=='0'&&source.flags!=='')throw Error('Same-profile flag-off baseline provenance mismatch');
        if(record.catalog){const c=record.catalog;if(!safeRelative(c.file)||sha(read(path.posix.join(path.posix.dirname(rawPath),c.file)))!==c.sha256)throw Error('Allocation catalog file/hash mismatch');const original=json(path.posix.join(path.posix.dirname(rawPath),c.file));for(const k of ['schema','source','allocations','unknownTexturesAccounted','assetsSha','fullResidency','texMiB','geoMiB','rtMiB','gfx2TexMiB'])if(stable(c[k])!==stable(original[k]))throw Error('Allocation catalog differs from retained original');}
        const checked=evaluateWindow(perf.profile,window,bytes,base,{software:isSoftware||software(record.gpu),memoryAudit:record.memoryAudit,catalog:record.catalog,targetFps:record.targetFps??60,profileSource:record.profileSource});
        for(const key of ['callsP95','trisP95'])if(['main','shadow','post','other','total'].some(k=>!finite(window[key]?.[k])))metric(id+'/'+key,'UNMEASURED',{reason:'Missing raw pass total'});
        if(window.gpuP95===null&&(!record.frameProxy||record.frameProxy.label!==checked.frameProxy.label||record.frameProxy.value!==checked.frameProxy.value||record.frameProxy.status!==checked.frameProxy.status))metric(id+'/frame-proxy','UNMEASURED',{reason:'Missing/mismatched separately labelled frame proxy'});
        for(const key of [...COUNT_KEYS,...TIMING_KEYS,'maxRenderMP']) {
          const expected=checked.rows.find(r=>r.key===key),saved=record.rows?.find(r=>r.key===key),original=record.evaluation?.rows?.find(r=>r.key===key);
          if(!saved||!original){metric(id+'/'+key,'UNMEASURED',{reason:'missing applicable evaluate row'});continue;}
          if(saved.value!==expected.value||saved.limit!==expected.limit||saved.ok!==expected.ok||saved.status!==expected.status||original.value!==expected.value||original.ok!==expected.ok)throw Error('Saved evaluate row differs from raw data: '+key);
          const status=expected.limit==null?'N/A':record.side==='A'&&expected.value!==null&&!isSoftware&&!software(record.gpu)?'PASS':expected.status;
          metric(id+'/'+key,status,{side:record.side,value:expected.value,limit:expected.limit,legacyBudgetStatus:record.side==='A'?expected.status:undefined});
        }
        if(record.errors?.length)metric(id+'/errors','FAIL',{errors:record.errors});
        if(record.baselineOnly)continue;measuredRows++;
        if(!Number.isInteger(record.pair)||record.pair<0||!Number.isInteger(record.order)||record.order<0||record.order>3||record.run!==record.pair*4+record.order)throw Error('Invalid ABBA run/pair/order');
        const groupKey=`${record.viewport}|${record.cell}|${record.pair}`;if(!groups.has(groupKey))groups.set(groupKey,[]);groups.get(groupKey).push(record);
        if(csvRows){const matches=csvRows.filter(r=>+r.run===record.run&&r.side===record.side&&r.view===record.cell&&r.viewport===record.viewport);if(matches.length!==1)throw Error('Raw window does not have exactly one CSV row');const r=matches[0];if(+r.schema!==5||r.phase!==phase||r.GPU!==record.gpu||+r.TIER!==record.tier||r.profile!==record.profile)throw Error('CSV/raw phase/GPU/profile mismatch');for(const [csvKey,value]of [['calls_total',window.callsP95?.total],['calls_main',window.callsP95?.main],['tris_total',window.trisP95?.total],['programs',window.programs]])if(finite(value)?r[csvKey]===''||+r[csvKey]!==value:r[csvKey]!=='')throw Error('CSV/raw count mismatch '+csvKey);}
      }
      if(csvRows&&csvRows.length!==measuredRows)throw Error('CSV has unbacked raw windows');
      const viewportSet=new Set([...groups.keys()].map(k=>k.split('|')[0]));if(!viewportSet.size)viewportSet.add('missing');
      for(const viewport of viewportSet)for(const cell of mainCells){const found=[...groups.entries()].filter(([k])=>k.split('|')[0]===viewport&&k.split('|')[1]===cell);const pairs=new Set();
        for(const [k,group]of found){const orders=group.slice().sort((a,b)=>a.order-b.order);if(orders.length!==4||orders.map(r=>r.side).join('')!=='ABBA'||orders.some((r,i)=>r.order!==i))throw Error('Incomplete ABBA group '+k);pairs.add(group[0].pair);}
        if(pairs.size<5)metric(perf.profile+'/'+viewport+'/'+cell+'/coverage','UNMEASURED',{groups:pairs.size});
      }
      const failures=(raw.errors?.length||0)+Object.values(raw.servers||{}).reduce((n,v)=>n+(v.notFound?.length||0)+(v.assetFallback?.count||0),0);
      if(failures)metric(perf.profile+'/errors-fallbacks','FAIL',{count:failures});
      if(!isSoftware&&Object.values(raw.servers||{}).some(v=>v.assetFallback?.count))throw Error('Host performance used asset fallback');
    }catch(e){s.bad('performance',`${perf?.file}: ${e.message}`);}
  }
  for(const p of ['T3','T2','T2M','T1'])if(!coverage.has(p))s.technical(p+'/performance','UNMEASURED',{reason:'Full 48-cell hardware performance is missing'});
  return s.finish(requireComplete);
}

function allApproved(rows){return Array.isArray(rows)&&rows.length===8&&rows.every(r=>r&&typeof r==='object')&&new Set(rows.map(r=>r.id)).size===8&&cells().filter(c=>c.endsWith('_main_walk')).every(c=>rows.some(r=>r.id===c.split('_')[0]&&r.verdict==='duyet'));}
export function validateGateB(record,options={}) {
  const s=state(),{bundle,candidate=bundle?.candidate,requireComplete=false}=options;
  if(record?.schema!=='hp-gfx-gate-b/1'||record?.decision!=='approved'||![1,2].includes(record?.round))s.bad('gate-schema','Expected approved hp-gfx-gate-b/1');
  if(!identity(record?.candidate)||!sameCandidate(record?.candidate,candidate)||bundle&&!sameCandidate(record?.candidate,bundle.candidate))s.bad('stale-candidate','Owner record is not for this candidate');
  if(!bundle||bundle.round!==record?.round)s.bad('round','Owner record and raw bundle round differ');
  const rawBundle=options.bundleBytes;
  try{if(!rawBundle||!digest(record?.bundleSha256)||sha(rawBundle)!==record.bundleSha256||stable(JSON.parse(rawBundle.toString()))!==stable(bundle))throw Error('Exact original bundle bytes and parsed bundle must agree');}catch(e){s.bad('bundle-hash',e.message);}
  let original;
  try{if(Buffer.isBuffer(options.owner)||options.owner instanceof Uint8Array)original=Buffer.from(options.owner);else if(typeof options.owner==='string')original=fs.existsSync(options.owner)?fs.readFileSync(options.owner):Buffer.from(options.owner);else throw Error('Original owner file/bytes required');}catch(e){s.bad('owner-input',e.message);}
  if(!original||sha(original)!==record?.ownerExportSha256)s.bad('owner-hash','Owner export digest differs from original');
  if(!allApproved(record?.scenes))s.bad('owner-scenes','Exactly eight distinct C1–C8 duyet records are required');
  if(!Number.isFinite(Date.parse(record?.ownerDate)))s.bad('owner-date','Missing owner date');
  const h=record?.hostAttestation;
  if(!h||h.receivedFromOwner!==true||typeof h.by!=='string'||!h.by.trim()||/template|placeholder|todo/i.test(h.by)||!sameCandidate(h.reviewedCandidate,record?.candidate)||h.bundleSha256!==record?.bundleSha256||!digest(h.gallerySha256)||!safeRelative(h.ownerSource)||/template/i.test(h.ownerSource)||!Number.isFinite(Date.parse(h.attestedAt)))s.bad('owner-provenance','Host must attest original owner input, reviewed candidate/gallery and exact bundle');
  if(original){
    const text=original.toString('utf8');let exported;try{exported=JSON.parse(text);}catch{}
    if(exported){
      if(exported.template===true||exported.round!==record?.round||!allApproved(exported.scenes)||Date.parse(exported.ts)!==Date.parse(record?.ownerDate))s.bad('owner-export','Original export must approve all eight scenes in this round');
    }else{
      const a=record?.ownerAcceptance,quote=a?.quote;
      const at=typeof quote==='string'?text.indexOf(quote):-1,line=at<0?'':text.slice(text.lastIndexOf('\n',at)+1,text.indexOf('\n',at+quote.length)<0?text.length:text.indexOf('\n',at+quote.length));
      const approvalLine=line.replace(/không\s+còn\s+yêu\s+cầu\s+sửa|no\s+(?:further\s+)?changes\s+(?:are\s+)?(?:needed|required)/giu,'');
      const denied=/(?:\b(?:not|never|no|cannot|if|unless|when|will|would|might|may|could|should|pending|considering|conditional|conditionally|unapproved|unaccepted|unacceptable|template|placeholder|todo)\b|n['’]t\b|chưa|không|chẳng|nếu|sẽ)/iu.test(approvalLine);
      const explicit=at>=0&&!denied&&/(?:duyệt|chấp nhận|\bapprov(?:e|ed|ing)\b|\baccept(?:ed|ing)?\b)/iu.test(quote)&&/(?:cả\s*(?:8|tám)\s*cảnh|toàn\s*bộ\s*(?:8|tám)?\s*cảnh|all\s*(?:eight|8)\s*scenes)/iu.test(quote);
      if(record?.round!==2||!explicit||a?.sha256!==sha(original)||a?.source!==h?.ownerSource)s.bad('written-acceptance','Only round 2 permits an exact all-scene acceptance quote with original file/hash');
    }
  }
  // Owner validity never promotes technical measurements. A root enables independent validation.
  if(bundle&&options.root){const technical=validateBundle(bundle,{root:options.root,candidate,requireComplete:false});s.rows.push(...technical.rows);if(!technical.valid)s.bad('technical-integrity',technical.issues);}
  else s.technical('technical-bundle','UNMEASURED',{reason:'Raw technical bundle not validated in this call'});
  return s.finish(requireComplete);
}

async function main(argv) {
  const arg=(k,d=null)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1];},file=arg('bundle'),gate=arg('gate-b'),owner=arg('owner'),out=path.resolve(arg('out','.'));
  if(!file)throw Error('--bundle <json> is required');if(gate&&!owner)throw Error('--gate-b requires --owner <original json|text>');
  const bytes=fs.readFileSync(file),root=path.dirname(path.resolve(file));let bundle,result;
  try{bundle=JSON.parse(bytes);result=gate?validateGateB(JSON.parse(fs.readFileSync(gate)),{root,bundle,bundleBytes:bytes,candidate:bundle.candidate,owner:fs.readFileSync(owner)}):validateBundle(bundle,{root,candidate:bundle.candidate});}
  catch(e){result={valid:false,complete:false,issues:[{code:'parse',detail:e.message,severity:'integrity'}],rows:[]};}
  fs.mkdirSync(out,{recursive:true});const destination=path.join(fs.realpathSync(out),'validation.json');
  const raw=[file,gate,owner,...(Array.isArray(bundle?.files)?bundle.files.filter(f=>safeRelative(f.path)).map(f=>path.join(root,f.path)):[])].filter(Boolean).map(f=>{try{return fs.realpathSync(f);}catch{return path.resolve(f);}});
  if(raw.includes(destination)||fs.existsSync(destination)&&fs.lstatSync(destination).isSymbolicLink())throw Error('Validation output would overwrite original raw evidence');
  fs.writeFileSync(destination,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({valid:result.valid,complete:result.complete,issues:result.issues.length,rows:result.rows.length}));if(!result.valid)process.exitCode=1;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main(process.argv.slice(2)).catch(e=>{console.error(e.stack||e);process.exitCode=1;});
