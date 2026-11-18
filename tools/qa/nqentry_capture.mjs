// HFH: real-browser probe for the NQ floor-2 / classroom room entries (owner 18/11:
// "lên phòng không thấy gì"). Explicit GPU run, never launched by the Node test lane:
//   node tools/qa/gpulock.mjs run -- node tools/qa/nqentry_capture.mjs --out <dir> [--variants pc,phone]
// Records per variant: tier/gpu, anchor + walkable surface heights, the prompt text and
// touch context button at each door, whether walking into the door enters the room, and
// screenshots from the player's normal camera.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {PW_URL} from './pw.mjs';
import {acquireGpu, gpuChromeArgs} from './gpulock.mjs';

const ROOT=path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css',
  '.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp',
  '.jpg':'image/jpeg','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg','.ktx2':'image/ktx2'};

export async function capture(argv=process.argv.slice(2)) {
  const get=(key,fallback)=>{const i=argv.indexOf('--'+key);return i<0?fallback:argv[i+1];};
  const out=path.resolve(get('out','E/NQENTRY'));
  const variants=get('variants','pc,phone').split(',');
  // --base <rev>: serve every path that differs from <rev> as it was at <rev> (before capture).
  const base=get('base',null),baseFiles=new Map();
  const git=args=>execFileSync('git',args,{cwd:ROOT,timeout:30000,encoding:'utf8'}).split(/\r?\n/).filter(Boolean);
  if(base) {
    for(const file of git(['diff','--name-only',base,'--','js','content','index.html'])) {
      try{baseFiles.set('/'+file,execFileSync('git',['show',base+':'+file],{cwd:ROOT,timeout:30000}));}catch{baseFiles.set('/'+file,null);}
    }
    for(const file of git(['ls-files','--others','--exclude-standard','--','js','content']))baseFiles.set('/'+file,null);
  }
  fs.mkdirSync(out,{recursive:true});
  const assetSha=/ASSETS_SHA = '([0-9a-f]{40})'/.exec(fs.readFileSync(path.join(ROOT,'js/assets.js'),'utf8'))?.[1];
  const result={base,runs:[],errors:[]};
  const save=()=>fs.writeFileSync(path.join(out,'probe.json'),JSON.stringify(result,null,2)+'\n');
  const server=http.createServer((req,res)=>{
    const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(name==='/favicon.ico'){res.writeHead(204).end();return;}
    const file=path.resolve(ROOT,'.'+(name==='/'?'/index.html':name));
    if(!file.startsWith(ROOT+path.sep)||name.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
    if(baseFiles.has(name)){const body=baseFiles.get(name);if(!body){res.writeHead(404).end();return;}res.setHeader('Content-Type',MIME[path.extname(file)]??'application/octet-stream');res.end(body);return;}
    fs.stat(file,(error,st)=>{if(error||!st.isFile()){
        // GLBs live on the assets-storage branch: serve them from the pinned ASSETS_SHA commit.
        if(/^\/assets(_lite)?\//.test(name)&&assetSha){try{const body=execFileSync('git',['show',assetSha+':'+name.slice(1)],{cwd:ROOT,timeout:60000,maxBuffer:256<<20});res.setHeader('Content-Type',MIME[path.extname(file)]??'application/octet-stream');res.end(body);return;}catch{}}
        res.writeHead(404).end();return;}
      res.setHeader('Content-Type',MIME[path.extname(file)]??'application/octet-stream');res.setHeader('Cache-Control','no-store');
      fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);});
  });
  let browser,release,deadline;
  const log=m=>console.log(new Date().toISOString().slice(11,19)+' '+m);
  try {
    release=await acquireGpu('HFH nq entry probe',180000);log('gpu lock');
    deadline=setTimeout(()=>{result.errors.push('capture deadline');void browser?.close();server.closeAllConnections();server.close();},12*60000);
    const {chromium}=await import(PW_URL);
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const mac=process.platform==='darwin';
    browser=await chromium.launch({executablePath:mac?process.env.CHROME_PATH:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,timeout:60000,
      args:[mac?'--use-angle=metal':'--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),
        '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
    for(const variant of variants) {
      const phone=variant==='phone',tier=phone?1:3,viewport=phone?{width:430,height:932}:{width:1280,height:720};
      const context=await browser.newContext({viewport,deviceScaleFactor:phone?2:1,hasTouch:phone,isMobile:phone,serviceWorkers:'block',
        ...(phone?{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'}:{})});
      const page=await context.newPage();page.setDefaultTimeout(60000);
      page.on('pageerror',e=>result.errors.push(variant+': '+e.message));page.on('console',m=>{if(/nq|interior|room/i.test(m.text()))result.errors.push(variant+' console '+m.type()+': '+m.text().slice(0,300));});page.on('crash',()=>result.errors.push(variant+': page crash'));
      browser.on('disconnected',()=>log('browser disconnected'));log(variant+' loading');
      await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
      await page.goto(`http://127.0.0.1:${server.address().port}/index.html?qa=1&qaTier=${tier}&nq2011=1&nq2011sync=0&time=10:00&timefreeze=1&weather=clear`,{waitUntil:'domcontentloaded',timeout:120000});
      await page.waitForFunction(()=>window.__hp?.teleport&&window.__hp?.nq,null,{timeout:180000});
      await page.evaluate(()=>window.__hp.nq.ready);
      await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:180000});
      await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('mpSolo')?.click();document.getElementById('startBtn')?.click();window.__hp.pinQuality(true);});
      await page.waitForTimeout(1500);
      if(await page.locator('#rotateDismiss').isVisible().catch(()=>false))await page.locator('#rotateDismiss').click();
      await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
      log(variant+' started');const run={variant,tier,doors:[]};result.runs.push(run);
      Object.assign(run,await page.evaluate(async()=>{
        const hp=window.__hp,W=await import('/js/world.js'),{SITE}=await import('/js/nq/site.js');
        const gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
        const L2=SITE.doors.L2,L1=SITE.doors.L1;
        const profile=(p,ref)=>({anchorY:p.y??null,ground:+W.surfaceY(p.x,p.z,0).toFixed(3),atRef:+W.surfaceY(p.x,p.z,ref).toFixed(3)});
        return {gpu:hp.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),hpTier:hp.tier,touch:document.body.classList.contains('touch'),
          surfaces:{L2:profile(L2,L2.y??6.13),L1:profile(L1,2.1),d1:profile(SITE.d1,2.1)}};
      }));
      save();
      // Warm the campus build near the yard first (the D7/D8 shells are built lazily).
      await page.evaluate(async()=>{const {SITE}=await import('/js/nq/site.js');window.__hp.teleport(SITE.yard.centre.x,SITE.yard.centre.z,0,.3,14);});
      await page.waitForTimeout(12000);
      // Stops. "yard": ground view of the door from 12 m. "approach": on the door's own
      // floor 4.5 m from the door (along the veranda for L2, straight out for L1/d1),
      // then step to 0.9 m and walk into the door with the real keyboard path.
      const place=(key,mode)=>page.evaluate(async([key,mode])=>{
        const hp=window.__hp,W=await import('/js/world.js'),{SITE}=await import('/js/nq/site.js');
        const a=key==='d1'?SITE.d1:SITE.doors[key],ref=a.y??(key==='d1'?2.9:2.1),r=(a.yaw??0)*Math.PI/180,o={x:Math.sin(r),z:Math.cos(r)},side={x:o.z,z:-o.x};
        let x,z,cam;
        if(mode==='yard'){const d=key==='L2'?16:12,s=key==='L2'?3:0;x=a.x+o.x*d+side.x*s;z=a.z+o.z*d+side.z*s;cam=r;}
        else if(mode==='approach'&&key==='L2'){x=a.x+o.x*.6+side.x*4.5;z=a.z+o.z*.6+side.z*4.5;cam=Math.atan2(side.x,side.z);}
        else if(mode==='approach'){x=a.x+o.x*4.5;z=a.z+o.z*4.5;cam=r;}
        // L2's deck is only 2.2 m deep: stand 0.9 m out, still facing along the veranda;
        // ground doors: 2.4 m straight out. Pressing W then turns/walks into the door.
        else if(key==='L2'){x=a.x+o.x*.9;z=a.z+o.z*.9;cam=r;}
        else {x=a.x+o.x*2.4;z=a.z+o.z*2.4;cam=r;}
        // Short boom on the 2.2 m upper veranda (a 6 m boom ends above the roof).
        hp.teleport(x,z,cam,mode==='yard'?.22:key==='L2'?.12:.25,mode==='yard'?9:key==='L2'?2.6:6);
        hp.pState.pos.y=mode==='yard'?W.surfaceY(x,z,2.1):W.surfaceY(x,z,ref);hp.pState.vy=0;
        hp.pState.yaw=mode==='door'&&key==='L2'?Math.atan2(-side.x,-side.z):cam+Math.PI;
        return {x:+x.toFixed(2),y:+hp.pState.pos.y.toFixed(2),z:+z.toFixed(2)};
      },[key,mode]);
      const read=()=>page.evaluate(()=>{
        const p=document.getElementById('prompt'),b=document.getElementById('ctxBtn');
        const vis=e=>!!e&&!e.classList.contains('hidden')&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden'&&e.getBoundingClientRect().width>0;
        const s=window.__hp.nq.state();
        return {prompt:vis(p)?p.textContent.trim():null,ctxBtn:vis(b)?(b.dataset.label||b.title):null,pos:{...window.__hp.pState.pos},indoor:s.indoor,cell:s.cell,
          signs:window.__hp.scene.getObjectByName('nq_door_signs')?.userData.nqDoorSigns??null};
      });
      for(const key of ['L2','L1','d1']) {
        const row={id:key};run.doors.push(row);
        row.yard={at:await place(key,'yard')};await page.waitForTimeout(2500);Object.assign(row.yard,await read());
        await page.screenshot({path:path.join(out,`${variant}_${key}_yard.png`),timeout:30000});
        row.approach={at:await place(key,'approach')};await page.waitForTimeout(2500);Object.assign(row.approach,await read());
        await page.screenshot({path:path.join(out,`${variant}_${key}_approach.png`),timeout:30000});
        row.door={at:await place(key,'door')};await page.waitForTimeout(1200);Object.assign(row.door,await read());
        await page.screenshot({path:path.join(out,`${variant}_${key}_door.png`),timeout:30000});
        await page.keyboard.down('KeyW');await page.waitForTimeout(1200);await page.keyboard.up('KeyW');
        await page.waitForTimeout(4000);
        row.walk=await read();
        await page.screenshot({path:path.join(out,`${variant}_${key}_walk.png`),timeout:30000});
        if(!row.walk.indoor&&argv.includes('--press-e')){await page.keyboard.press('KeyE');await page.waitForTimeout(4000);row.afterE=await read();}
        if((await read()).indoor){await page.evaluate(()=>window.__hp.interior.leave());await page.waitForTimeout(3000);}
        row.afterLeave=await read();save();
        log(variant+' '+key+' '+JSON.stringify({yard:row.yard.prompt??row.yard.ctxBtn,approach:row.approach.prompt??row.approach.ctxBtn,door:row.door.prompt??row.door.ctxBtn,walkIndoor:row.walk.indoor,cell:row.walk.cell,signs:row.door.signs}));
      }
      await context.close();
    }
  } catch(error) {result.errors.push(error.stack);save();throw error;}
  finally {clearTimeout(deadline);await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));release?.();save();}
  return result;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)capture().then(result=>{
  console.log('NQENTRY '+JSON.stringify(result.runs.map(r=>({variant:r.variant,tier:r.hpTier,gpu:r.gpu,touch:r.touch,surfaces:r.surfaces,doors:r.doors})),null,1));
  if(result.errors.length)console.log('ERRORS '+JSON.stringify(result.errors.slice(0,5)));
}).catch(error=>{console.error(error.stack);process.exitCode=1;});
