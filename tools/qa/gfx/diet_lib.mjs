import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const toolRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const arg = (key, fallback, argv = process.argv.slice(2)) => { const i=argv.indexOf('--'+key); return i<0?fallback:argv[i+1]; };
export const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
export function viewsFor(root, kind) {
  const std=JSON.parse(fs.readFileSync(path.join(root,'tools/qa/views_std.json')));
  if (kind==='std') return std;
  if (kind!=='d13') return JSON.parse(fs.readFileSync(kind));
  return [...std, ...[0,1].map(i=>({id:`high_${i}`,kind:'cam',x:0,z:-400*i,yaw:0.5+i,pitch:0.8,dist:1500})),
    ...Array.from({length:8},(_,i)=>({id:`far_${i}`,kind:'cam',x:[0,0,-600,1300][i%4],z:[0,-1200,300,-700][i%4],yaw:i*Math.PI/4,pitch:0.65,dist:4200,time:i===7?0.9:0.55})),
    ...[[826,-172.9,0],[-1066.7,197.3,Math.PI/2],[-469.9,83,Math.PI],[206.4,-407.9,3*Math.PI/2],[-61.2,-769.3,0.8]].map(([x,z,yaw],i)=>({id:`street_extra_${i}`,kind:'cam',x,z,yaw,pitch:0.02,dist:0.1}))];
}
export async function openBox({root,tier,extra,viewport,report,save}) {
  const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
  const fallbacks=new Set(), missing=new Set();
  const assetRoot=process.env.DIET_ASSET_ROOT || toolRoot;
  const server=http.createServer((req,res)=>{
    let rel; try { rel=decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, ''); } catch { res.writeHead(400).end();return; }
    if(rel.split('/').includes('..') || rel.includes('\0')){res.writeHead(403).end();return;}
    if(!rel)rel='index.html';
    let file=path.join(root,rel);
    // Base worktrees contain no untracked payloads; share only assets, never source.
    if(!fs.existsSync(file) && /^assets(_lite)?\//.test(rel)) file=path.join(assetRoot,rel);
    if(!fs.existsSync(file) && /^assets\//.test(rel)) { const lite=path.join(assetRoot,rel.replace(/^assets\//,'assets_lite/')); if(fs.existsSync(lite)){file=lite;fallbacks.add(rel);} }
    if(!fs.existsSync(file) && /^tools\/qa\/gfx\/diet_[a-z]+\.mjs$/.test(rel)) file=path.join(toolRoot,rel);
    if(!fs.existsSync(file)||!fs.statSync(file).isFile()){missing.add(rel);res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Length':fs.statSync(file).size,'Cache-Control':'no-store'});
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin=`http://127.0.0.1:${server.address().port}`;
  const {chromium}=await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,timeout:180000,args:[
    '--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  report.chromium=browser.version();
  const ctx=await browser.newContext({viewport,deviceScaleFactor:1,serviceWorkers:'block'});
  await ctx.addInitScript(()=>{let state=314159;Math.random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
    const nativeRAF=window.requestAnimationFrame.bind(window),nativeCancel=window.cancelAnimationFrame.bind(window),pending=new Map();let paused=false,serial=0;
    window.requestAnimationFrame=fn=>{const id=++serial,entry={fn,handle:null};pending.set(id,entry);if(!paused)entry.handle=nativeRAF(t=>{if(paused){entry.handle=null;return;}pending.delete(id);fn(t);});return id;};
    window.cancelAnimationFrame=id=>{const e=pending.get(id);if(e?.handle)nativeCancel(e.handle);pending.delete(id);};
    window.__dietQA={step(){const jobs=[...pending.values()];pending.clear();for(const e of jobs){if(e.handle)nativeCancel(e.handle);e.fn(performance.now());}},pause(){paused=true;for(const e of pending.values()){if(e.handle)nativeCancel(e.handle);e.handle=null;}},resume(){paused=false;for(const [id,e]of pending)if(!e.handle)e.handle=nativeRAF(t=>{if(paused){e.handle=null;return;}pending.delete(id);e.fn(t);});}};
});
  const pg=await ctx.newPage();pg.setDefaultTimeout(300000);
  pg.on('pageerror',e=>report.errors.push(e.message));
  pg.on('console',m=>{if(m.type()==='error')report.consoleErrors.push(m.text().slice(0,400));if(/\[world\]|\[gfx\/diet\]/.test(m.text()))report.buildLog.push(m.text());});
  pg.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText||''))report.failedRequests.push({path:new URL(r.url()).pathname,error:r.failure()?.errorText});});
  // Never request external assets in the box. Local payload fallback is explicit in the report.
  await ctx.route('**/*',route=>route.request().url().startsWith(origin)||/^(data|blob):/.test(route.request().url())?route.continue():route.abort());
  report.url=`${origin}/index.html?qa=1&qaTier=${tier}&perfstatic=1&timefreeze=1&time=13.2&weather=clear&traffic=off&aq=0&seed=314159${extra}`;
  const t=Date.now();report.harness={raf:'paused; one game update per view',settleMs:1800,mainScissorWithComposer:true,waitLandmarks:true};report.phase='boot';save();
  const progress=setInterval(save,30000);
  try {
    await pg.goto(report.url,{waitUntil:'domcontentloaded',timeout:300000});
    await pg.waitForFunction(()=>!!window.__hp?.teleport,{},{timeout:900000,polling:1000});
    report.bootMs=Date.now()-t;report.phase='wait world';save();
    await pg.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),{},{timeout:900000,polling:1000});
    report.phase='enter solo';save();
    await pg.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const solo=document.getElementById('mpSolo');(solo&&!solo.disabled&&getComputedStyle(solo).display!=='none'?solo:document.getElementById('startBtn'))?.click();});
    await pg.waitForFunction(()=>!document.getElementById('titleScreen')||document.getElementById('titleScreen').classList.contains('hidden'),{},{timeout:300000,polling:1000});
    report.phase='entered';save();
    Object.assign(report,await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,bootProfile:__hp.bootProfile,perfStatic:__hp.perfStatic})));
    if(report.tier!==tier)throw Error(`tier ${report.tier} != ${tier}`);
    await pg.evaluate(()=>{__hp.pinQuality();for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','gpuWarn']){const e=document.getElementById(id);if(e)e.style.display='none';}});
    // Stop unsolicited frames; execute a fixed number of game updates per view.
    // This keeps SwiftShader from queueing frames faster than it can rasterize them.
    await pg.evaluate(()=>window.__dietQA.pause());
    report.phase='wait landmarks';save();
    await pg.evaluate(async()=>{await window.__hp.world.lmProc?.done;});
    await sleep(4000);
    return {pg,async close(){clearInterval(progress);report.assetFallbacks=[...fallbacks];report.missing=[...missing];await browser.close();await new Promise(resolve=>server.close(resolve));}};
  } catch(e){clearInterval(progress);await browser.close();server.close();throw e;}
}
export async function setupView(pg,v,{horizonTimeoutMs=90000}={}) {
  // Copied from d13.mjs, deliberately independent of its hardware-GPU launcher.
  await pg.evaluate(v=>{const hp=window.__hp;hp.weather.force('clear',true);hp.setTime(v.time??0.55);hp.camOcclusion(false);hp.traffic.setEnabled(false);
    if(hp.world.trees?.uniforms?.uWind)hp.world.trees.uniforms.uWind.value=0;
    if(v.kind==='aerial')hp.aerial(v.x,v.z,v.half||400);else{hp.aerialOff();hp.teleport(v.X??v.x,v.Z??v.z,v.kind==='pano'?-v.h*Math.PI/180:v.yaw,v.pitch??0.02,v.dist??0.1);}hp.player.group.visible=false;
  },v);await sleep(1800);
  const horizon=await pg.evaluate(async timeoutMs=>{
    const h=window.__hp,start=performance.now();
    if(!h.horizonCity)return {settled:true,state:'absent',resident:0,pending:0,waitMs:0};
    const cam=h._aerialCam||h.camera,night=h.dayNight.night;
    for(;;){
      // Paused game time never reaches the streamer's 0.5 s queue threshold.
      // Drain the same measured camera before the single simulation step.
      h.horizonCity.update(cam,night,.5);
      await new Promise(resolve=>setTimeout(resolve,20));
      const s=h.horizonCity.stats(),waitMs=performance.now()-start;
      const settled=!s.enabled||s.state==='error'||(h.horizonCity.ready&&!s.pending);
      const result={settled,state:s.state,resident:s.resident,pending:s.pending,waitMs};
      if(settled)return result;
      if(waitMs>=timeoutMs){console.warn('[gfx/diet] horizon residency timed out',result);return result;}
    }
  },horizonTimeoutMs);
  await pg.evaluate(()=>{
    // Advance simulation/culling while suppressing just the redundant GPU render.
    // scene.onBeforeRender owns trees/props LOD and still runs on both measured passes.
    const h=window.__hp,r=h.renderer,render=r.render,composer=h.post.composer,compose=composer?.render;
    r.render=()=>{};if(composer)composer.render=()=>{};
    try{window.__dietQA.step();}finally{r.render=render;if(composer)composer.render=compose;}
    h.player.group.visible=false;
  });
  return {horizon};
}
export async function measure(pg,attrib) {
  return pg.evaluate(async attrib=>{
    const {classifier,prefix,blocker}=await import('/tools/qa/gfx/diet_classify.mjs');
    const h=window.__hp,r=h.renderer,s=h.scene,c=h._aerialCam||h.camera;
    const classify=classifier(h),far=new Set(h.world.farHideList.map(e=>e[0])),saved=[],rows=new Map(),drawn=new Set();let submitted=0;
    const shadow=r.shadowMap.enabled,auto=r.info.autoReset;
    const oldScissor=r.getScissor(new h.THREE.Vector4()),oldScissorTest=r.getScissorTest();
    try {
      s.traverse(o=>{if(!(o.isMesh||o.isLine||o.isPoints||o.isSprite))return;
        const b=o.onBeforeRender,a=o.onAfterRender,ob=Object.hasOwn(o,'onBeforeRender'),oa=Object.hasOwn(o,'onAfterRender');let calls,tris;
        o.onBeforeRender=function(...args){b.apply(this,args);calls=r.info.render.calls;tris=r.info.render.triangles;submitted++;};
        o.onAfterRender=function(...args){a.apply(this,args);const dc=r.info.render.calls-calls,dt=r.info.render.triangles-tris;if(!dc)return;drawn.add(o);
          if(attrib){const m=args[4]||o.material;const rec={subsystem:classify(o),className:o.type,prefix:prefix(o.name),materialType:m?.type,materialUUID:m?.uuid?.slice(0,8),transparent:!!m?.transparent,castShadow:o.castShadow,isInstanced:!!o.isInstancedMesh,count:o.isInstancedMesh?o.count:1,mergeBlocker:blocker(o,far),parent:o.parent?.name||'',materialName:m?.name||'',shaderHook:m?.onBeforeCompile!==h.THREE.Material.prototype.onBeforeCompile,geometryUUID:o.geometry?.uuid?.slice(0,8),attrs:Object.keys(o.geometry?.attributes||{}).sort().join(','),noCull:!!o.userData.noCull};
            const key=JSON.stringify(rec);const row=rows.get(key)||{...rec,calls:0,tris:0,meshes:0};row.calls+=dc;row.tris+=dt;row.meshes++;rows.set(key,row);}};
        saved.push(()=>{if(ob)o.onBeforeRender=b;else delete o.onBeforeRender;if(oa)o.onAfterRender=a;else delete o.onAfterRender;});});
      r.shadowMap.enabled=false;r.info.autoReset=true;
      // Same camera/frustum/program/geometry; suppress redundant main-pass fragments
      // when the full composer render below supplies the screenshot.
      if(h.post.composer){r.setScissor(0,0,1,1);r.setScissorTest(true);}
      r.render(s,c);
      const main={calls:r.info.render.calls,triangles:r.info.render.triangles,meshesRendered:drawn.size,objectsSubmitted:submitted};
      saved.forEach(f=>f());saved.length=0;r.shadowMap.enabled=shadow;
      r.setScissor(oldScissor);r.setScissorTest(oldScissorTest);
      let fullPipeline;
      if(!h.post.composer&&!shadow)fullPipeline={calls:main.calls,triangles:main.triangles,forcedShadowRefresh:false};
      else{r.info.autoReset=false;r.info.reset();if(shadow)r.shadowMap.needsUpdate=true;
        if(h.post.composer){h.post.scenePass.camera=c;h.post.composer.render();}else r.render(s,c);
        fullPipeline={calls:r.info.render.calls,triangles:r.info.render.triangles,forcedShadowRefresh:shadow};
      }
      const pixel=new Uint8Array(4);r.getContext().readPixels(0,0,1,1,r.getContext().RGBA,r.getContext().UNSIGNED_BYTE,pixel);
      const buffers=new Set();let geometryBytesEstimate=0,objects=0,visibleObjects=0,emptyInstances=0;const inventory=new Map();
      s.traverse(o=>{objects++;if(o.visible)visibleObjects++;if(o.isInstancedMesh&&o.count===0)emptyInstances++;
        if(o.geometry)for(const a of [...Object.values(o.geometry.attributes),o.geometry.index].filter(Boolean)){const ar=(a.isInterleavedBufferAttribute?a.data:a).array;if(ar&&!buffers.has(ar.buffer)){buffers.add(ar.buffer);geometryBytesEstimate+=ar.buffer.byteLength;}}
        if(attrib&&o.isMesh){const k=[classify(o),prefix(o.name),o.type,blocker(o,far)].join('|');const row=inventory.get(k)||{key:k,objects:0,empty:0};row.objects++;if(o.isInstancedMesh&&o.count===0)row.empty++;inventory.set(k,row);}});
      return {...main,fullPipeline,objects,visibleObjects,emptyInstances,geometryBytesEstimate,programs:r.info.programs.length,programCacheKeys:r.info.programs.map(p=>p.cacheKey).sort(),attribution:attrib?[...rows.values()]:undefined,inventory:attrib?[...inventory.values()]:undefined,diet:h.diet?.stats?.()??h.diet??null,weather:{...h.weather.rendered},hour:h.dayNight.hours,camera:{pos:c.position.toArray(),far:c.far},bootProfile:h.bootProfile,streaming:{landmarksPending:h.world.lmProc?.pending,landmarksComplete:h.world.lmProc?.complete,horizon:h.horizonCity?.stats?.(),cityx:h.cityx?.stats?.()}};
    }finally{saved.forEach(f=>f());r.shadowMap.enabled=shadow;r.info.autoReset=auto;r.setScissor(oldScissor);r.setScissorTest(oldScissorTest);}
  },attrib);
}
