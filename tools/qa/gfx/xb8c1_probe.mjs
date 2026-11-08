// XB8c1 functional probe.  The browser is deliberately owned by this
// orchestrator: card bakes borrow its page and the same page then measures the
// live XB4/XB6/HLOD scene.  SwiftShader numbers are evidence for composition
// and allocation only; they are not a GPU performance certificate.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {performance} from 'node:perf_hooks';
import {bakeCards} from '../../gfx/bake_kit_cards.mjs';
import {decodeCityxDocument} from '../../gfx/cityx_schema.mjs';

const root=path.resolve(new URL('../../../',import.meta.url).pathname);
const sha=b=>createHash('sha256').update(b).digest('hex');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.ogg':'audio/ogg','.mp3':'audio/mpeg','.gz':'application/gzip'};

function serve(rootDir){
  const server=http.createServer((req,res)=>{
    let rel;try{rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
    if(rel.includes('\0')||rel.split('/').includes('..')){res.writeHead(403).end();return;}
    let file=path.join(rootDir,rel==='/'?'index.html':rel.slice(1));
    if(/^\/assets\//.test(rel)&&!fs.existsSync(file))file=path.join(rootDir,rel.replace(/^\/assets\//,'assets_lite/'));
    if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
  });
  return server;
}

function pairedStream({checkpoints,ringKeys,out}){
  const ring=ringKeys.filter(k=>fs.existsSync(path.join(checkpoints,k+'.json.gz'))).sort().slice(0,10);
  const legacy=fs.readdirSync(path.join(root,'content/cityx')).filter(f=>/^[-\d]+_[-\d]+\.json\.gz$/.test(f)).sort().slice(0,10);
  const ringMs=[],legacyMs=[],ringRows=[],legacyRows=[];
  const publishDir=path.join(out,'stream-publish');fs.mkdirSync(publishDir,{recursive:true});
  for(const key of ring){const t=performance.now(),bytes=fs.readFileSync(path.join(checkpoints,key+'.json.gz')),doc=JSON.parse(gunzipSync(bytes));
    // The checkpoint is the compact measured payload. Decode, hash and write a
    // tiny publication record to exercise the complete evidence path.
    const raw=JSON.stringify(doc);const payloadSha=sha(raw);fs.writeFileSync(path.join(publishDir,'ring_'+key.replace(',','_')+'.json'),raw);decodeCityxDocument(doc);ringMs.push(performance.now()-t);ringRows.push({key,bytes:bytes.length,payloadSha});}
  for(const file of legacy){const t=performance.now(),bytes=fs.readFileSync(path.join(root,'content/cityx',file)),doc=JSON.parse(gunzipSync(bytes));
    const raw=JSON.stringify(doc);const payloadSha=sha(raw);fs.writeFileSync(path.join(publishDir,'legacy_'+file.replace('.json.gz','.json')),raw);decodeCityxDocument(doc);legacyMs.push(performance.now()-t);legacyRows.push({file,bytes:bytes.length,payloadSha});}
  return {ringMs,legacyMs,ringRows,legacyRows,complete:ringMs.length===10&&legacyMs.length===10,method:'gzip decode + JSON decode + cityx document validation + local publish write'};
}

async function installPageProbe(page){
  await page.evaluate(async()=>{
    const h=window.__hp,r=h.renderer;h.pinQuality?.(true);h.traffic?.setEnabled?.(false);h.camOcclusion?.(false);if(h.dayNight)h.dayNight.frozen=true;
    const [{beginSplit,tagRoots,subsystemOf},{groundHeightNoDeck},{LM},{geometryBytes,textureBytes}]=await Promise.all([
      import('/js/gfx/subsys.js'),import('/js/terrain.js'),import('/js/mapdata.js'),import('/js/gfx/stats.js')]);
    const hide=()=>{tagRoots(h.scene,h);h.player?.group&&(h.player.group.visible=false);h.player?.blob&&(h.player.blob.visible=false);h.scene.traverse(o=>{const s=subsystemOf(o);if(s==='actors'||s==='traffic'||s==='npc'||o.name==='npc4_local')o.visible=false;});};
    const camera=()=>h._aerialCam||h.camera;
    const look=(x,y,z,tx,tz)=>{const c=camera();c.position.set(x,y,z);c.lookAt(tx,y-.15,tz);c.updateMatrixWorld(true);};
    const place=view=>{h.aerialOff();if(view.kind==='aerial'){h.teleport(0,0);h.aerial(0,0,2600,4200);}else if(view.kind==='c8'){const a=LM.quanhoa,x=a[0]-63,z=a[1]+63;h.teleport(x,z,1.3,.14,.1);look(x,groundHeightNoDeck(x,z)+300,z,a[0],a[1]);}else{const a=view.angle,x=1700*Math.sin(a),z=1700*Math.cos(a);h.teleport(x,z,a+Math.PI,.08,.1);look(x,groundHeightNoDeck(x,z)+24,z,0,0);}hide();return {id:view.id,camera:camera().matrixWorld.toArray(),position:camera().position.toArray()};};
    const renderFrame=async pose=>{const c=camera();c.matrixWorld.fromArray(pose.camera);c.position.fromArray(pose.position);c.updateMatrixWorld(true);h.world?.updateDynMatrices?.();h.horizonCity?.update(c,h.dayNight?.night??0,.5);h.cityx?.update?.(h.pState.pos,c,h.dayNight?.night??0,.5,[]);tagRoots(h.scene,h);r.info.autoReset=false;r.info.reset();const split=beginSplit(h.scene,r);try{if(h.post?.composer){h.post.scenePass.camera=c;h.post.composer.render(0);}else r.render(h.scene,c);}finally{const parts=split.finish();const sums={water:{calls:0,tris:0},sky:{calls:0,tris:0},hlod:{calls:0,tris:0}};for(const name of Object.keys(sums)){const row=parts[name]??{};sums[name].calls=(row.callsMain??0)+(row.callsShadow??0);sums[name].tris=(row.trisMain??0)+(row.trisShadow??0);}let geo=0,tex=0,gs=new Set(),ts=new Set();h.scene.traverse(o=>{if(o.geometry&&!gs.has(o.geometry)){gs.add(o.geometry);geo+=geometryBytes(o.geometry);}for(const m of [o.material].flat().filter(Boolean))for(const v of Object.values(m))if(v?.isTexture&&!ts.has(v)){ts.add(v);tex+=textureBytes(v);}});return {pose,parts,sums,allocation:{geometryBytes:geo,textureBytes:tex,rendererMemory:{...r.info.memory}},systems:{xb4:h.gfx?.xb4?.info?.()??null,water:[...ts].filter(t=>t.userData?.xb6Water).length,hlod:h.horizonCity?.stats?.()??null,cityx:h.cityx?.stats?.()??null}};}};
    window.__xb8c1Probe={place,async capture(view){const pose=place(view),frames=[];for(let i=0;i<4;i++){await new Promise(requestAnimationFrame);frames.push(await renderFrame(pose));}return {view:view.id,frames};}};
  });
}

async function bootProfile(page,origin,profile){
  const url=origin+'/index.html?quality=lite&qa=1&qaTier=0&qaProfile='+profile+'&gfx2=sky,light,weather,water&cityx=1&timefreeze=1&time=15&weather=clear&traffic=off&aq=0';
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:300000});
  await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:600000});
  await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const solo=document.getElementById('mpSolo');if(solo&&!solo.disabled)solo.click();else document.getElementById('startBtn')?.click();});
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000});
  await sleep(2500);await installPageProbe(page);
  const views=[{id:'C8',kind:'c8'},...Array.from({length:4},(_,i)=>({id:'compass_'+i,kind:'compass',angle:i*Math.PI/2})),{id:'aerial',kind:'aerial'}];
  const captures=[];for(const view of views)captures.push(await page.evaluate(v=>window.__xb8c1Probe.capture(v),view));
  const frames=captures.flatMap(c=>c.frames),system=captures.at(-1)?.frames.at(-1)?.systems??null;
  return {profile,url,views:captures.map(c=>({id:c.view,frames:c.frames.length})),frames:frames.map(f=>f.sums),allocations:frames.map(f=>f.allocation),systems,pass:frames.length===24&&frames.every(f=>Object.values(f.sums).every(s=>Number.isFinite(s.calls)&&Number.isFinite(s.tris)))};
}

export async function runRingProbe({out='/work/evidence/xb8c1/scale/probe',profiles=['T3','T2','T2M','T1','T0'],inputs=[],selectedKeys=[],ringCells=[],checkpoints,ringData,partition}={}){
  fs.mkdirSync(out,{recursive:true});const started=new Date().toISOString(),result={schema:'hp.gfx.xb8c1-probe/1',startedAt:started,profiles:{},selectedKeys:selectedKeys.slice(0,40),bake:null,stream:null,browserSessions:0,pass:false,notes:['SwiftShader is functional/allocation evidence only; XH3 must repeat timing on real devices.']};
  let browser,context,page,server;
  try{
    const {chromium}=await import(process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs');
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--no-first-run','--disable-sync','--mute-audio']});result.browserSessions=1;
    context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:512}});page=await context.newPage();
    try{result.bake=selectedKeys.length?await bakeCards({out:path.join(out,'bake'),inputs,keys:selectedKeys.slice(0,40),catalog:JSON.parse(fs.readFileSync(path.join(root,'content/gfx/materials.json'))),page,maxKeys:40}):{pass:true,cards:0,coverage:0,reason:'no delta keys'};}
    catch(e){result.bake={pass:false,cards:0,error:e.stack,coverage:0};}
    server=serve(root);await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const origin='http://127.0.0.1:'+server.address().port;
    const pageErrors=[],consoleErrors=[];page.on('pageerror',e=>pageErrors.push(e.stack||String(e)));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
    for(const profile of profiles){try{const p=await bootProfile(page,origin,profile);p.pageErrors=pageErrors.splice(0);p.consoleErrors=consoleErrors.splice(0);result.profiles[profile]=p;}catch(e){result.profiles[profile]={profile,frames:[],pass:false,error:e.stack,pageErrors:pageErrors.splice(0),consoleErrors:consoleErrors.splice(0)};}}
  }catch(e){result.error=e.stack;}
  finally{try{result.stream=pairedStream({checkpoints,ringKeys:ringCells.map(c=>c.key??c),out});}catch(e){result.stream={complete:false,error:e.stack,ringMs:[],legacyMs:[]};}await page?.close().catch(()=>{});await context?.close().catch(()=>{});await browser?.close().catch(()=>{});await new Promise(resolve=>server?.close(resolve));}
  result.pass=!!result.bake?.pass&&Object.values(result.profiles).length===profiles.length&&Object.values(result.profiles).every(p=>p.pass)&&result.stream?.complete===true;fs.writeFileSync(path.join(out,'probe.json'),JSON.stringify(result,null,2)+'\n');return result;
}

if(process.argv[1]&&new URL('file:'+path.resolve(process.argv[1])).href===import.meta.url){throw Error('Import runRingProbe from ring_scale.mjs or a QA driver');}
