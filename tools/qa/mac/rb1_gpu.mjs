// Offline evidence only. Browser ownership and all scratch data belong to --out.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {PROFILES} from '../../../js/gfx/budget.js';
import {p95,sourceFingerprints} from '../../gfx/ring_budget.mjs';
import {decodeCityxDocument} from '../../gfx/cityx_schema.mjs';
import {runRingEnvProbe,createAssetFallback,instrumentAllocationSource,markProbeNavigation,
  waitForRendererOrBootFailure,toLedgerProfiles} from './ring_env_probe.mjs';

const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
const LABEL='Apple M5 Ultra Metal, not phone, not laptop';
const TIERS={T3:3,T2:2,T2M:1,T1:1,T0:0};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=file=>JSON.parse(fs.readFileSync(file));
const write=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(value)+'\n');fs.renameSync(file+'.tmp',file);};
const within=(base,file)=>file===base||file.startsWith(base+path.sep);
const metal=gpu=>typeof gpu==='string'&&/Apple/i.test(gpu)&&/ANGLE.*Metal/i.test(gpu)&&!/SwiftShader|D3D11|software|llvmpipe/i.test(gpu);
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json',
  '.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp',
  '.svg':'image/svg+xml','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg'};

// runRingProbe owns and removes temporary payloads before runRingEnvProbe returns.
// Observe its atomic manifest publication, retaining exact bytes synchronously
// before that cleanup. The original environment runner and its measurements run
// unchanged; restore the fs seam even on failure.
async function environmentWithStreams(input,out){
  const manifest=path.join(out,'env/probe/stream-inputs.json'),saved=path.join(out,'stream/stream-inputs.json');
  const rename=fs.renameSync;
  fs.renameSync=function(from,to,...args){
    const value=rename.call(this,from,to,...args);
    if(path.resolve(to)===manifest){
      const source=read(manifest),rows=source.rows.map(row=>{
        const retained={...row};
        for(const [key,hashKey]of [['file','sha256'],['fullFile','fullSha256']])if(row[key]){
          if(sha(fs.readFileSync(row[key]))!==row[hashKey])throw Error('ENV stream payload SHA mismatch: '+row.id+'/'+key);
          const file=path.join(out,'stream/payloads',row.id+'-'+key+'.json.gz');
          fs.mkdirSync(path.dirname(file),{recursive:true});fs.copyFileSync(row[key],file);retained[key]=file;
        }
        return retained;
      });
      write(saved,{...source,sourceManifestSha256:sha(fs.readFileSync(manifest)),rows});
    }
    return value;
  };
  try{return await runRingEnvProbe({input,out:path.join(out,'env'),profiles:PROFILES,sampleCells:10});}
  finally{fs.renameSync=rename;}
}

function streamInputs(out){
  const file=path.join(out,'stream/stream-inputs.json'),value=read(file);
  if(value.rows?.length!==20)throw Error('STREAM requires ten ring and ten legacy inputs');
  const original=path.join(out,'env/probe/stream-inputs.json');
  if(sha(fs.readFileSync(original))!==value.sourceManifestSha256)throw Error('STREAM input manifest SHA changed');
  const source=read(original);
  for(const kind of ['ring','legacy'])for(let i=0;i<10;i++){
    const row=value.rows.find(r=>r.id===kind+'_'+i),old=source.rows.find(r=>r.id===kind+'_'+i);
    if(!row||row.kind!==kind||!old||row.key!==old.key||row.sha256!==old.sha256||row.fullSha256!==old.fullSha256)
      throw Error('STREAM paired input identity mismatch: '+kind+'_'+i);
    for(const [key,hashKey]of [['file','sha256'],['fullFile','fullSha256']])if(row[key]&&sha(fs.readFileSync(row[key]))!==row[hashKey])
      throw Error('STREAM payload SHA mismatch: '+row.id+'/'+key);
  }
  return {rows:value.rows,sha256:sha(fs.readFileSync(file)),sourceManifestSha256:value.sourceManifestSha256};
}

function assetResolver(out){
  const pin=/export const ASSETS_SHA = '([a-f0-9]{40})'/.exec(fs.readFileSync(path.join(ROOT,'js/assets.js'),'utf8'))?.[1];
  // Use the production parser, including arithmetic part-size expressions.
  return import('../../asset_urls.mjs').then(({parseGlbPartBytes})=>{
    const partBytes=parseGlbPartBytes(fs.readFileSync(path.join(ROOT,'js/glbparts.js'),'utf8'));
    const blobs=new Map(),directory=path.join(out,'split/assets-cache');fs.mkdirSync(directory,{recursive:true});
    const resolver=createAssetFallback({pin,partBytes,exists:relative=>fs.existsSync(path.join(ROOT,relative)),readBlob(relative){
      if(blobs.has(relative))return fs.readFileSync(blobs.get(relative).file);
      const object=pin+':'+relative;
      const git=args=>execFileSync('git',args,{cwd:ROOT,timeout:60000,maxBuffer:256*1048576,
        env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_TERMINAL_PROMPT:'0'},stdio:['ignore','pipe','ignore']});
      const oid=git(['rev-parse',object]).toString().trim(),body=git(['cat-file','blob',object]);
      if(createHash('sha1').update('blob '+body.length+'\0').update(body).digest('hex')!==oid)throw Error('asset Git object SHA mismatch');
      const file=path.join(directory,sha(object)+'.blob');fs.writeFileSync(file,body);blobs.set(relative,{file,oid,sha256:sha(body),bytes:body.length});return body;
    }});
    return {...resolver,save(){const value={pin,partBytes,served:[...resolver.served.values()],missing:[...resolver.missing].sort(),blobs:[...blobs].map(([file,row])=>({path:file,...row}))};
      write(path.join(directory,'manifest.json'),value);return {pin,served:value.served.length,missing:value.missing,manifestSha256:sha(fs.readFileSync(path.join(directory,'manifest.json')))};}};
  });
}

export async function createRb1Server(rows,errors,substitutions,rootDir=ROOT){
  rootDir=path.resolve(rootDir);
  const server=http.createServer((req,res)=>{
    let url,rel;try{url=new URL(req.url,'http://127.0.0.1');rel=decodeURIComponent(url.pathname);}catch{res.writeHead(400).end();return;}
    if(/[\\\0]/.test(rel)||rel.split('/').includes('..')){res.writeHead(403).end();return;}
    if(rel==='/__rb1_empty.html'){
      res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'}).end('<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>');return;
    }
    if(rel.startsWith('/__xb8c1_decode/')){
      const row=rows.find(r=>r.id===rel.slice('/__xb8c1_decode/'.length));if(!row){res.writeHead(404).end();return;}
      try{const begin=performance.now(),doc=JSON.parse(gunzipSync(fs.readFileSync(row.file))),cell=decodeCityxDocument(doc),profile=url.searchParams.get('profile');
        if(row.fullFile&&['T3','T2'].includes(profile)){const full=decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(row.fullFile))),doc);cell.kit={...cell.kit,lod1:full.lod1};}
        const body=JSON.stringify(cell),decodeMs=performance.now()-begin;
        res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store','X-Decode-Ms':String(decodeMs)}).end(body);
      }catch(error){errors.push('decode '+row.id+': '+error.message);res.writeHead(500).end(error.message);}return;
    }
    let file=path.join(rootDir,rel==='/'?'index.html':rel.slice(1));
    if(rel.startsWith('/assets/')&&!fs.existsSync(file)){const lite=path.join(rootDir,rel.slice(1).replace(/^assets\//,'assets_lite/'));if(fs.existsSync(lite)){
      substitutions.push({requested:rel,served:rel.replace(/^\/assets\//,'/assets_lite/')});file=lite;}}
    if(!within(rootDir,file)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});
    const body=fs.createReadStream(file);body.on('error',error=>{errors.push('static '+rel+': '+error.message);res.destroy();});body.pipe(res);
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {server,origin:'http://127.0.0.1:'+server.address().port};
}

// Serialized into the owned page. Three byte helpers retain their normal
// allocation identities. Separate scans charge shared resources to both the
// whole scene and the non-environment reservation, conservatively.
async function installSplit(golden){
  const h=window.__hp,r=h.renderer;
  const [{beginSplit,tagRoots,subsystemOf},{SUBSYS_GROUP},{geometryBytes,textureBytes,targetBytes},{groundHeightNoDeck},{LM}]=await Promise.all([
    import('/js/gfx/subsys.js'),import('/js/gfx/budget.js'),import('/js/gfx/stats.js'),import('/js/terrain.js'),import('/js/mapdata.js')]);
  h.pinQuality?.(true);h.camOcclusion?.(false);if(h.dayNight)h.dayNight.frozen=true;
  const environment=new Set(['water','sky','hlod']);
  const tag=()=>{h.scene.traverse(o=>{if(o.name==='horizon_hlod'||o.name==='horizon_ground')o.userData.gfxSys='hlod';});tagRoots(h.scene,h);};
  function allocation(exclude){
    const seen=new Set(),buffers=new Set(),textures=new Map(),attachments=new Set(),targets=new Set();
    let geometry=0,rt=0,unknownTextures=0;
    const scan=o=>{
      if(!o||typeof o!=='object'||seen.has(o)||ArrayBuffer.isView(o)||o instanceof ArrayBuffer)return;seen.add(o);
      if(o.isTexture){const bytes=textureBytes(o);textures.set(o,bytes);if(bytes<=0)unknownTextures++;return;}
      if(o.isBufferGeometry){geometry+=geometryBytes(o,buffers);return;}
      if(o.isBufferAttribute||o.isInterleavedBufferAttribute||o.isGLBufferAttribute){geometry+=geometryBytes({attributes:{a:o}},buffers);return;}
      if(o.isWebGLRenderTarget||o.isRenderTarget){if(!targets.has(o)){targets.add(o);rt+=targetBytes(o);}
        for(const t of o.textures??[o.texture])if(t)attachments.add(t);if(o.depthTexture)attachments.add(o.depthTexture);return;}
      if(Array.isArray(o)){o.forEach(scan);return;}
      if(o.isObject3D){if(exclude&&environment.has(subsystemOf(o)))return;
        scan(o.geometry);scan(o.material);scan(o.instanceMatrix);scan(o.instanceColor);scan(o.skeleton?.boneTexture);
        scan(o.shadow?.map);scan(o.shadow?.mapPass);o.children.forEach(scan);return;}
      if(o.isMaterial)scan(r.properties.get(o).uniforms);
      for(const [key,value]of Object.entries(o))if(!['parent','renderer','scene','camera','userData'].includes(key))scan(value);
    };
    h.scene.children.forEach(scan);scan(h.post?.composer?.readBuffer);scan(h.post?.composer?.writeBuffer);scan(h.post?.scenePass);
    if(!exclude){scan(h.scene.environment);scan(h.scene.background);}
    for(const [target,state]of globalThis.__nx186Allocation?.targets??[])
      if(state.renderer===r&&!state.disposed&&(!exclude||!globalThis.__nx186Allocation.pmrems.has(target)&&!target.isWebGLCubeRenderTarget))scan(target);
    let texture=0;for(const [t,bytes]of textures)if(!attachments.has(t))texture+=bytes;
    return {geometryBytes:geometry,textureBytes:texture,targetBytes:rt,allocatedBytes:geometry+texture+rt,unknownTextures,
      geometryAllocations:buffers.size,textureObjects:textures.size,targetObjects:targets.size};
  }
  const camera=()=>h._aerialCam||h.camera;
  const place=view=>{
    h.aerialOff();let x,y,z;
    if(view.kind==='aerial'){h.teleport(0,0);h.aerial(0,0,2600,4200);}
    else{
      const v=view.pose;if(v){const lm=LM[v.lm];if(!lm)throw Error('missing landmark '+v.lm);x=lm[0]+v.dx;z=lm[1]+v.dz;y=groundHeightNoDeck(x,z)+v.eyeAboveGround;}
      else{x=1700*Math.sin(view.angle);z=1700*Math.cos(view.angle);y=groundHeightNoDeck(x,z)+24;}
      const yaw=v?.yaw??view.angle+Math.PI,pitch=v?.pitch??.08;
      h.teleport(x,z,yaw,pitch,.1);const c=h.camera;c.fov=v?.fov??62;c.position.set(x,y,z);
      if(v)c.lookAt(x+Math.sin(yaw)*100,y-Math.tan(pitch)*100,z+Math.cos(yaw)*100);else c.lookAt(0,y-24,0);
      c.updateProjectionMatrix();c.updateMatrixWorld(true);h._aerialCam=c;
    }
    return {matrix:camera().matrixWorld.toArray(),position:camera().position.toArray(),projection:camera().projectionMatrix.toArray()};
  };
  const update=()=>{const c=camera();h.world?.updateDynMatrices?.();h.horizonCity?.update(c,h.dayNight?.night??0,.5);
    h.cityx?.update?.(h.pState.pos,c,h.dayNight?.night??0,.5,[]);tag();};
  const frame=pose=>{
    const c=camera();c.matrix.fromArray(pose.matrix);c.matrix.decompose(c.position,c.quaternion,c.scale);c.updateMatrixWorld(true);update();
    const auto=r.info.autoReset;r.info.autoReset=false;r.info.reset();const split=beginSplit(h.scene,r);let parts;
    window.__rb1Gate.allow=true;
    try{if(h.post?.composer){h.post.scenePass.camera=c;h.post.composer.render(0);}else r.render(h.scene,c);}
    finally{window.__rb1Gate.allow=false;parts=split.finish();r.info.autoReset=auto;}
    const groups=Object.fromEntries([...new Set(Object.values(SUBSYS_GROUP).filter(Boolean))].map(g=>[g,{callsTotal:0,trisTotal:0}]));
    for(const [sys,row]of Object.entries(parts)){const group=SUBSYS_GROUP[sys];if(!group)continue;
      groups[group].callsTotal+=row.callsMain+row.callsShadow;groups[group].trisTotal+=row.trisMain+row.trisShadow;}
    // Retain unclassified geometry and post-only renderer deltas explicitly.
    // Reserve them in post_ui so O3 never gives their allowance to the ring.
    const counted=Object.values(groups).reduce((a,g)=>({calls:a.calls+g.callsTotal,tris:a.tris+g.trisTotal}),{calls:0,tris:0});
    const residual={callsTotal:Math.max(0,r.info.render.calls-counted.calls),trisTotal:Math.max(0,r.info.render.triangles-counted.tris)};
    groups.post_ui.callsTotal+=residual.callsTotal;groups.post_ui.trisTotal+=residual.trisTotal;
    return {profile:h.gfx?.profile?.id,tier:h.tier,gpu:h.gpu,groups,parts,residual,renderer:{...r.info.render}};
  };
  window.__rb1Split={async capture(view){
    const pose=place(view),begin=performance.now();let stable=0,last='',queues,settleFrames=0;
    do{
      await new Promise(requestAnimationFrame);settleFrames++;update();
      const hlod=h.horizonCity?.stats(),cityx=h.cityx?.stats();
      queues={hlodState:hlod?.state,hlodPending:hlod?.pending??0,hlodErrors:hlod?.errors??0,cityxPending:cityx?.pending??0,
        cityxTransitions:cityx?.handoff?.transitioning??0,cityxRetiring:cityx?.retiring??0,cityxError:h.cityxError??cityx?.error??null};
      const signature=JSON.stringify(queues),idle=queues.hlodState==='ready'&&!queues.hlodPending&&!queues.cityxPending&&!queues.cityxTransitions&&!queues.cityxRetiring&&!queues.cityxError;
      stable=idle&&signature===last?stable+1:0;last=signature;
      if(performance.now()-begin>90000)throw Error('SPLIT queues not idle: '+view.id+' '+signature);
      if(stable<3||performance.now()-begin<3000)await new Promise(resolve=>setTimeout(resolve,50));
    }while(stable<3||performance.now()-begin<3000);
    const frames=[];for(let i=0;i<4;i++){await new Promise(requestAnimationFrame);frames.push(frame(pose));}
    const total=allocation(false),nonEnvironment=allocation(true);
    return {id:view.id,pose,settled:{pass:true,frames:settleFrames,stableFrames:stable,wallMs:performance.now()-begin,queues},
      frames,allocation:{...total,excludingEnvironmentBytes:nonEnvironment.allocatedBytes,nonEnvironment}};
  }};
}

export async function markSplitNavigation(page,origin){
  // A fresh about:blank document has an opaque origin and denies storage.
  // Only an existing local document needs the production intentional-nav mark.
  if(!page.url().startsWith(origin+'/'))return {marked:false,reason:'first local navigation'};
  return markProbeNavigation(page);
}

async function splitProfile(page,origin,profile,golden,out){
  await markSplitNavigation(page,origin);
  const params=new URLSearchParams({...golden.boot.params,seed:String(golden.boot.seed),quality:'lite',qaTier:String(TIERS[profile]),
    qaProfile:profile,gfx2:'sky,light,weather,water,lod',dynres:'off'});
  const url=origin+'/index.html?'+params;
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:300000});
  await waitForRendererOrBootFailure(page);
  await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading')||
    document.getElementById('bootLoopDialog')?.isConnected,null,{timeout:600000});
  const failure=await page.evaluate(()=>document.getElementById('bootLoopDialog')?.isConnected?document.getElementById('bootLoopDialog').innerText:null);
  if(failure)throw Error('SPLIT '+profile+' boot failed: '+failure);
  const identity=await page.evaluate(()=>({profile:__hp.gfx?.profile?.id,tier:__hp.tier,gpu:__hp.gpu,
    trafficDefault:!new URLSearchParams(location.search).has('traffic'),npcDefault:!new URLSearchParams(location.search).has('npc')}));
  if(identity.profile!==profile||identity.tier!==TIERS[profile]||!metal(identity.gpu))throw Error('SPLIT '+profile+' identity/Metal mismatch');
  await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const solo=document.getElementById('mpSolo');
    if(solo&&!solo.disabled)solo.click();else document.getElementById('startBtn')?.click();});
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000});
  await page.evaluate(async()=>{await window.__hp.world?.lmProc?.done;
    const r=__hp.renderer,original=r.render;window.__rb1Gate={allow:false};r.render=function(...args){if(window.__rb1Gate.allow)return original.apply(this,args);};});
  await page.evaluate(installSplit,golden);
  const walks=Array.from({length:8},(_,i)=>{const id='C'+(i+1),pose=golden.scenes.find(s=>s.id===id)?.cameras?.walk;
    if(!pose)throw Error('SPLIT missing golden walk '+id);return {id:id+'_walk',pose};});
  const high=golden.scenes.find(s=>s.id==='C8')?.cameras?.high;if(!high)throw Error('SPLIT missing C8 ring camera');
  const views=[...walks,{id:'C8',pose:high},...Array.from({length:4},(_,i)=>({id:'compass_'+i,angle:i*Math.PI/2})),{id:'aerial',kind:'aerial'}];
  const captures=[];
  for(const view of views){
    const capture=await page.evaluate(v=>window.__rb1Split.capture(v),view);
    if(capture.frames.length!==4||capture.frames.some(f=>f.profile!==profile||f.tier!==TIERS[profile]||!metal(f.gpu)))throw Error('SPLIT '+profile+'/'+view.id+' incomplete identity');
    captures.push(capture);write(path.join(out,'split',profile+'_'+view.id+'.json'),capture);
    console.log(JSON.stringify({stage:'split',profile,view:view.id,frames:4,tier:identity.tier,gpu:identity.gpu}));
  }
  return {profile,...identity,url,views:captures,complete:captures.length===14};
}

/** Actual browser allocation/publication, not a timing model. k=1 keeps the
 * original paired-stream loop. k>1 publishes contiguous triangle ranges of
 * source chunks in building-entry order; shared vertex attributes are decoded
 * once, charged to their first slice. This includes slice planning overhead.
 */
export async function measureStreamSlices(page,{rows,profile,environment,out,identity}){
  if(rows?.length!==20)throw Error('STREAM '+profile+': twenty verified inputs required');
  await page.evaluate(async()=>{const T=await import('/lib/three.module.js');window.__rb1Stream={T,scene:new T.Scene(),material:new T.MeshBasicMaterial()};});
  const cells=[];
  try{
    for(let i=0;i<10;i++)for(const kind of i%2?['legacy','ring']:['ring','legacy']){
      const input=rows.find(r=>r.id===kind+'_'+i);if(!input)throw Error('STREAM missing '+kind+'_'+i);
      const measured=await page.evaluate(async({id,profile})=>{
        const {T,scene,material}=window.__rb1Stream,measurements={};
        for(const k of [1,2,4,8]){
          const begin=performance.now(),response=await fetch('/__xb8c1_decode/'+id+'?profile='+profile);
          if(!response.ok)throw Error('STREAM HTTP '+response.status);
          const cell=await response.json(),decodedAt=performance.now(),group=new T.Group(),geometries=[];
          const lod=cell.kit?.[profile==='T0'?'lod2':'lod1'];
          const order=new Map((cell.kit?.plan??[]).map(p=>[p.id,p.buildingIndex]));
          const entries=lod?.entries??null;
          const original=entries?entries.flatMap(e=>e.chunks):Object.values(cell.meshes);
          const rename={positions:'position',normals:'normal',uvs:'uv',colors:'color'};
          let allocatedBytes=0,triangles=0,buildMs=0,publishMs=0;
          const slices=[];
          try{
            if(k===1){
              // Byte-for-byte operation order of xb8c1_probe pairedStream.
              for(const chunk of original){const g=new T.BufferGeometry();geometries.push(g);
                for(const [key,attr]of Object.entries(chunk)){if(!attr?.type||typeof attr.data!=='string')continue;
                  const text=atob(attr.data),bytes=Uint8Array.from(text,c=>c.charCodeAt(0)),array=new window[attr.type](bytes.buffer),name=rename[key]??key;
                  const attribute=new T.BufferAttribute(array,attr.size,name==='color'||name==='normal'&&array instanceof Int8Array);
                  allocatedBytes+=array.byteLength;name==='index'?g.setIndex(attribute):g.setAttribute(name,attribute);}
                if(!g.attributes.position||!g.index)throw Error('STREAM missing actual position/index');
                g.computeBoundingBox();g.computeBoundingSphere();triangles+=g.index.count/3;group.add(new T.Mesh(g,material));}
              group.updateMatrixWorld(true);const builtAt=performance.now();scene.add(group);const publishedAt=performance.now();
              buildMs=builtAt-decodedAt;publishMs=publishedAt-builtAt;slices.push({buildMs,publishMs,ms:buildMs+publishMs});
            }else{
              const planBegin=performance.now();
              const chunks=entries?entries.slice().sort((a,b)=>Math.min(...a.ids.map(id=>order.get(id)??Infinity))-Math.min(...b.ids.map(id=>order.get(id)??Infinity))||a.id.localeCompare(b.id)).flatMap(e=>e.chunks):original;
              const decoded=new Map(),total=chunks.reduce((n,c)=>{
                const index=c.index;
                if(!index?.type||typeof index.data!=='string')throw Error('STREAM slice index missing');
                return n+atob(index.data).length/window[index.type].BYTES_PER_ELEMENT/3;
              },0),perSlice=Math.max(1,Math.ceil(total/k));
              let ci=0,offset=0;
              for(let slice=0;slice<k;slice++){
                const sliceBegin=performance.now(),part=new T.Group();let remaining=perSlice;
                while(ci<chunks.length&&(slice===k-1||remaining>0)){
                  const chunk=chunks[ci];let attrs=decoded.get(chunk);
                  if(!attrs){attrs={};for(const [key,attr]of Object.entries(chunk)){if(!attr?.type||typeof attr.data!=='string')continue;
                    const bytes=Uint8Array.from(atob(attr.data),c=>c.charCodeAt(0)),array=new window[attr.type](bytes.buffer),name=rename[key]??key;
                    attrs[name]=new T.BufferAttribute(array,attr.size,name==='color'||name==='normal'&&array instanceof Int8Array);allocatedBytes+=array.byteLength;}
                    decoded.set(chunk,attrs);}
                  if(!attrs.position||!attrs.index)throw Error('STREAM slice missing actual position/index');
                  const available=attrs.index.count/3-offset,n=slice===k-1?available:Math.min(available,remaining);
                  const g=new T.BufferGeometry();geometries.push(g);for(const [name,a]of Object.entries(attrs))if(name!=='index')g.setAttribute(name,a);
                  g.setIndex(new T.BufferAttribute(attrs.index.array.subarray(offset*3,(offset+n)*3),1));
                  g.computeBoundingBox();g.computeBoundingSphere();part.add(new T.Mesh(g,material));triangles+=n;remaining-=n;offset+=n;
                  if(offset>=attrs.index.count/3){ci++;offset=0;}
                }
                part.updateMatrixWorld(true);const builtAt=performance.now();if(!group.parent)scene.add(group);group.add(part);const publishedAt=performance.now();
                const planning=slice===0?sliceBegin-planBegin:0,b=builtAt-sliceBegin+planning,p=publishedAt-builtAt;
                slices.push({buildMs:b,publishMs:p,ms:b+p});buildMs+=b;publishMs+=p;
                // Actual scheduling boundary; waiting is outside each measured slice.
                if(slice<k-1)await new Promise(resolve=>setTimeout(resolve,0));
              }
              if(ci!==chunks.length||offset!==0)throw Error('STREAM sliced coverage mismatch');
            }
            const decodeMs=decodedAt-begin,maxSliceBuildPublishMs=Math.max(...slices.map(s=>s.ms));
            measurements[k]={decodeMs,serverDecodeMs:Number(response.headers.get('X-Decode-Ms')),buildMs,publishMs,slices,
              maxSliceBuildPublishMs,criticalMs:decodeMs+maxSliceBuildPublishMs,ms:decodeMs+buildMs+publishMs,
              allocatedBytes,triangles,geometries:geometries.length,published:scene.children.includes(group)};
          }finally{scene.remove(group);for(const g of geometries)g.dispose();}
        }
        if(Object.values(measurements).some(m=>m.triangles!==measurements[1].triangles||m.allocatedBytes!==measurements[1].allocatedBytes||!m.published))throw Error('STREAM k geometry identity mismatch');
        return measurements;
      },{id:input.id,profile});
      const cell={id:input.id,kind,key:input.key,sha256:input.sha256,fullSha256:input.fullSha256??null,profile,tier:identity.tier,gpu:identity.gpu,k:measured};
      cells.push(cell);write(path.join(out,'stream',profile+'_'+input.id+'.json'),cell);
      console.log(JSON.stringify({stage:'stream-slices',profile,cell:input.id,ks:[1,2,4,8]}));
    }
  }finally{await page.evaluate(()=>{window.__rb1Stream?.material.dispose();delete window.__rb1Stream;}).catch(()=>{});}
  const k=Object.fromEntries([1,2,4,8].map(n=>[n,Object.fromEntries(['ring','legacy'].flatMap(kind=>[
    [kind+'P95Ms',p95(cells.filter(c=>c.kind===kind).map(c=>c.k[n].criticalMs))],
    [kind+'MaxSliceP95Ms',p95(cells.filter(c=>c.kind===kind).map(c=>c.k[n].maxSliceBuildPublishMs))]
  ]))]));
  const baseline=environment.streamP95.ringMs,ratio=k[1].ringP95Ms/baseline;
  return {profile,tier:identity.tier,gpu:identity.gpu,complete:cells.length===20,cells,k,environmentRingP95Ms:baseline,
    pairedLegacyP95Ms:environment.streamP95.legacyMs,baselineRatio:ratio,baselineWithin15Percent:Math.abs(ratio-1)<=.15,
    flags:Math.abs(ratio-1)<=.15?[]:['k=1 p95 differs from ENV by more than 15%'],
    method:'same SHA-checked ENV cells; local transport + decode + max contiguous build/publish slice; k=1 original operation order; k>1 source building-entry order (legacy source material/triangle order); vertex attributes charged to first owning slice; excludes GPU upload/material compilation; scheduler waits excluded'};
}

function compact(full){
  return {schema:full.schema,measurementLabel:LABEL,base:full.base,inputCsvSha256:full.inputCsvSha256,sources:full.sources,
    fingerprints:full.fingerprints,complete:full.complete,errors:full.errors,gpuLease:full.gpuLease,environment:full.environment,
    groupColumns:['kits','street','veg','landmarks','traffic_npc_actors','water_sky_hlod_cityx','post_ui'].flatMap(g=>[g+'.callsTotal',g+'.trisTotal']),
    profiles:Object.fromEntries(PROFILES.map(p=>{const row=full.profiles[p];return [p,{profile:p,tier:row?.tier??TIERS[p],gpu:row?.gpu??'unverified',
      split:row?.split?{complete:row.split.complete,url:row.split.url,views:row.split.views.map(v=>({id:v.id,settled:v.settled.pass,
        frames:v.frames.map(f=>['kits','street','veg','landmarks','traffic_npc_actors','water_sky_hlod_cityx','post_ui'].flatMap(g=>[f.groups[g].callsTotal,f.groups[g].trisTotal])),
        allocation:{geometryBytes:v.allocation.geometryBytes,textureBytes:v.allocation.textureBytes,targetBytes:v.allocation.targetBytes,
          allocatedBytes:v.allocation.allocatedBytes,excludingEnvironmentBytes:v.allocation.excludingEnvironmentBytes,unknownTextures:v.allocation.unknownTextures}}))}:null,
      stream:row?.stream?{complete:row.stream.complete,k:row.stream.k,baselineRatio:row.stream.baselineRatio,baselineWithin15Percent:row.stream.baselineWithin15Percent,
        pairedLegacyP95Ms:row.stream.pairedLegacyP95Ms,flags:row.stream.flags}:null}];})),
    evidence:{full:full.evidence.full,fullSha256:full.evidence.fullSha256,environment:full.evidence.environment,
      environmentSha256:full.evidence.environmentSha256,streamInputsSha256:full.evidence.streamInputsSha256},
    limits:full.limits};
}

export async function runRb1Gpu({input,out}={}){
  if(!input||!out)throw Error('--input and --out required');input=path.resolve(input);out=path.resolve(out);
  if(within(ROOT.replace(/\/$/,''),input)||within(ROOT.replace(/\/$/,''),out)||within(input,out)||within(out,input))throw Error('input/out must be separate and outside checkout');
  if(fs.existsSync(out))throw Error('refusing existing RB1 capture directory');
  if(process.platform!=='darwin'||process.arch!=='arm64'||!process.env.CHROME_PATH)throw Error('native arm64 macOS and CHROME_PATH required');
  fs.mkdirSync(out,{recursive:true});
  const full={schema:'hp.gfx.rb1-gpu/1',measurementLabel:LABEL,base:execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8',timeout:10000}).trim(),
    inputCsvSha256:sha(fs.readFileSync(path.join(input,'overture/ov_ring.csv'))),fingerprints:sourceFingerprints(),
    sources:Object.fromEntries(['tools/qa/mac/rb1_gpu.mjs','tools/qa/mac/ring_env_probe.mjs','tools/qa/gfx/xb8c1_probe.mjs','js/gfx/subsys.js','js/gfx/stats.js','js/gfx/budget.js','tools/qa/gfx/golden_scenes.json'].map(f=>[f,sha(fs.readFileSync(path.join(ROOT,f)))])),
    startedAt:new Date().toISOString(),profiles:{},errors:[],gpuLease:{provider:'tools/qa/gpulock.mjs',heldDuringCapture:false,released:false,browserClosed:false},
    limits:['Apple M5 Ultra Metal, not phone, not laptop; no XH3, Gate C or owner approval.',
      'Logical allocation bytes from stats.js, unique object/buffer identities; excludes driver overhead.',
      'Window cards cover RB1a selected windows; O2 CPU counts retain tile caps and do not prove full covered annuli.',
      'Stream is CPU/local transport evidence; no GPU upload or material compilation. k=1 mismatch is flagged.']};
  let browser,release,server,context,assets,held=false,environment,interrupted=false;
  const previousTemp=process.env.TMPDIR;
  const onSignal=()=>{interrupted=true;void browser?.close().catch(()=>{});};
  const checkAbort=()=>{if(interrupted)throw Error('RB1 capture interrupted or internal 5250s deadline');};
  process.once('SIGINT',onSignal);process.once('SIGTERM',onSignal);
  const deadline=setTimeout(onSignal,5250000);
  try{
    environment=await environmentWithStreams(input,out);
    checkAbort();
    full.environment={file:'env/ring_env_mac.json',complete:environment.complete,sourceSha:environment.sourceSha};
    if(!environment.complete)throw Error('ENV incomplete: '+JSON.stringify(environment.errors)+' '+PROFILES.filter(p=>!environment.profiles[p]?.complete).join(','));
    full.environment.profiles=toLedgerProfiles(environment);
    const verified=streamInputs(out);full.streamInputs={...verified,rows:verified.rows.map(({file,fullFile,...r})=>r)};
    const {acquireGpu,gpuChromeArgs}=await import('../gpulock.mjs'),{PW_URL}=await import('../pw.mjs'),{chromium}=await import(PW_URL);
    const args=[...gpuChromeArgs(),'--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--no-first-run','--mute-audio'];
    if(!args.includes('--use-angle=metal')||args.some(a=>/swiftshader|d3d11/i.test(a)))throw Error('Metal-only gpulock Chrome args required');
    console.log(JSON.stringify({stage:'split-gpu-lease-wait',timeoutMs:1200000}));
    release=await acquireGpu('RB1 split and stream evidence',1200000);held=true;full.gpuLease.heldDuringCapture=true;checkAbort();
    const temp=path.join(out,'browser-temp');fs.mkdirSync(temp,{recursive:true});process.env.TMPDIR=temp;
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args,timeout:120000});
    full.launch={args,headless:true,browserSessions:1,environmentBrowserSessions:1,overlap:false};
    full.assetSubstitutions=[];
    assets=await assetResolver(out);const serving=await createRb1Server(verified.rows,full.errors,full.assetSubstitutions);server=serving.server;const origin=serving.origin;
    context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:384},deviceScaleFactor:1});
    await context.addInitScript(seed=>{let state=seed;Math.random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};},314159);
    const source=instrumentAllocationSource(fs.readFileSync(path.join(ROOT,'lib/three.module.js'),'utf8'));
    await context.route('**/lib/three.module.js*',route=>route.fulfill({status:200,contentType:'text/javascript',body:source}));
    await context.route(/\/assets(?:_lite)?\//,async route=>{const supplied=assets.resolve(route.request().url());if(supplied)await route.fulfill({status:200,...supplied});else await route.fallback();});
    await context.route('**/*',async route=>{const url=route.request().url();if(url.startsWith(origin)||/^(data|blob):/.test(url))await route.fallback();else await route.abort();});
    const page=await context.newPage(),golden=read(path.join(ROOT,'tools/qa/gfx/golden_scenes.json'));
    const diagnostics={pageErrors:[],consoleErrors:[],httpErrors:[],requestFailures:[]};
    page.on('pageerror',e=>diagnostics.pageErrors.push(e.stack||String(e)));
    page.on('console',m=>{if(m.type()==='error')diagnostics.consoleErrors.push({text:m.text(),location:m.location()});});
    page.on('response',r=>{if(r.status()>=400)diagnostics.httpErrors.push({path:new URL(r.url()).pathname,status:r.status()});});
    page.on('requestfailed',r=>diagnostics.requestFailures.push({path:new URL(r.url()).pathname,error:r.failure()?.errorText}));
    for(const profile of PROFILES){
      checkAbort();
      if(!held)throw Error('lease lost before '+profile);
      try{
        const split=await splitProfile(page,origin,profile,golden,out);
        full.profiles[profile]={profile,tier:split.tier,gpu:split.gpu,leaseHeld:held,split};
        await markProbeNavigation(page);await page.goto(origin+'/__rb1_empty.html');
        full.profiles[profile].stream=await measureStreamSlices(page,{rows:verified.rows,profile,environment:environment.profiles[profile],out,identity:split});
      }catch(error){full.errors.push(profile+': '+error.message);write(path.join(out,'split',profile+'_failure.json'),{error:error.stack});}
      write(path.join(out,'progress.json'),{profile,profiles:Object.keys(full.profiles),errors:full.errors});
    }
    full.diagnostics=diagnostics;
    write(path.join(out,'diagnostics.json'),diagnostics);
    const allowedAsset=url=>{try{return /^\/assets(?:_lite)?\//.test(new URL(url,origin).pathname);}catch{return false;}};
    const badConsole=diagnostics.consoleErrors.filter(m=>!(allowedAsset(m.location.url)&&/Failed to load resource/.test(m.text)));
    if(diagnostics.pageErrors.length||badConsole.length)full.errors.push('SPLIT/STREAM page or console errors: '+diagnostics.pageErrors.length+'/'+badConsole.length);
    full.allowedAssetErrors=diagnostics.httpErrors.filter(r=>allowedAsset(r.path));
  }catch(error){full.errors.push(error.message);write(path.join(out,'failure.json'),{error:error.stack});}
  finally{
    try{await context?.close();await browser?.close();full.gpuLease.browserClosed=!!browser;}catch(error){full.errors.push('browser cleanup: '+error.message);}
    if(server)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
    held=false;release?.();full.gpuLease.released=true;
    if(previousTemp===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=previousTemp;
    if(assets)full.assets=assets.save();
    clearTimeout(deadline);process.removeListener('SIGINT',onSignal);process.removeListener('SIGTERM',onSignal);
  }
  if(full.diagnostics){
    write(path.join(out,'diagnostics.json'),full.diagnostics);
    const bad=full.diagnostics.consoleErrors.filter(m=>!(/^https?:\/\/[^/]+\/assets(?:_lite)?\//.test(m.location.url)&&/Failed to load resource/.test(m.text)));
    if(full.diagnostics.pageErrors.length||bad.length)full.errors.push('page/console audit after cleanup: '+full.diagnostics.pageErrors.length+'/'+bad.length);
  }
  if(full.assetSubstitutions)full.assetSubstitutions=[...new Map(full.assetSubstitutions.map(r=>[r.requested,r])).values()];
  for(const p of PROFILES)if(!full.profiles[p]?.split?.complete||!full.profiles[p]?.stream?.complete)full.errors.push(p+': required split/stream evidence missing');
  full.complete=full.errors.length===0&&environment?.complete===true;full.finishedAt=new Date().toISOString();
  full.evidence={full:path.join(out,'rb1_gpu_full.json'),environment:path.join(out,'env/ring_env_mac.json'),
    environmentSha256:fs.existsSync(path.join(out,'env/ring_env_mac.json'))?sha(fs.readFileSync(path.join(out,'env/ring_env_mac.json'))):null,
    streamInputsSha256:full.streamInputs?.sha256??null};
  write(full.evidence.full,full);
  const small=compact({...full,evidence:{...full.evidence,fullSha256:sha(fs.readFileSync(full.evidence.full))}});
  const bytes=Buffer.from(JSON.stringify(small)+'\n');if(bytes.length>65536)throw Error('compact RB1 GPU exceeds 64 KiB: '+bytes.length);
  fs.writeFileSync(path.join(out,'rb1_gpu.json'),bytes);fs.writeFileSync(path.join(ROOT,'docs/gfx/rb1_gpu.json'),bytes);
  console.log(JSON.stringify({stage:'rb1-finished',complete:full.complete,errors:full.errors,out,bytes:bytes.length}));return small;
}

async function main(args){
  if(args.length===1&&args[0]==='--help'){console.log('node tools/qa/mac/rb1_gpu.mjs --input <R0-ov dir> --out <new evidence dir>');return;}
  const options={};for(let i=0;i<args.length;i+=2){const name={'--input':'input','--out':'out'}[args[i]];
    if(!name||!args[i+1]||args[i+1].startsWith('--')||Object.hasOwn(options,name))throw Error('invalid argument '+args[i]);options[name]=args[i+1];}
  const result=await runRb1Gpu(options);if(!result.complete)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)main(process.argv.slice(2)).catch(e=>{console.error(e.stack);process.exitCode=1;});
