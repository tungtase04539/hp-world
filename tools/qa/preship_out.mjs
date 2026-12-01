// Functional evidence only, real Chrome/WebGL through gpulock; no perf benchmark.
// node tools/qa/gpulock.mjs run -- node tools/qa/preship_out.mjs <Pages artifact> <evidence>
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {PW_URL} from './pw.mjs';
import {acquireGpu,gpuChromeArgs} from './gpulock.mjs';
const [artifact,evidence]=process.argv.slice(2);
assert.ok(artifact&&evidence,'Pass Pages artifact and evidence directory');
assert.ok(fs.existsSync('C:/Users/Admin/hp-world-work/phaseD/ui3/PERF_QUIET_DONE'),'GPU quiet period has not ended');
const out=path.resolve(evidence),base=path.resolve(artifact),design='C:/Users/Admin/hp-world-work/design/v3';
const publicSolo=/\bPUBLIC_SOLO_SITE\s*=\s*true\b/.test(fs.readFileSync(path.join(base,'js/site_mode.js'),'utf8'));
fs.mkdirSync(out,{recursive:true});
const port=Number(process.env.PRESHIP_OUT_PORT||16850),origin=`http://127.0.0.1:${port}`;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.gz':'application/octet-stream'};
const blobs={'12842e44b8060882cd97b4720fda89b5':'heroDay.jpg','ddffca2619aa3209da32a9d4d0125b64':'heroNight.jpg','dc4d7e49603545320eaa1db05d16eae6':'logoF3.webp','48399c4df96a2e251572f5d36397e344':'logoF2.webp','8ead81bbf4fe5e39b0645f3645b0b6e0':'logoF1.webp','e268b8ebb2c5a4d71e621709130e0a44':'hudDay.jpg','ec0e2f6aff5f7b4d96afe035f23db954':'hudNight.jpg','c2ac607396db0668d8d78b35994998a6':'hudPhone.jpg'};
const report={artifact:base,fixtureScope:'Landing status response is a labelled local presentation fixture. The main.js network request is delayed only for a genuine code-loading screenshot, then released; no progress/state overrides. World, assets, controls and themes are real. Forced TIER 2 glass mode is a CSS audit, not a device/performance measurement.',runs:[],errors:[],httpErrors:[],inputFailures:[]};
const server=http.createServer((req,res)=>{
  try{
    let name=decodeURIComponent(new URL(req.url,origin).pathname),file;
    if(name==='/favicon.ico'){res.writeHead(204).end();return;}
    if(name.startsWith('/reference/')){
      let html=fs.readFileSync(path.join(design,'canvas',path.basename(name)),'utf8');
      html=html.replace(/<script[\s\S]*?<\/script>/g,'').replace(/<link[^>]+fonts.googleapis[^>]+>/g,'<link rel="stylesheet" href="/css/ui3/fonts.css">').replace(/<\/?(?:x-dc|helmet)>/g,'').replace(/\/_blob\/([a-f0-9]+)/g,(_,id)=>`/design-img/${blobs[id]}`);
      res.writeHead(200,{'Content-Type':mime['.html']}).end(html);return;
    }
    if(name.startsWith('/design-img/'))file=path.join(design,'img',path.basename(name));
    else {if(name.endsWith('/'))name+='index.html';file=path.resolve(base,'.'+name);assert.ok(file.startsWith(base+path.sep));}
    const bytes=fs.readFileSync(file);
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(bytes);
  }catch {console.log('HTTP 404',new URL(req.url,origin).pathname);res.writeHead(404).end();}
});
await new Promise(r=>server.listen(port,'127.0.0.1',r));
const {default:sharp}=await import('../../server/node_modules/sharp/dist/index.mjs');
const release=await acquireGpu('FIX-OUT preship evidence');let browser;
const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2));
async function screenshot(page,stem,reference,refSize){
  await page.screenshot({path:path.join(out,stem+'.png')});
  if(!reference)return;
  const ref=await browser.newPage({viewport:refSize});
  try {await ref.goto(`${origin}/reference/${reference}.dc.html`);await ref.evaluate(()=>document.fonts.ready);await ref.screenshot({path:path.join(out,stem+'-reference.png')});}
  finally {await ref.close();}
  const viewport=page.viewportSize();
  await sharp({create:{width:refSize.width+viewport.width+16,height:Math.max(refSize.height,viewport.height),channels:3,background:'white'}}).composite([{input:path.join(out,stem+'-reference.png'),left:0,top:0},{input:path.join(out,stem+'.png'),left:refSize.width+16,top:0}]).png().toFile(path.join(out,stem+'-compare.png'));
}
try{
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--disable-background-timer-throttling',...gpuChromeArgs()]});
  for(const [device,viewport,mobile] of [['pc',{width:1280,height:720},false],['phone',{width:390,height:844},true]])for(const theme of ['day','night']){
    const ctx=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
    await ctx.addInitScript(theme=>{
      localStorage.setItem('hp3d.ui3.theme',theme);
      window.heroWrites=[];new MutationObserver(records=>{for(const r of records)if(r.type==='attributes'&&r.target.matches('[data-out-hero]'))window.heroWrites.push({src:r.target.getAttribute('src'),old:r.oldValue});}).observe(document,{subtree:true,attributes:true,attributeFilter:['src'],attributeOldValue:true});
    },theme);
    const p=await ctx.newPage(),run={device,theme,statusRequests:[],touch:null};report.runs.push(run);save();
    p.on('pageerror',e=>{report.errors.push(`${device}/${theme}: ${e.message}`);save();});
    p.on('response',r=>{if(r.status()>=400){report.httpErrors.push({status:r.status(),path:new URL(r.url()).pathname});save();}});
    await p.route('https://play.phocang.app/v1/status',async route=>{run.statusRequests.push(route.request().url());await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({onlineApprox:17})});});
    await p.goto(origin+'/?lang=vi&tri-an=0&server=wss://untrusted.example.test');
    await p.waitForFunction(solo=>solo?document.querySelector('[data-brand-status]')?.textContent.startsWith('Độc lập'):document.querySelector('[data-brand-status]')?.textContent.includes('17'),publicSolo);
    run.heroWrites=await p.evaluate(()=>window.heroWrites);assert.equal(run.heroWrites.length,2);assert.ok(run.heroWrites.every(r=>r.old===null&&r.src.endsWith(`hero-${theme}.webp`)));
    assert.deepEqual(run.statusRequests,publicSolo?[]:['https://play.phocang.app/v1/status']);assert.equal(await p.locator('[data-brand="statusPage"]').getAttribute('href'),'https://status.phocang.app/status');
    assert.equal(await p.locator('[data-brand="statusPage"]').evaluate(el=>el.hidden),publicSolo);run.publicSolo=publicSolo;
    assert.equal(await p.evaluate(()=>!!window.__hp),false,'landing stays lightweight');
    await screenshot(p,`${device}-${theme}-landing`,mobile?'Out-Landing-Phone':'Out-Landing-PC',viewport);
    await p.locator(mobile?'#brandLang':'#brandLangEn').click();await p.waitForFunction(solo=>document.querySelector('[data-brand-status]')?.textContent===(solo?'Solo · Explore at your own pace':'Closed test · 17 people in the city'),publicSolo);
    assert.equal(run.statusRequests.length,publicSolo?0:2);
    let releaseMain;const mainGate=new Promise(resolve=>{releaseMain=resolve;});
    const mainRequested=p.waitForRequest(request=>new URL(request.url()).pathname==='/js/main.js',{timeout:120000});
    await p.route('**/js/main.js',async route=>{await mainGate;await route.continue();});
    await p.goto(origin+`/?qa=1&server=off&quality=lite&lang=vi&assetsrc=pages&time=${theme==='day'?12:22}&timefreeze=1`,{waitUntil:'domcontentloaded'});
    await mainRequested;await p.waitForSelector('#bootBar');await p.evaluate(()=>document.fonts.ready);
    if(mobile&&await p.locator('#rotateDismiss').isVisible())await p.locator('#rotateDismiss').click();
    run.shimmer=await p.locator('#bootBar .bootShimmer').evaluate(el=>{const s=getComputedStyle(el);return {animation:s.animationName,willChange:s.willChange,transform:s.transform};});
    assert.equal(run.shimmer.animation,'bootShim');assert.equal(run.shimmer.willChange,'transform');
    await screenshot(p,`${device}-${theme}-loading`,'Out-Loading-Night',{width:1280,height:720});
    releaseMain();await p.unroute('**/js/main.js');
    await p.waitForFunction(()=>window.__hp&&document.getElementById('startBtn')?.getAttribute('aria-disabled')!=='true',null,{timeout:180000});
    run.hardware=await p.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}));
    await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn').click();});
    await p.waitForSelector('#hud:not(.hidden)',{timeout:30000});
    await p.evaluate(()=>{document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.skip"]')?.click();document.querySelector('[data-coach="resident.later"]')?.click();});
    await p.waitForTimeout(1000);
    assert.equal(await p.locator('[data-brand="statusPage"]').evaluate(el=>el.hidden),true,'solo status link is hidden');
    run.gameClock=await p.evaluate(()=>window.hp3dTheme.getState());
    await screenshot(p,`${device}-${theme}-game`,mobile?`HUD-Mobile-Portrait-${theme==='day'?'Day':'Night'}`:theme==='day'?'HUD-PC-Day':'HUD-PC-Night',viewport);
    await p.evaluate(()=>document.getElementById('btnMoto').click());
    if(mobile){
      await p.waitForSelector('#btnRideT[data-vehicle-state="enter"]');await p.locator('#btnRideT').tap();
      await p.waitForFunction(()=>!!__hp.pState.mounted);
      assert.equal(await p.locator('#hud .u3-pc-vehicle-card').isVisible(),false,'lean touch uses the unified vehicle slot');
    }else await p.locator('#hud .u3-pc-driving:visible,#hud .u3-pc-vehicle-card:visible').waitFor({state:'visible'});
    // The CSS audit explicitly forces glass availability, independent of the
    // automatically selected hardware TIER captured above.
    run.opaque=await p.evaluate(()=>{
      window.hp3dTheme.setGameClock(12,2);
      const rows=[];for(const el of document.querySelectorAll('body.touch #hud :is(.u3-pc-location,.u3-pc-weather,.u3-pc-money),#hud .u3-pc-vehicle-card:not([hidden]),#hud .u3-pc-driving:not([hidden]),#hud-pc-menu button')){const s=getComputedStyle(el);rows.push({name:el.className,blur:s.backdropFilter,webkit:s.webkitBackdropFilter,background:s.backgroundColor});}return rows;
    });
    assert.ok(run.opaque.length>=12);for(const row of run.opaque){assert.equal(row.blur,'none');if(row.webkit)assert.equal(row.webkit,'none');}
    await screenshot(p,`${device}-${theme}-vehicle`);
    await p.evaluate(()=>document.getElementById('btnMoto').click());
    await p.waitForFunction(()=>!__hp.pState.mounted);
    if(!mobile){await p.keyboard.press('Escape');await p.locator('#hud-pc-menu').waitFor({state:'visible'});await screenshot(p,`${device}-${theme}-menu`);await p.keyboard.press('Escape');}
    run.hiddenHeroWrites=await p.evaluate(()=>{const before=window.heroWrites.length;window.hp3dTheme.setMode(window.hp3dTheme.getTheme()==='day'?'night':'day');return new Promise(r=>queueMicrotask(()=>r(window.heroWrites.length-before)));});assert.equal(run.hiddenHeroWrites,0);
    await p.evaluate(theme=>window.hp3dTheme.setMode(theme),theme);
    if(mobile){
      await p.locator('#btnJumpT').waitFor({state:'visible'});
      assert.equal(await p.locator('#btnRunT').isVisible(),false,'lean HUD uses full-stick Run');
      const cdp=await ctx.newCDPSession(p),button=await p.locator('#btnJumpT').boundingBox();assert.ok(button);
      await p.evaluate(async()=>{const input=await import('/js/input.js');input.setAutoRun(false);input.consumeJump();window.__outJump=[];document.getElementById('btnJumpT').addEventListener('pointerdown',()=>window.__outJump.push({jump:input.consumeJump(),forward:__hp.input.forward,run:__hp.input.run,auto:input.isAutoRun()}));});
      const finger={x:88,y:648,id:1},second={x:button.x+button.width/2,y:button.y+button.height/2,id:2};
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...finger,y:708}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[finger]});
      await p.waitForTimeout(1100);
      run.touch={action:'full-stick Run + second-finger Jump',before:await p.evaluate(()=>({forward:__hp.input.forward,run:__hp.input.run}))};
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger,second]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[finger]});await p.waitForTimeout(80);
      run.touch.after=await p.evaluate(()=>({forward:__hp.input.forward,run:__hp.input.run,events:window.__outJump}));
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      assert.ok(run.touch.before.forward>0);assert.equal(run.touch.before.run,true);
      assert.equal(run.touch.after.events.length,1);assert.equal(run.touch.after.events[0].jump,true);
      assert.ok(run.touch.after.events[0].forward>0);assert.equal(run.touch.after.events[0].auto,true);
      if(run.touch.after.run!==true||run.touch.after.forward<=0)report.inputFailures.push(`${device}/${theme}: second-finger Jump interrupted held full-stick Run (FIX-INPUT scope)`);
      await screenshot(p,`${device}-${theme}-two-finger`);await cdp.detach();
    }
    await p.emulateMedia({reducedMotion:'reduce'});assert.equal(await p.locator('#bootBar .bootShimmer').evaluate(el=>getComputedStyle(el).animationName),'none');
    await ctx.close();save();
  }
  assert.deepEqual(report.errors,[]);assert.deepEqual(report.httpErrors,[]);assert.deepEqual(report.inputFailures,[]);report.ok=true;save();
}finally {await browser?.close();release();server.closeAllConnections();await new Promise(r=>server.close(r));save();}
