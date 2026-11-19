// Real UI3-OUT rendering; fixture-only identity/queue refusals are labelled in results.
// node tools/qa/gpulock.mjs run -- node tools/qa/ui3_out.mjs <artifact> <evidence> [--source]
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { PW_URL } from './pw.mjs';
import { acquireGpu, gpuChromeArgs } from './gpulock.mjs';
import { STATUS_PAGE } from '../../server/src/api/status-page.js';
const [artifact,out]=process.argv.slice(2);if(!artifact||!out)throw Error('Pass artifact and evidence');
fs.mkdirSync(out,{recursive:true});
const root=path.resolve('.'),design='C:/Users/Admin/hp-world-work/design/v3';
const port=Number(process.env.UI3_OUT_PORT||15440),serverPort=Number(process.env.UI3_OUT_SERVER_PORT||15442);
const source=process.argv.includes('--source'),origin=`http://127.0.0.1:${port}`;
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary','.gz':'application/octet-stream'};
const blob={'12842e44b8060882cd97b4720fda89b5':'heroDay.jpg','ddffca2619aa3209da32a9d4d0125b64':'heroNight.jpg','171743c52d0161ca24e857f9787992e9':'wallA.jpg','9c804c54595eb9dea64b834a3f4fbc8e':'wallB.jpg','48399c4df96a2e251572f5d36397e344':'logoF2.webp','dc4d7e49603545320eaa1db05d16eae6':'logoF3.webp'};
const report={artifact:path.resolve(artifact),sourceOverlay:source,fixtureScope:'Local identity/linking/OAuth responses, queue metadata and status endpoint. Game boot uses real modules and assets.',runs:[],errors:[],httpErrors:[]};
const host=http.createServer((req,res)=>{
 try{
  let name=decodeURIComponent(new URL(req.url,origin).pathname);
  if(name==='/status'){res.writeHead(200,{'Content-Type':mime['.html']});res.end(STATUS_PAGE);return;}
  if(name==='/v1/status'){res.writeHead(200,{'Content-Type':mime['.json']});res.end(JSON.stringify({state:'running',onlineApprox:0,message:'Local presentation fixture'}));return;}
  if(name==='/favicon.ico'){res.writeHead(204);res.end();return;}
  if(name.startsWith('/reference/')){
   let html=fs.readFileSync(`${design}/canvas/${path.basename(name)}`,'utf8');
   html=html.replace(/<script[\s\S]*?<\/script>/g,'').replace(/<link[^>]+fonts.googleapis.com[^>]+>/g,'<link rel="stylesheet" href="/css/ui3/fonts.css">').replace(/\/_blob\/([a-f0-9]+)/g,(s,id)=>`/design-img/${blob[id]||'heroDay.jpg'}`);
   res.writeHead(200,{'Content-Type':mime['.html']});res.end(html);return;
  }
  let base=path.resolve(artifact);
  if(name.startsWith('/design-img/')){base=path.join(design,'img');name='/'+path.basename(name);}
  else if(name.startsWith('/evidence/')){base=path.resolve(out);name='/'+path.basename(name);}
  else if(name==='/compare'){
   const q=new URL(req.url,origin).searchParams;
   res.writeHead(200,{'Content-Type':mime['.html']});res.end(`<!doctype html><html><meta charset="utf-8"><style>body{margin:0;background:var(--bg);color:var(--ink);font:16px system-ui}main{display:flex;gap:16px}figure{margin:0}img{display:block}h2{font-size:18px;margin:12px}</style><main><figure><h2>Màn mẫu đã chốt</h2><img src="/evidence/${path.basename(q.get('ref'))}"></figure><figure><h2>Giao diện chạy thật</h2><img src="/evidence/${path.basename(q.get('actual'))}"></figure></main></html>`);return;
  }
  if(name.endsWith('/'))name+='index.html';
  let file=path.resolve(base,'.'+name);if(!file.startsWith(path.resolve(base)+path.sep))throw Error('outside');
  if(source&&!name.startsWith('/design-img/')&&!name.startsWith('/evidence/')){const candidate=path.resolve(root,'.'+name);if(candidate.startsWith(root+path.sep)&&fs.existsSync(candidate))file=candidate;}
  const bytes=fs.readFileSync(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
 }catch(error){console.log('HTTP 404',new URL(req.url,origin).pathname,error.code||error.message);res.writeHead(404);res.end();}
});
await new Promise((r,j)=>{host.once('error',j);host.listen(port,'127.0.0.1',r);});
const release=await acquireGpu('UI3 O-ALL rendering');let browser;
async function audit(page,selector){
 const result=await page.locator(selector).evaluate(root=>{
  const rgba=value=>value.startsWith('#')?[...value.slice(1).match(/../g)].map(v=>parseInt(v,16)):(value.match(/[\d.]+/g)||[]).map(Number);
  const over=(a,b)=>{const opacity=a[3]??1;return a.slice(0,3).map((v,i)=>v*opacity+b[i]*(1-opacity));};
  const luminance=rgb=>rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((v,n,i)=>v+n*[.2126,.7152,.0722][i],0);
  const contrast=[],targets=[];
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
   const text=walker.currentNode;if(!text.textContent.trim())continue;const el=text.parentElement,s=getComputedStyle(el);if(!el.getClientRects().length||s.visibility==='hidden')continue;
   let bg=rgba(getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());const chain=[];for(let p=el;p;p=p.parentElement)chain.unshift(p);
   for(const p of chain)bg=over(rgba(getComputedStyle(p).backgroundColor),bg);
   const fg=over(rgba(s.color),bg),a=luminance(fg),b=luminance(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
   if(ratio<4.5)contrast.push({text:text.textContent.trim().slice(0,60),ratio:+ratio.toFixed(2)});
  }
  for(const el of root.querySelectorAll('button,summary,input,a')){
   if(!el.getClientRects().length||getComputedStyle(el).visibility==='hidden')continue;
   // Inline prose links share their line target; labelled radios/checkboxes use the whole label.
   if(el.tagName==='A'&&getComputedStyle(el).display==='inline')continue;
   const target=el.matches('[type=radio],[type=checkbox]')?el.closest('label')||el:el,r=target.getBoundingClientRect();
   if(r.width<43.9||r.height<43.9)targets.push({id:el.id,tag:el.tagName,name:el.getAttribute('aria-label')||el.textContent.trim().slice(0,40)||el.name,width:r.width,height:r.height});
  }
  return {contrast,targets};
 });
 report.a11y??=[];report.a11y.push({selector,...result});assert.deepEqual(result.contrast,[],`${selector}: text contrast >=4.5`);assert.deepEqual(result.targets,[],`${selector}: touch controls >=44px`);
}
async function save(page,stem,reference,refSize){
 await page.evaluate(()=>document.fonts.ready);
 await page.screenshot({path:`${out}/${stem}.png`});
 if(reference){
  const ref=await browser.newPage({viewport:refSize});await ref.goto(`${origin}/reference/${reference}.dc.html`);await ref.evaluate(()=>document.fonts.ready);await ref.screenshot({path:`${out}/${stem}-reference.png`});await ref.close();
  const compare=await browser.newPage({viewport:{width:refSize.width+(await page.viewportSize()).width+16,height:Math.max(refSize.height,(await page.viewportSize()).height)+48}});
  await compare.goto(`${origin}/compare?ref=${stem}-reference.png&actual=${stem}.png`);await compare.screenshot({path:`${out}/${stem}-compare.png`});await compare.close();
 }
}
try{
 const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--disable-background-timer-throttling',...gpuChromeArgs()]});
 for(const [device,viewport,mobile] of [['pc',{width:1280,height:720},false],['phone',{width:390,height:844},true]]){
  for(const theme of ['day','night']){
   const ctx=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
   await ctx.addInitScript(theme=>{localStorage.setItem('hp3d.ui3.theme',theme);},theme);
   const page=await ctx.newPage();page.on('pageerror',e=>report.errors.push(`${device}/${theme}: ${e.message}`));page.on('response',r=>{if(r.status()>=400)report.httpErrors.push({status:r.status(),path:new URL(r.url()).pathname});});
   await page.goto(origin+`/?lang=vi&tri-an=0&server=ws://127.0.0.1:${serverPort}`);await page.waitForFunction(()=>document.querySelector('#brandPlayLabel')?.textContent.includes('phố'));
   await page.evaluate(theme=>window.hp3dTheme.setMode(theme),theme);
   await page.waitForTimeout(300);
   const layout=await page.evaluate(()=>({width:document.querySelector('#welcome').scrollWidth,viewport:innerWidth,theme:document.documentElement.dataset.theme,glass:document.documentElement.dataset.glass,webgl:!!window.__hp}));
   assert.equal(layout.width,viewport.width,'landing must not overflow');assert.equal(layout.theme,theme);assert.equal(layout.webgl,false,'landing must stay lightweight');assert.equal(layout.glass,'solid');
   await save(page,`${device}-${theme}-landing`,device==='pc'?'Out-Landing-PC':'Out-Landing-Phone',viewport);
   await audit(page,'#welcome');
   if(device==='pc'){
    await page.setViewportSize({width:1280,height:1700});
    await save(page,`${device}-${theme}-landing-full`,'Out-Landing-PC',{width:1280,height:1700});
    await page.setViewportSize(viewport);
   }
   if(mobile){await page.setViewportSize({width:360,height:844});assert.equal(await page.locator('#welcome').evaluate(el=>el.scrollWidth),360);await page.setViewportSize(viewport);}
   if(device==='phone'){await page.locator('#brandMenu').click();assert.equal(await page.locator('#brandMenu').getAttribute('aria-expanded'),'true');await page.locator('#brandMenu').click();}
   await page.locator(mobile?'#brandLang':'#brandLangEn').click();assert.equal(await page.locator('html').getAttribute('lang'),'en');await page.reload();assert.equal(await page.locator('html').getAttribute('lang'),'vi','explicit URL beats saved language');
   if(!process.argv.includes('--public-only')){
   // Mount the actual guest entry controller with a deterministic refusal.
   await page.evaluate(async()=>{
    const {enterIdentity}=await import('./js/entry.js');
    const client={auth:{getSession:async()=>({data:{session:null}}),signInAnonymously:async()=>({data:{session:{access_token:'local-qa-only'}}})}};
    window.turnstile={render:(box,options)=>{queueMicrotask(()=>options.callback('local-qa-captcha'));return 1;},remove(){}};
    window.outEntryCalls=[];window.outEntryDone=enterIdentity({client,options:{siteKey:'local-fixture',policyVersion:'local-fixture'},session:{hasAccount:false,exchangeIdentity:async(token,body)=>{window.outEntryCalls.push(body);return {ok:false,error:'nick_taken'};}}},{lang:'vi'});
   });
   await page.locator('.pc-entry').waitFor();await page.locator('[name=nickname]').fill('Minh');await page.locator('[name=year]').fill('2004');await page.locator('[name=gender][value="1"]').check();await page.locator('[name=terms]').check();await page.locator('.pc-entry [type=submit]').click();
   await page.waitForFunction(()=>document.querySelector('#out-name-error').textContent.includes('đã có người'));
   assert.ok((await page.locator('.pc-entry').boundingBox()).width<=440,'entry width must follow the design');
   assert.equal(await page.evaluate(()=>window.outEntryCalls.length),1);
   await save(page,`${device}-${theme}-entry`,'Out-Entry-Day',{width:390,height:844});
   await audit(page,'#outEntry');
   await page.locator('[name=nickname]').fill('a');assert.equal(await page.locator('[name=nickname]').getAttribute('aria-invalid'),'true');
   await page.locator('[data-entry-close]').click();
   if(device==='pc'&&theme==='day'){
    await page.evaluate(async()=>{const {enterIdentity}=await import('./js/entry.js');sessionStorage.setItem('phocang.linking','local-user');await enterIdentity({client:{auth:{getSession:async()=>({data:{session:{user:{id:'local-user'},access_token:'local-only'}}})}},session:{exchangeIdentity:async()=>({ok:true,account:{gender:0}})}},{lang:'vi'});});
    await page.locator('.out-linked-notice').waitFor();await page.screenshot({path:`${out}/linked-success-fixture.png`});await page.locator('.out-linked-notice button').click();
    await page.evaluate(async()=>{Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla Zalo'});const {enterIdentity}=await import('./js/entry.js');window.outOAuthCalled=false;window.outOAuth=enterIdentity({client:{auth:{signInWithOAuth(){window.outOAuthCalled=true;throw Error('must not redirect');}}}},{login:true,lang:'vi'});});
    await page.locator('#outBrowserHelp').waitFor();await page.screenshot({path:`${out}/external-browser-fixture.png`});assert.equal(await page.evaluate(()=>window.outOAuthCalled),false);await page.locator('#outBrowserHelp button').click();await page.evaluate(()=>{delete navigator.userAgent;});
   }
   // Actual queue view with an explicit server-shape fixture, no fabricated progress.
   await page.evaluate(async()=>{
    document.getElementById('welcome').hidden=true;
    const {queueView}=await import('./js/ui3/queue.js');
    const root=document.createElement('aside');root.id='mpAdmission';const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Bạn đứng thứ 12, vào phố sau khoảng 3 phút.';const leave=document.createElement('button');leave.type='button';leave.onclick=()=>root.remove();document.body.append(root);
    const view=queueView(root,status,leave,{canExplore:()=>true,explore(){window.outExplored=true;}});root.classList.remove('hidden');view.render({queued:true,info:{position:12,etaS:180},en:false,started:false});
   });
   await save(page,`${device}-${theme}-queue`,'Out-Queue-Day',{width:390,height:844});
   await audit(page,'#mpAdmission');
   await page.locator('#mpAdmission .out-queue-tip button').focus();await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Rời hàng chờ');
   await page.locator('#mpAdmission .out-queue-tip button').click();await page.getByRole('button',{name:'Chơi một mình trong lúc chờ',exact:true}).click();assert.equal(await page.evaluate(()=>window.outExplored),true);await page.getByRole('button',{name:'Rời hàng chờ',exact:true}).click();
   }
   // The actual game builds its world. Capture loading at the first real progress yield.
   await page.goto(origin+`/?qa=1&server=off&quality=${process.argv.includes('--full')?'full':'lite'}&assetsrc=pages&time=${theme==='day'?12:22}&timefreeze=1`);
   await page.waitForSelector('#bootBar[aria-valuenow]',{timeout:90000});
   if(mobile){await page.locator('#rotateDismiss').click();}
   await save(page,`${device}-${theme}-loading`,'Out-Loading-Night',{width:1280,height:720});
   await page.waitForFunction(()=>window.__hp&&document.querySelector('#startBtn')?.getAttribute('aria-disabled')!=='true',{},{timeout:180000});
   await page.locator('.out-load-options').evaluate(el=>el.open=true);await audit(page,'#titleScreen');await page.locator('.out-load-options').evaluate(el=>el.open=false);
   const deviceInfo=await page.evaluate(()=>({tier:window.__hp.tier,gpu:window.__hp.gpu}));
   report.runs.push({device,theme,layout,...deviceInfo});
   for(const dialog of await page.locator('dialog[open]').all())await dialog.evaluate(d=>d.close());
   await page.locator('#startBtn').click();await page.waitForTimeout(1500);
   await page.screenshot({path:`${out}/${device}-${theme}-game.png`});
   // Readable standalone pages, with their actual legal text and controls.
   for(const pathname of ['/terms.html','/privacy.html','/download.html','/cam-nang/','/404.html','/status']){
    await page.goto(origin+pathname+'?lang=vi');await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:`${out}/${device}-${theme}-${pathname.split('/').filter(Boolean)[0].replace('.html','')}.png`});
    if(pathname.endsWith('.html')&&pathname!=='/404.html')await audit(page,'body');
   }
   await ctx.close();
  }
 }
 // Deliberately fail only main.js: the actual boot guard must provide a retry path.
 report.bootFailureFixtures=[];
 for(const language of ['vi','en']){
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  const page=await ctx.newPage();await page.route('**/js/main.js',route=>route.abort('failed'));
  await page.goto(origin+`/?qa=1&server=off&quality=full&lang=${language}`);
  await page.locator('#bootLoopDialog').waitFor();
  assert.equal(await page.locator('#bootLoopRetry').evaluate(el=>el===document.activeElement),true);
  await page.locator('#bootLoopRetry').focus();await page.keyboard.press('Shift+Tab');assert.equal(await page.locator('#bootLoopLite').evaluate(el=>el===document.activeElement),true);
  await page.screenshot({path:`${out}/boot-failure-${language}-fixture.png`});await audit(page,'#bootLoopDialog');
  report.bootFailureFixtures.push({language,title:await page.locator('#boot-loop-title').innerText(),expectedAbort:'/js/main.js'});
  await ctx.close();
 }
 const reduced=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
 const reducedPage=await reduced.newPage();const cdp=await reduced.newCDPSession(reducedPage);await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-reduced-transparency',value:'reduce'}]});
 await reducedPage.goto(origin+'/?lang=vi&tri-an=0');
 report.reducedPreferences=await reducedPage.evaluate(()=>{window.hp3dTheme.setGameClock(22,3);return {state:window.hp3dTheme.getState(),scroll:getComputedStyle(document.querySelector('#welcome')).scrollBehavior};});
 assert.equal(report.reducedPreferences.state.glass,'solid');assert.equal(report.reducedPreferences.state.reducedMotion,true);assert.equal(report.reducedPreferences.scroll,'auto');await reduced.close();
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.httpErrors,[]);
}finally{
 await browser?.close();host.closeAllConnections();await new Promise(r=>host.close(r));release();fs.writeFileSync(`${out}/results.json`,JSON.stringify(report,null,2));
}
