// Functional evidence only; SwiftShader timings are not performance measurements.
// node tools/qa/f1_shots.mjs --out /work/evidence/f1/shots [--root /work/repo]
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {PW_URL} from './pw.mjs';
const args=process.argv.slice(2),arg=(key,fallback)=>{const i=args.indexOf('--'+key);return i<0?fallback:args[i+1];};
const root=path.resolve(arg('root',fileURLToPath(new URL('../../',import.meta.url))));
const out=path.resolve(arg('out','/work/evidence/f1/shots'));
fs.mkdirSync(out,{recursive:true});
const report={started:new Date().toISOString(),bootCount:0,shots:[],tokens:[],settings:[],pageerrors:[],consoleErrors:[],failedRequests:[],httpErrors:[],pass:false};
const save=()=>{fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(report,null,2));fs.writeFileSync(path.join(out,'tokens_runtime.json'),JSON.stringify(report.tokens,null,2));};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.wasm':'application/wasm','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.ogg':'audio/ogg','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 let name;try{name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
 const file=path.resolve(root,'.'+name);
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 fs.stat(file,(error,stat)=>{if(error||!stat.isFile()){res.writeHead(404).end();return;}
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);});
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin=`http://127.0.0.1:${server.address().port}`;
let browser;
const deadline=setTimeout(()=>{report.fatal='20 minute screenshot deadline';save();void browser?.close();server.close();},20*60*1000);
try{
 const {chromium}=await import(PW_URL);
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--mute-audio']});
 const context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();
 page.setDefaultTimeout(180000);
 page.on('pageerror',error=>{report.pageerrors.push(error.message);save();});
 page.on('console',msg=>{if(msg.type()==='error')report.consoleErrors.push(msg.text());});
 page.on('requestfailed',request=>{if(!/ERR_ABORTED/.test(request.failure()?.errorText||''))report.failedRequests.push({url:request.url().replace(origin,''),error:request.failure()?.errorText});});
 page.on('response',response=>{if(response.status()>=400)report.httpErrors.push({url:response.url().replace(origin,''),status:response.status()});});
 await page.goto(origin+'/index.html?quality=lite&qa=1&aq=0&labels=0&time=10&timefreeze=1',{waitUntil:'domcontentloaded',timeout:300000});report.bootCount++;save();
 await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:360000});
 report.entry=await page.evaluate(()=>{
  document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
  const solo=document.getElementById('mpSolo');const button=solo&&!solo.hidden&&!solo.disabled?solo:document.getElementById('startBtn');button.click();return button.id;
 });
 await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:240000});
 await page.evaluate(()=>{__hp.pinQuality(true);__hp.teleport(-6,91);});
 await page.evaluate(()=>document.fonts.ready);
 report.tier=await page.evaluate(()=>__hp.tier);report.gpu=await page.evaluate(()=>__hp.gpu);save();
 const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const capture=async(name,locator)=>{
  const file=path.join(out,name+'.png');if(locator)await locator.screenshot({path:file,timeout:180000});else await page.screenshot({path:file,timeout:180000});
  const bytes=fs.statSync(file).size;assert.ok(bytes>1500,name+' is not empty');report.shots.push({name,file:path.basename(file),bytes});save();console.log('saved',name);
 };
 const open=async name=>page.evaluate(async name=>{const phone=await import('./js/phone/registry.js');phone.closePhone();assertOpen(phone.openPhone(name));function assertOpen(ok){if(!ok)throw Error('app did not open: '+name);}},name);
 const settingsGroup=()=>page.locator('.u3-apps4-settings>.a4-section').filter({has:page.locator('[data-color-vision]')});
 const device=async touch=>{
  await page.setViewportSize(touch?{width:390,height:540}:{width:960,height:540});
  const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:touch,maxTouchPoints:touch?1:0});await cdp.detach();
  await page.evaluate(async touch=>{const {input}=await import('./js/input.js');input.isTouch=touch;document.body.classList.toggle('touch',touch);window.dispatchEvent(new Event('resize'));},touch);
 };
 for(const touch of [true,false]){
  await device(touch);await open('settings');await page.evaluate(()=>document.querySelector('#phoneDetents [data-detent="full"]')?.click());
  await page.locator('[data-color-vision]').selectOption('red-green');
  await settle();
  const geometry=await settingsGroup().evaluate(el=>{const r=el.getBoundingClientRect(),phone=document.getElementById('phone');return {width:r.width,height:r.height,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,viewport:innerWidth,layout:phone.dataset.phoneLayout,titleWeight:getComputedStyle(el.querySelector('[data-color-vision]').closest('label')).fontWeight};});
  report.settings.push({device:touch?'touch':'pc',...geometry});assert.ok(geometry.scrollWidth<=geometry.clientWidth+1,'display group has no horizontal overflow');
  await capture((touch?'touch':'pc')+'_settings_display',settingsGroup());
 }
 // Keycap focus uses the real keyboard, so :focus-visible is exercised.
 await page.locator('.a4-binding').first().focus();await page.keyboard.press('Tab');
 const keycap=await page.locator('.a4-binding').nth(1).evaluate(el=>{el.scrollIntoView({block:'center'});const s=getComputedStyle(el);return {focusVisible:el.matches(':focus-visible'),outline:s.outline,shadow:s.boxShadow,border:s.borderRadius};});report.keycap=keycap;
 await capture('pc_settings_keys',page.locator('.u3-apps4-settings>.a4-section').filter({has:page.locator('.a4-binding')}));
 await page.locator('[data-color-vision]').selectOption('normal');await open('maps');
 await page.evaluate(async()=>{
  const m=await import('./js/map2/index.js');const state=m.map2State;
  state.metres=1000;state.fog=false;state.pins=[{id:'f1-evidence',x:100,z:70,color:'#cf2b1b',note:'Ghim thử'}];
  m.setDestination({x:-120,z:-80,label:'Điểm đến thử'});
  document.getElementById('map2Expand').click();
 });
 await settle();
 // Capture every existing root token in normal mode, and all semantic values in each mode.
 for(const theme of ['day','night']){
  await page.evaluate(theme=>{__hp.setTime(theme==='day'?10/24:21/24);window.hp3dTheme.setMode(theme);},theme);
  for(const mode of ['normal','red-green','blue-yellow']){
   await page.evaluate(mode=>{document.documentElement.dataset.pcColor=mode;},mode);await settle();
   const row=await page.evaluate(async({theme,mode})=>{
    const m=await import('./js/map2/index.js'),css=getComputedStyle(document.documentElement),canvas=document.getElementById('map2Canvas');
    const tokens=Object.fromEntries(Array.from(css).filter(n=>n.startsWith('--')).map(n=>[n,css.getPropertyValue(n).trim()]));
    const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let hash=2166136261;
    for(let i=0;i<data.length;i+=4)hash=Math.imul(hash^data[i]^data[i+1]<<8^data[i+2]<<16,16777619)>>>0;
    return {theme,mode,tokens,night:m.map2State.night,colorVision:m.map2State.colorVision,route:!!m.map2State.route,canvas:{width:canvas.width,height:canvas.height,hash},filter:getComputedStyle(canvas).filter};
   },{theme,mode});
   assert.equal(row.night,theme==='night');assert.equal(row.colorVision,mode!=='normal');assert.equal(row.filter,'none');assert.ok(row.route,'real route exists');report.tokens.push(row);save();
   await capture('map_'+mode+'_'+theme);
  }
 }
 await page.evaluate(()=>document.getElementById('map2LayerButton').click());await settle();await capture('map_legend',page.locator('#map2LayerPanel'));
 // Change back without a theme event. Observer must repaint and restore every token.
 await page.evaluate(()=>document.documentElement.dataset.pcColor='normal');await settle();
 const restored=await page.evaluate(()=>{const css=getComputedStyle(document.documentElement);return Object.fromEntries(Array.from(css).filter(n=>n.startsWith('--')).map(n=>[n,css.getPropertyValue(n).trim()]));});
 assert.deepEqual(restored,report.tokens.find(row=>row.theme==='night'&&row.mode==='normal').tokens);
 for(const theme of ['day','night'])assert.equal(new Set(report.tokens.filter(r=>r.theme===theme).map(r=>r.canvas.hash)).size,3,'canvas repaints all three palettes');
 report.assets=await page.evaluate(()=>{const last=new Map();for(const e of __hp.assetFetchLog?.()||[])last.set(e.url,e);return {urls:last.size,failed:[...last.values()].filter(e=>e.error)};});
 assert.equal(report.pageerrors.length,0,'no pageerrors');assert.equal(report.assets.failed.length,0,'no final asset errors');
 assert.equal(report.httpErrors.filter(e=>/\.(m?js|glb)(?:[?#]|$)/.test(e.url)).length,0,'no JS/GLB HTTP errors');
 assert.equal(report.failedRequests.filter(e=>/\.(m?js|glb)(?:[?#]|$)/.test(e.url)).length,0,'no JS/GLB request failures');
 report.pass=true;
}catch(error){report.fatal=error.stack;process.exitCode=1;}
finally{report.finished=new Date().toISOString();save();clearTimeout(deadline);await browser?.close();await new Promise(resolve=>server.close(resolve));console.log(JSON.stringify({pass:report.pass,shots:report.shots.length,fatal:report.fatal||null,out}));}
