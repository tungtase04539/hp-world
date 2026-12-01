// G8 functional evidence only: two solo boots, one Chromium, no performance claims.
// Matches /opt/box/game-shot.mjs readiness, character selection and SwiftShader flags.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const out='/work/evidence/g8/shots';fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.wasm':'application/wasm','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const server=http.createServer((req,res)=>{
 let target;try{target=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname));}catch{res.writeHead(400).end();return;}
 if(target!==root&&!target.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 if(target===root)target=path.join(root,'index.html');
 fs.stat(target,(error,stat)=>{if(error||!stat.isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'content-type':(mime[path.extname(target)]??'application/octet-stream')+'; charset=utf-8','content-length':stat.size,'cache-control':'no-store'});fs.createReadStream(target).pipe(res);});
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin=`http://127.0.0.1:${server.address().port}`;
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
const summary={viewport:{width:640,height:360},boots:[],note:'CPU SwiftShader functional checks; timing has no GPU performance meaning. QA door uses current player position only, never content coordinates.'};
let browser;
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2));
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,timeout:180000,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 for(const enabled of [true,false]){
  const context=await browser.newContext({viewport:summary.viewport,deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();
  const run={v2:enabled,phase:'boot',pageerrors:[],consoleErrors:[],failedRequests:[],shots:[]};summary.boots.push(run);save();
  page.on('pageerror',error=>{run.pageerrors.push(error.message);save();});
  page.on('crash',()=>{run.pageerrors.push('page_crashed');save();void context.close().catch(()=>{});});
  page.on('console',message=>{if(message.type()==='error')run.consoleErrors.push(message.text().slice(0,300));});
  page.on('requestfailed',request=>{const why=request.failure()?.errorText??'';if(request.url().startsWith(origin)&&!why.includes('ERR_ABORTED'))run.failedRequests.push({url:request.url().slice(origin.length),why});});
  page.on('response',response=>{if(response.status()>=400&&response.url().startsWith(origin))run.failedRequests.push({url:response.url().slice(origin.length),status:response.status()});});
  run.phase='load-page';save();
  await page.goto(origin+'/index.html?quality=lite&qa=1&qaTier=1&aq=0&time=12&timefreeze=1&labels=0'+(enabled?'&v2=1':'&v2=0'),{waitUntil:'domcontentloaded',timeout:300000});
  run.phase='wait-world';save();
  await page.waitForFunction(()=>!!window.__hp?.teleport,{},{timeout:900000,polling:1000});
  await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return !b||!b.classList.contains('loading');},{},{timeout:900000,polling:1000});
  run.entry=await page.evaluate(()=>{
   document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
   const ok=el=>el&&!el.disabled&&!el.classList.contains('hidden')&&getComputedStyle(el).display!=='none';
   const solo=document.getElementById('mpSolo'),start=document.getElementById('startBtn');if(ok(solo)){solo.click();return 'mpSolo';}if(ok(start)){start.click();return 'startBtn';}throw Error('no_solo_entry');
  });
  run.phase='enter-solo';save();
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),{},{timeout:600000,polling:1000});
  if(enabled){
   await page.waitForFunction(()=>!!document.querySelector('.v2-origin-layer'),{},{timeout:120000,polling:1000});
   await page.locator('.v2-origin-layer button').filter({hasText:'Bắt đầu với'}).click({timeout:120000});
   if(await page.locator('.v2-origin-confirm').count())await page.locator('.v2-origin-confirm').getByRole('button',{name:'Chọn',exact:true}).click({timeout:120000});
   await page.waitForFunction(()=>!document.querySelector('.v2-origin-layer'),{},{timeout:120000,polling:1000});
   // Choosing the origin opens its first G18 story scene asynchronously.
   // Dismiss it through the actual Close control before testing phone visibility.
   run.phase='close-origin-story';save();
   await page.locator('#v2-story-scene').waitFor({state:'visible',timeout:120000});
   const closeStory=page.locator('#v2-story-scene').getByRole('button',{name:'Đóng',exact:true});
   await closeStory.focus();await closeStory.click({timeout:120000});
   await page.locator('#v2-story-scene').waitFor({state:'hidden',timeout:120000});
   run.originStoryClosed=true;save();
  }
  await page.evaluate(()=>document.fonts.ready);
  Object.assign(run,await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,webgl2:__hp.renderer.capabilities.isWebGL2,antialias:__hp.renderer.getContext().getContextAttributes().antialias})));
  console.log(JSON.stringify({phase:'entered',v2:enabled,tier:run.tier,gpu:run.gpu}));save();
  const shot=async name=>{
   run.phase=name;save();
   const visible=await page.evaluate(()=>{
    const root=document.querySelector('.shop4');if(!root)return {shop4:false,unobscured:true};const clip=document.querySelector('#phoneScreen')?.getBoundingClientRect()??{top:0,bottom:innerHeight};
    const control=[...root.querySelectorAll('button')].find(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.top>=Math.max(0,clip.top)&&r.bottom<=Math.min(innerHeight,clip.bottom);});
    if(!control)return {shop4:true,unobscured:false,reason:'no visible control'};
    const r=control.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return {shop4:true,unobscured:root.contains(top),top:top?.tagName+':'+top?.textContent?.slice(0,60)};
   });
   if(!visible.unobscured)throw Error('shop4_obscured:'+JSON.stringify(visible));
   await page.screenshot({path:path.join(out,name),timeout:300000});
   const checks=await page.evaluate(()=>{const root=document.querySelector('.shop4'),text=root?.textContent??'';return {shop4:!!root,text,emoji:/\p{Extended_Pictographic}/u.test(text),damagedUnicode:text.includes('\uFFFD'),overflow:root?[root,...root.querySelectorAll('p,h3,h4,button')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.tagName+':'+el.textContent.slice(0,80)):[],font:root?getComputedStyle(root).fontFamily:null};});
   const pixels=await page.evaluate(async b64=>{const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);const data=ctx.getImageData(0,0,canvas.width,canvas.height).data,colors=new Set();let n=0,sum=0,squares=0;for(let i=0;i<data.length;i+=12){const l=.299*data[i]+.587*data[i+1]+.114*data[i+2];n++;sum+=l;squares+=l*l;colors.add(((data[i]>>3)<<10)|((data[i+1]>>3)<<5)|(data[i+2]>>3));}return {std:Math.sqrt(Math.max(0,squares/n-(sum/n)**2)),colors:colors.size};},fs.readFileSync(path.join(out,name)).toString('base64'));
   run.shots.push({file:name,visibility:visible,...checks,pixels});save();
  };
  if(enabled){
   await page.evaluate(async()=>{const phone=await import('/js/phone/registry.js');phone.openPhone('shop4');});
   await page.waitForFunction(()=>document.querySelector('.shop4')?.textContent.includes('Chỗ còn trống'),{},{timeout:180000,polling:1000});
   run.fixture=await page.evaluate(async()=>{
    const {init}=await import('/js/v2/registry.js'),{initSolo}=await import('/js/v2/solo/index.js');
    const {basePrice}=await import('/js/shared/v2/shop_sim.js'),{v2InteriorPlaces}=await import('/js/shared/interior.js');
    const tables=Object.fromEntries(await Promise.all(['economy','shops','fleet','jobs','places'].map(async name=>[name,await(await fetch('/content/v2/'+name+'.json')).json()])));
    const shared=await initSolo({tables});const funds=shared.wallet.credit('g8_qa_funds',1000000,'fixture');if(funds.ok===false)throw Error(funds.code);
    const shop=init().solo('shop4'),lotId='lot.k3.chosat_001';
    for(const [kind,args]of [['claim',{lotId,hold:'rent'}],['menu',{lotId,shopType:'tra_da',price:basePrice(tables,'tra_da')}],['restock',{lotId,quantity:10}],['open',{lotId}]]){const result=shop.command({kind,requestId:crypto.randomUUID(),...args});if(!result.ok)throw Error(kind+':'+result.code);}
    const p=__hp.pState.pos,places=v2InteriorPlaces(tables,{holders:shop.state().places,lotDoor:()=>({x:p.x,z:p.z})});
    __hp.interior.setShop4Places(places);window.g8QaPlace=places[0];
    const {openPhone}=await import('/js/phone/registry.js');openPhone('shop4');return {lotId,hold:'rent',shopType:'tra_da',door:'injected at current QA player position',places:places.length};
   });
   await page.waitForFunction(()=>document.querySelector('.shop4')?.textContent.includes('Trà đá'),{},{timeout:120000,polling:1000});
   await page.evaluate(()=>document.querySelector('.shop4 article.shop4-card')?.scrollIntoView({block:'start'}));
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   run.ownedCardVisible=await page.evaluate(()=>{const title=document.querySelector('.shop4 article.shop4-card h3'),r=title?.getBoundingClientRect(),clip=document.querySelector('#phoneScreen')?.getBoundingClientRect()??{top:0,bottom:innerHeight};return !!r&&r.top>=Math.max(0,clip.top)&&r.bottom<=Math.min(innerHeight,clip.bottom);});
   if(!run.ownedCardVisible)throw Error('owned_shop_card_not_visible');
   await shot('01-own.png');
   const queueButton=page.getByRole('button',{name:'Hàng chờ',exact:true});await queueButton.focus();await queueButton.click({timeout:120000});
   await page.waitForFunction(()=>!!document.querySelector('[data-screen="queue"]'),{},{timeout:120000});await shot('02-queue.png');
   await page.evaluate(async()=>{const {closePhone}=await import('/js/phone/registry.js');closePhone();await __hp.interior.enter(window.g8QaPlace);});
   await page.waitForFunction(()=>document.body.classList.contains('interiorInside'),{},{timeout:120000,polling:1000});
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   run.interior=await page.evaluate(()=>({location:__hp.interior.snapshot?.location,budget:__hp.interior.stats.budget}));await shot('03-interior.png');
   await page.evaluate(()=>__hp.interior.leave());
  }else{
   run.flagOff=await page.evaluate(async()=>{const {visiblePhoneApps,openPhone}=await import('/js/phone/registry.js');openPhone();return {shop4App:visiblePhoneApps().some(app=>app.id==='shop4'),shop4Places:__hp.interior.places.filter(place=>place.id.startsWith('shop4:')).length,shop4DOM:document.querySelectorAll('.shop4').length};});
   await shot('04-flag-off.png');if(run.flagOff.shop4App||run.flagOff.shop4Places||run.flagOff.shop4DOM)throw Error('flag_off_leak');
  }
  run.assetFetch=await page.evaluate(()=>{const last=new Map();for(const row of __hp.assetFetchLog?.()??[])if(row.url)last.set(row.url,row);return {urls:last.size,failed:[...last.values()].filter(row=>row.error).map(row=>({url:row.url,error:row.error}))};});
  save();await context.close();
 }
 summary.pass=summary.boots.every(run=>!run.pageerrors.length&&!run.failedRequests.some(row=>/\.(m?js|glb)([?#]|$)/.test(row.url))&&!run.assetFetch.failed.length&&run.shots.every(shot=>!shot.overflow.length&&!shot.emoji&&!shot.damagedUnicode&&shot.pixels.std>=4&&shot.pixels.colors>=16));
 if(!summary.pass)process.exitCode=1;
}catch(error){
 summary.fatal=error.stack;process.exitCode=1;
 const live=browser?.contexts().at(-1)?.pages().at(-1);
 if(live)try{summary.failureDOM=await live.evaluate(()=>[...document.querySelectorAll('[role=dialog],.v2-origin-layer')].filter(el=>el.getBoundingClientRect().height).map(el=>({id:el.id,text:el.textContent.slice(0,180)})));await live.screenshot({path:path.join(out,'failure.png'),timeout:120000});}catch{}
}
finally{save();await browser?.close();await new Promise(resolve=>server.close(resolve));console.log(JSON.stringify({pass:summary.pass??false,fatal:summary.fatal??null,out}));}
