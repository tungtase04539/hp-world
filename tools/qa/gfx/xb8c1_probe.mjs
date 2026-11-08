// XB8c1 functional probe.  The browser is deliberately owned by this
// orchestrator: card bakes borrow its page and the same page then measures the
// live XB4/XB6/HLOD scene.  SwiftShader numbers are evidence for composition
// and allocation only; they are not a GPU performance certificate.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {performance} from 'node:perf_hooks';
import {bakeCards} from '../../gfx/bake_kit_cards.mjs';
import {withPage} from './xb2b_probe.mjs';
import {decodeCityxDocument,decodeCityxBuffer} from '../../gfx/cityx_schema.mjs';
import {atomicJSON} from '../../gfx/ring_lib/checkpoint.mjs';
import * as THREE from '../../../lib/three.module.js';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.ogg':'audio/ogg','.mp3':'audio/mpeg','.gz':'application/gzip'};

function serve(rootDir,remapped){
  const server=http.createServer((req,res)=>{
    let rel;try{rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
    if(rel.includes('\0')||rel.split('/').includes('..')){res.writeHead(403).end();return;}
    let file=path.join(rootDir,rel==='/'?'index.html':rel.slice(1));
    if(/^\/assets\//.test(rel)&&!fs.existsSync(file)){const lite=path.join(rootDir,rel.replace(/^\/assets\//,'assets_lite/'));if(fs.existsSync(lite)){remapped.add(rel);file=lite;}}
    if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
  });
  return server;
}

// Diagnostic CPU lower bound only. No renderer/consumer for the new b1 wire is
// exported by the legacy loader yet, so these numbers must never be treated as
// runtime upload timings. In particular a compact checkpoint is NOT a payload.
export function pairedStream({ringCells,profiles}){
  const ring=ringCells.filter(c=>c.payloads?.main).sort((a,b)=>a.key.localeCompare(b.key)).slice(0,10);
  if(ring.length!==10)throw Error('10 retained real b1 ring payloads required; compact checkpoints are not stream payloads');
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'content/cityx/manifest.json')));
  const legacy=manifest.tiles.slice().sort((a,b)=>a.buildings-b.buildings||a.key.localeCompare(b.key));
  const chosen=Array.from({length:10},(_,i)=>legacy[Math.floor((i+.5)*legacy.length/10)]);
  const measure=(file,profile,fullFile)=>{
    const bytes=fs.readFileSync(file),start=performance.now(),packed=JSON.parse(gunzipSync(bytes)),doc=decodeCityxDocument(packed);
    const full=fullFile&&['T3','T2'].includes(profile)?decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(fullFile))),packed):null;
    const chunks=Object.values(doc.meshes),lod=profile==='T0'?doc.kit?.lod2:full?.lod1??doc.kit?.lod1;
    if(lod)chunks.push(...lod.entries.flatMap(e=>e.chunks));
    const group=new THREE.Group(),scene=new THREE.Scene(),material=new THREE.MeshBasicMaterial(),geometries=[];
    let allocatedBytes=0;
    try{for(const chunk of chunks){const g=new THREE.BufferGeometry();geometries.push(g);
      for(const [key,descriptor]of Object.entries(chunk))if(descriptor?.data&&descriptor.type){const array=decodeCityxBuffer(descriptor),name=({positions:'position',normals:'normal',uvs:'uv',colors:'color'})[key]??key;allocatedBytes+=array.byteLength;const a=new THREE.BufferAttribute(array,descriptor.size,key==='color'||key==='colors');name==='index'?g.setIndex(a):g.setAttribute(name,a);}
      if(!g.attributes.position)throw Error('stream payload contains no actual position buffer');g.computeBoundingBox();g.computeBoundingSphere();group.add(new THREE.Mesh(g,material));}
      scene.add(group);scene.updateMatrixWorld(true);const ms=performance.now()-start;return {ms,bytes:bytes.length,allocatedBytes,meshes:group.children.length,payloadSha256:sha(bytes)};
    }finally{scene.remove(group);for(const g of geometries)g.dispose();material.dispose();}
  };
  const result={complete:false,budgetEligible:false,method:'diagnostic CPU decode + actual b1 buffers + Three geometry bounds + scene publication; excludes material resolution and GPU upload',profiles:{}};
  for(const profile of profiles){const pairs=[];for(let i=0;i<10;i++){
    const a=()=>measure(ring[i].payloads.main,profile,ring[i].payloads.full),b=()=>measure(path.join(root,'content/cityx',chosen[i].file),profile);
    let r,l;if(i%2){l=b();r=a();}else{r=a();l=b();}pairs.push({ringKey:ring[i].key,legacyKey:chosen[i].key,order:i%2?'legacy-ring':'ring-legacy',ring:r,legacy:l});
  }result.profiles[profile]={complete:false,ringMs:pairs.map(p=>p.ring.ms),legacyMs:pairs.map(p=>p.legacy.ms),pairs};}
  return result;
}

export async function bakedReviews(page,bakeDir,inputs,out){
  const cards=JSON.parse(fs.readFileSync(path.join(bakeDir,'catalog.json')));cards.published=true;
  for(const set of cards.sets)for(const files of Object.values(set.files))for(const variant of ['full','lite'])files[variant]='/__xb2b_cards/'+files[variant];
  const result=await withPage({reuse:page,out:path.join(out,'review'),cardRoot:bakeDir},page=>page.evaluate(async data=>{
    const result=await window.runProbe(data),names=new Set(['T1_day_0_l1','T1_night_0_l1','T1_far_night_0_l1']);
    result.images=result.images.filter(im=>names.has(im.name));return result;
  },{inputs,cards,manifest:{version:1,files:[],rows:[]},qa:{profiles:['T1'],phases:['near','far'],conditions:[{id:'day',hour:12,wet:0},{id:'night',hour:20,wet:0}],angles:[0]}}));
  for(const im of result.images??[]){const file=path.join(out,im.name+'.png');fs.writeFileSync(file,Buffer.from(im.data.split(',')[1],'base64'));im.file=file;delete im.data;}
  result.scope='existing XB2b review harness; failures and blank images are retained, never accepted as art review';
  atomicJSON(path.join(out,'review.json'),result);return result;
}

export async function coreArtReview({out='/work/evidence/xb8c1ff/art',world=true,timeoutMs=180000}={}){
  const {coreInputs,planCards}=await import('../../gfx/bake_kit_cards.mjs');
  const {summaryFromRun,sourceFingerprints}=await import('../../gfx/ring_budget.mjs');
  const {execFileSync}=await import('node:child_process');
  const materials=JSON.parse(fs.readFileSync(path.join(root,'content/gfx/materials.json'))),{inputs}=coreInputs();
  const candidates=inputs.filter(i=>i.kitRaw.family==='tube_old'&&i.rec.floors>=3).sort((a,b)=>a.rec.index-b.rec.index);
  const input=candidates[0];if(!input)throw Error('no core art-review input');
  const planned=await planCards({inputs:[input],materials}),keys=planned.sets.flatMap(s=>s.layers.map(l=>l.key));
  if(keys.length>40)throw Error('core review exceeds the caller bake limit');
  const ledgerFile=path.join(path.dirname(out),'ledger.json');
  const run=fs.existsSync(ledgerFile)?JSON.parse(fs.readFileSync(ledgerFile)):{schema:'hp.gfx.ring-scale/1',base:execFileSync('git',['rev-list','--max-parents=0','HEAD'],{cwd:root,encoding:'utf8'}).trim(),baseMessage:'base',expectedCells:1632,completedCells:0};
  run.fingerprints=sourceFingerprints();run.artReview={scope:'existing core building; no licensed ring footprint inferred',input:input.rec.id,index:input.rec.index,keys};
  const probe=await runRingProbe({out,inputs:[input],selectedKeys:keys,world,timeoutMs,workersJoined:true,
    onProgress:value=>{run.probe=value;atomicJSON(ledgerFile,run);atomicJSON(path.join(path.dirname(out),'summary.json'),summaryFromRun(run));}});
  return probe;
}

async function installPageProbe(page){
  await page.evaluate(async()=>{
    const h=window.__hp,r=h.renderer;h.pinQuality?.(true);h.traffic?.setEnabled?.(false);h.camOcclusion?.(false);if(h.dayNight)h.dayNight.frozen=true;
    const [{beginSplit,tagRoots,subsystemOf},{groundHeightNoDeck},{LM},{geometryBytes,textureBytes}]=await Promise.all([
      import('/js/gfx/subsys.js'),import('/js/terrain.js'),import('/js/mapdata.js'),import('/js/gfx/stats.js')]);
    const systems=()=>({xb4:h.gfx?.xb4?.info?.()??null,water:h.gfx?.water?.state?.()??null,hlod:h.horizonCity?.stats?.()??null,cityx:h.cityx?.stats?.()??null});
    const allocation=()=>{
      const gs=new Set(),bs=new Set(),ts=new Set(),seen=new Set();let geo=0,tex=0;
      const visit=value=>{if(!value||typeof value!=='object'||seen.has(value))return;seen.add(value);
        if(value.isTexture){if(!ts.has(value)){ts.add(value);tex+=textureBytes(value);}return;}
        if(ArrayBuffer.isView(value)||value instanceof ArrayBuffer)return;
        if(value.isObject3D||value.isBufferGeometry)return;
        for(const [key,v]of Object.entries(value))if(!['parent','renderer','scene','userData'].includes(key))visit(v);
      };
      tagRoots(h.scene,h);h.scene.traverse(o=>{
        if(!['water','sky','hlod'].includes(subsystemOf(o)))return;
        if(o.geometry&&!gs.has(o.geometry)){gs.add(o.geometry);geo+=geometryBytes(o.geometry,bs);}
        for(const m of [o.material].flat().filter(Boolean))visit(m);
      });visit(h.scene.environment);
      return {allocatedBytes:geo+tex,geometryBytes:geo,textureBytes:tex,scope:'environment scene geometries and material/uniform textures, deduplicated; private render targets not exposed',complete:false};
    };
    const place=view=>{h.aerialOff();let c;
      if(view.kind==='aerial'){h.teleport(0,0);h.aerial(0,0,2600,4200);c=h._aerialCam;}
      else {let x,z,y,tx=0,tz=0;if(view.kind==='c8'){const a=LM.quanhoa;x=a[0]-63;z=a[1]+63;y=groundHeightNoDeck(x,z)+24;tx=a[0];tz=a[1];}else{x=1700*Math.sin(view.angle);z=1700*Math.cos(view.angle);y=groundHeightNoDeck(x,z)+24;}
        h.teleport(x,z,0,.08,.1);c=h.camera;c.position.set(x,y,z);c.lookAt(tx,y-.15,tz);c.updateMatrixWorld(true);
      }
      return {position:c.position.toArray(),quaternion:c.quaternion.toArray(),aerial:!!h._aerialCam};
    };
    window.__xb8c1Probe={async capture(view){
      const pose=place(view),frames=[],oldAutoReset=r.info.autoReset;let split,seen=0;
      return await new Promise((resolve,reject)=>{
        let offFrame,offRendered;const timer=setTimeout(()=>{cleanup();reject(Error('environment frame timeout '+view.id));},120000);
        const cleanup=()=>{clearTimeout(timer);offFrame?.();offRendered?.();split?.finish();r.info.autoReset=oldAutoReset;};
        offFrame=h.hooks.on('frame',()=>{const c=h._aerialCam||h.camera;c.position.fromArray(pose.position);c.quaternion.fromArray(pose.quaternion);c.updateMatrixWorld(true);
          tagRoots(h.scene,h);h.player?.group&&(h.player.group.visible=false);h.player?.blob&&(h.player.blob.visible=false);
          r.info.autoReset=false;r.info.reset();split=beginSplit(h.scene,r);
        });
        offRendered=h.hooks.on('rendered',()=>{if(!split)return;const parts=split.finish();split=null;
          if(++seen<=2)return;const sums={};for(const name of ['water','sky','hlod']){const row=parts[name];sums[name]={calls:row.callsMain+row.callsShadow,tris:row.trisMain+row.trisShadow};}
          frames.push({pose,parts,sums,allocation:allocation(),systems:systems()});
          if(frames.length===4){cleanup();resolve({view:view.id,frames});}
        });
      });
    }};
  });
}

async function bootProfile(page,origin,profile,{timeoutMs=300000,onCapture=()=>{}}={}){
  const tier=({T3:3,T2:2,T2M:1,T1:1,T0:0})[profile];
  const url=origin+'/index.html?quality=lite&qa=1&qaTier='+tier+'&qaProfile='+profile+'&gfx2=sky,light,weather,water&cityx=1&timefreeze=1&time=15&weather=clear&traffic=off&aq=0';
  page.setDefaultTimeout(timeoutMs);await page.goto(url,{waitUntil:'domcontentloaded',timeout:timeoutMs});
  await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:timeoutMs});
  await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const solo=document.getElementById('mpSolo');if(solo&&!solo.disabled)solo.click();else document.getElementById('startBtn')?.click();});
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:timeoutMs});
  await installPageProbe(page);
  const identity=await page.evaluate(()=>{const h=window.__hp,gl=h.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return {tier:h.tier,gpu:h.gpu,profile:h.gfx?.profile?.id,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),webgl:gl.getParameter(gl.VERSION)};});
  const views=[{id:'C8',kind:'c8'},...Array.from({length:4},(_,i)=>({id:'compass_'+i,kind:'compass',angle:i*Math.PI/2})),{id:'aerial',kind:'aerial'}];
  const captures=[];for(const view of views){captures.push(await page.evaluate(v=>window.__xb8c1Probe.capture(v),view));onCapture({profile,captures,identity});}
  const frames=captures.flatMap(c=>c.frames),systems=frames.at(-1)?.systems??null;
  const environment={frames:frames.map(f=>f.sums),allocationSamples:frames.map(f=>f.allocation),allocationComplete:frames.every(f=>f.allocation.complete)};
  // Unexposed private targets cannot become a numeric passing allowance.
  if(environment.allocationComplete)environment.allocatedBytes=Math.max(...frames.map(f=>f.allocation.allocatedBytes));
  return {profile,url,identity,views:captures.map(c=>({id:c.view,frames:c.frames.length})),captures,environment,systems,
    pass:frames.length===24&&identity.profile===profile&&!!systems?.xb4&&!!systems?.water&&frames.every(f=>Object.values(f.sums).every(s=>Number.isFinite(s.calls)&&Number.isFinite(s.tris)))};
}

export async function runRingProbe({out='/work/evidence/xb8c1ff/scale/probe',profiles=['T3','T2','T2M','T1','T0'],inputs=[],selectedKeys=[],ringCells=[],workersJoined=false,world=true,timeoutMs=300000,reviewInputs=inputs.slice(0,1),onProgress=()=>{}}={}){
  if(!workersJoined)throw Error('Join all generation workers before opening Chromium');
  fs.mkdirSync(out,{recursive:true});const started=new Date().toISOString(),result={schema:'hp.gfx.xb8c1-probe/1',startedAt:started,profiles:{},selectedKeys:selectedKeys.slice(0,40),bake:null,stream:null,browserSessions:0,pass:false,notes:['SwiftShader is functional/allocation evidence only; XH3 must repeat timing on real devices.']};
  let browser,context,page,server;const remapped=new Set();
  const save=()=>{atomicJSON(path.join(out,'probe.json'),result);onProgress(result);};save();
  try{
    const {chromium}=await import(process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs');
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--no-first-run','--disable-sync','--mute-audio']});result.browserSessions=1;save();
    context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:512}});page=await context.newPage();
    try{result.bake=selectedKeys.length?await bakeCards({out:path.join(out,'bake'),inputs,keys:selectedKeys.slice(0,40),catalog:JSON.parse(fs.readFileSync(path.join(root,'content/gfx/materials.json'))),page,maxKeys:40}):{pass:true,cards:0,coverage:0,reason:'no delta keys'};}
    catch(e){result.bake={pass:false,cards:0,error:e.stack,coverage:0};}save();
    if(result.bake?.cards&&fs.existsSync(path.join(out,'bake/catalog.json')))try{result.review=await bakedReviews(page,path.join(out,'bake'),reviewInputs,out);}catch(e){result.review={pass:false,error:e.stack};}save();
    if(world){server=serve(root,remapped);await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const origin='http://127.0.0.1:'+server.address().port;
      const pageErrors=[],consoleErrors=[],requests=[];page.on('pageerror',e=>pageErrors.push(e.stack||String(e)));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});page.on('response',r=>{if(r.status()>=400)requests.push({url:r.url(),status:r.status()});});page.on('requestfailed',r=>requests.push({url:r.url(),error:r.failure()?.errorText}));
      for(const profile of profiles){try{const p=await bootProfile(page,origin,profile,{timeoutMs,onCapture:data=>atomicJSON(path.join(out,profile+'-frames.json'),data)});p.pageErrors=pageErrors.splice(0);p.consoleErrors=consoleErrors.splice(0);p.requests=requests.splice(0);p.pass&&=p.pageErrors.length===0&&p.consoleErrors.length===0&&p.requests.length===0;result.profiles[profile]=p;}catch(e){result.profiles[profile]={profile,frames:[],pass:false,error:e.stack,pageErrors:pageErrors.splice(0),consoleErrors:consoleErrors.splice(0),requests:requests.splice(0)};}save();if(!browser.isConnected()||page.isClosed()){result.notes.push('Browser/page closed: unmeasured profiles remain missing.');break;}}
    }
  }catch(e){result.error=e.stack;}
  finally{try{result.stream=pairedStream({ringCells,profiles});}catch(e){result.stream={complete:false,error:e.stack,profiles:{}};}result.liteAssetSubstitutions=[...remapped].sort();await page?.close().catch(()=>{});await context?.close().catch(()=>{});await browser?.close().catch(()=>{});result.browserClosed=!!browser;if(server)await new Promise(resolve=>server.close(resolve));save();}
  result.pass=!!result.bake?.pass&&Object.values(result.profiles).length===profiles.length&&Object.values(result.profiles).every(p=>p.pass)&&result.stream?.complete===true;fs.writeFileSync(path.join(out,'probe.json'),JSON.stringify(result,null,2)+'\n');return result;
}

if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  if(!process.argv.includes('--art-review'))throw Error('Import runRingProbe from ring_scale.mjs, or use --art-review for existing core data only');
  const args=process.argv.slice(2),get=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
  try{const result=await coreArtReview({out:path.resolve(get('--out','/work/evidence/xb8c1ff/art')),world:!args.includes('--no-world'),timeoutMs:Number(get('--timeout-ms','180000'))});console.log(JSON.stringify({bake:result.bake?.pass,review:result.review?.pass,browserSessions:result.browserSessions,profiles:Object.fromEntries(Object.entries(result.profiles).map(([p,r])=>[p,r.pass])),pass:result.pass}));if(!result.pass)process.exitCode=2;}catch(e){console.error(e.stack);process.exitCode=1;}
}
