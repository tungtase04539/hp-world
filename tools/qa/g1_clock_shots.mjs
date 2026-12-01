// G1 functional evidence in the CPU box. One Chromium, three sequential solo page loads.
// Ready/entry, static serving and Chromium flags follow /opt/box/game-shot.mjs.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const args = process.argv.slice(2), option = (name, fallback) => { const i=args.indexOf('--'+name); return i<0?fallback:args[i+1]; };
const root=path.resolve(option('root',fileURLToPath(new URL('../../',import.meta.url))));
const out=path.resolve(option('out','/work/evidence/g1/shots'));
const readyMs=900000, started=Date.now();
fs.mkdirSync(out,{recursive:true});
const summary={pass:false,startedAt:new Date().toISOString(),viewport:{width:640,height:360},loads:[],fatal:null,
  note:'SwiftShader checks functionality only. Manual-clock ratio reflects the existing dt clamp; it is not a performance measurement.'};
const save=()=>{summary.elapsedS=(Date.now()-started)/1000;fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');};
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.gif':'image/gif','.svg':'image/svg+xml','.ico':'image/x-icon','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav','.mp4':'video/mp4','.webm':'video/webm','.bin':'application/octet-stream','.txt':'text/plain; charset=utf-8','.webmanifest':'application/manifest+json'};
function serve(req,res){
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
  let p;try{p=decodeURIComponent(new URL(req.url,'http://x').pathname);}catch{res.writeHead(400).end();return;}
  const rel=path.posix.normalize(p).replace(/^\/+/, '');
  if(rel.split('/').includes('..')||p.includes('\0')){res.writeHead(403).end();return;}
  let file=path.join(root,rel);if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.stat(file,(e,st)=>{
    if(!e&&st.isDirectory()){file=path.join(file,'index.html');try{st=fs.statSync(file);}catch(error){e=error;}}
    if(e||!st.isFile()){res.writeHead(404,{'Content-Type':'text/plain'}).end('404');return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file).toLowerCase()]||'application/octet-stream','Content-Length':st.size,'Cache-Control':'no-store','Access-Control-Allow-Origin':'*'});
    if(req.method==='HEAD')res.end();else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
}
let browser,server,origin;
const watchdog=setTimeout(()=>{
  summary.fatal='G1 shooter total timeout';save();server?.close();
  Promise.resolve(browser?.close()).finally(()=>process.exit(1));
},1800000);
function check(load,name,pass,details={}){
  load.checks[name]={pass:!!pass,...details};save();
  console.log(`${load.id} ${name}: ${pass?'PASS':'FAIL'}`);
}
async function png(page,load,name){
  const file=path.join(out,name);await page.screenshot({path:file,timeout:300000});
  const stats=await page.evaluate(async b64=>{
    const image=new Image();image.src='data:image/png;base64,'+b64;await image.decode();
    const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;let n=0,sum=0,sq=0;const colors=new Set();
    for(let i=0;i<data.length;i+=12){const y=.299*data[i]+.587*data[i+1]+.114*data[i+2];sum+=y;sq+=y*y;n++;colors.add(((data[i]>>3)<<10)|((data[i+1]>>3)<<5)|(data[i+2]>>3));}
    const mean=sum/n;return{width:canvas.width,height:canvas.height,mean,std:Math.sqrt(Math.max(0,sq/n-mean*mean)),colors:colors.size};
  },fs.readFileSync(file).toString('base64'));
  load.pngs.push({file:name,stats});check(load,'png '+name,stats.std>=4&&stats.colors>=16,stats);
}
async function openSettings(page){
  const opened=await page.evaluate(async()=> (await import('/js/phone/registry.js')).openPhone('settings'));
  if(!opened)throw new Error('settings route did not open');
  await page.waitForFunction(()=>!!document.querySelector('.u3-apps4-settings'),null,{timeout:60000,polling:1000});
}
async function boot(page,load){
  const start=Date.now();await page.goto(load.url,{waitUntil:'domcontentloaded',timeout:300000});
  await page.waitForFunction(()=>!!(window.__hp&&window.__hp.teleport),null,{timeout:readyMs,polling:1000});
  load.hpReadyS=(Date.now()-start)/1000;save();
  await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return !b||!b.classList.contains('loading');},null,{timeout:readyMs,polling:1000});
  load.worldReadyS=(Date.now()-start)/1000;
  load.entry=await page.evaluate(()=>{
    const ok=e=>e&&!e.disabled&&!e.classList.contains('hidden')&&getComputedStyle(e).display!=='none';
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const solo=document.getElementById('mpSolo');if(ok(solo)){solo.click();return 'mpSolo';}
    const start=document.getElementById('startBtn');if(ok(start)){start.click();return 'startBtn';}return 'none';
  });save();
  await page.waitForFunction(()=>{const title=document.getElementById('titleScreen');return !title||title.classList.contains('hidden');},null,{timeout:600000,polling:1000});
  Object.assign(load,await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,mode:__hp.dayNight.mode,
    network:Object.hasOwn(__hp,'net')?(__hp.net===null?{configured:false}:__hp.net.status()):null})));
  load.enteredS=(Date.now()-start)/1000;
  check(load,'solo entered',!!load.network&&(load.network.configured===false||load.network.mode==='solo'),{entry:load.entry,network:load.network});
  check(load,'tier override',load.tier===1,{tier:load.tier,gpu:load.gpu});
}
async function runLoad(id,query,exercise){
  const load={id,url:origin+'/index.html?quality=lite&qa=1&qaTier=1&aq=0'+query,checks:{},requests:[],pageerrors:[],consoleErrors:[],failedRequests:[],httpErrors:[],pngs:[]};
  summary.loads.push(load);save();
  const context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'});
  const page=await context.newPage();page.setDefaultTimeout(120000);
  const requestFile=path.join(out,id+'-requests.txt');fs.writeFileSync(requestFile,'');load.requestList=path.basename(requestFile);
  page.on('request',r=>{load.requests.push(r.url());fs.appendFileSync(requestFile,r.url()+'\n');});
  page.on('pageerror',e=>{load.pageerrors.push(String(e.stack||e));save();});
  page.on('console',m=>{if(m.type()==='error'){load.consoleErrors.push(m.text());save();}});
  page.on('requestfailed',r=>load.failedRequests.push({url:r.url(),error:r.failure()?.errorText}));
  page.on('response',r=>{if(r.status()>=400)load.httpErrors.push({url:r.url(),status:r.status()});});
  // The probe itself only serves local files. Existing external game requests are denied in the offline box.
  await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  try{
    await boot(page,load);await exercise(page,load);
    load.assetFetch=await page.evaluate(()=>{
      if(typeof __hp.assetFetchLog!=='function')return null;
      const last=new Map();for(const e of __hp.assetFetchLog())if(e?.url)last.set(e.url,e);
      return{urls:last.size,failed:[...last.values()].filter(e=>e.status==='error'||e.error)};
    });
    const badAssets=[...load.failedRequests.filter(r=>r.error!=='net::ERR_ABORTED'),...load.httpErrors].filter(r=>r.url.startsWith(origin+'/')&&/\.(?:m?js|glb)(?:[?#]|$)/i.test(r.url));
    check(load,'local JS and GLB',badAssets.length===0&&!(load.assetFetch?.failed.length),{badAssets,assetFetch:load.assetFetch});
  }catch(error){load.fatal=String(error.stack||error);check(load,'completed',false,{error:load.fatal});}
  finally{
    const baseline=summary.loads[0],newPageErrors=load.pageerrors.filter(e=>!baseline.pageerrors.includes(e)),newConsoleErrors=load.consoleErrors.filter(e=>!baseline.consoleErrors.includes(e));
    check(load,'no new JS or console errors',newPageErrors.length===0&&newConsoleErrors.length===0,{pageerrors:load.pageerrors.length,consoleErrors:load.consoleErrors.length,newPageErrors,newConsoleErrors});
    load.pass=!load.fatal&&Object.values(load.checks).every(c=>c.pass);save();await context.close();
  }
}
try{
  server=http.createServer(serve);await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  origin='http://127.0.0.1:'+server.address().port;
  const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,chromiumSandbox:false,timeout:180000,
    args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  summary.chromium=browser.version();save();
  await runLoad('L1','',async(page,load)=>{
    check(load,'legacy default mode',load.mode==='vietnam',{mode:load.mode});
    await openSettings(page);
    const settings=await page.evaluate(()=>{const host=document.querySelector('.u3-apps4-settings');return{oldGroup:host.textContent.includes('Giờ trong phố'),oldSelect:[...host.querySelectorAll('select')].some(s=>[...s.options].some(o=>o.value==='vietnam')),phoRow:!!host.querySelector('[data-pho-clock]')};});
    check(load,'legacy settings',settings.oldGroup&&settings.oldSelect&&!settings.phoRow,settings);
    const v2=load.requests.filter(url=>/\/js\/(?:shared\/v2|v2)\//.test(url));check(load,'no v2 fetches',v2.length===0,{requests:v2});
    await png(page,load,'L1-legacy.png');
  });
  await runLoad('L2','&v2=1',async(page,load)=>{
    await page.waitForFunction(()=>__hp.dayNight.mode==='pho',null,{timeout:120000,polling:1000});
    check(load,'pho mode',true,{mode:await page.evaluate(()=>__hp.dayNight.mode)});
    check(load,'clock requested',load.requests.some(url=>/\/js\/shared\/v2\/clock\.js(?:[?#]|$)/.test(url)));
    await page.waitForFunction(async()=>{const m=await import('/js/shared/v2/clock.js');return Math.abs(__hp.dayNight.hours-m.gameHourFloat(Date.now()))<.02;},null,{timeout:120000,polling:1000});
    const hours=await page.evaluate(async()=>{const m=await import('/js/shared/v2/clock.js');const formula=m.gameHourFloat(Date.now()),client=__hp.dayNight.hours;return{client,formula,difference:Math.abs(client-formula)};});
    check(load,'sky hour',hours.difference<.02,hours);
    await page.waitForFunction(async()=>{const m=await import('/js/shared/v2/clock.js');return Math.abs((__hp.weather.current?.hour??-100)-m.gameHourFloat(Date.now()))<.05;},null,{timeout:120000,polling:1000});
    const weather=await page.evaluate(async()=>{const m=await import('/js/shared/v2/clock.js');const formula=m.gameHourFloat(Date.now()),hour=__hp.weather.current.hour;return{hour,formula,difference:Math.abs(hour-formula)};});
    check(load,'weather hour',weather.difference<.05,weather);
    await openSettings(page);
    await page.waitForFunction(async()=>{const {phoClockCopy}=await import('/js/game_time.js'),d=__hp.dayNight;return document.querySelector('[data-pho-clock-line2]')?.textContent===phoClockCopy(d.clockNow(),d.gameClock,{solo:true}).line2;},null,{timeout:60000,polling:1000});
    const settings=await page.evaluate(async()=>{
      const {phoClockCopy}=await import('/js/game_time.js'),d=__hp.dayNight,expected=phoClockCopy(d.clockNow(),d.gameClock,{solo:true}),host=document.querySelector('.u3-apps4-settings'),row=host.querySelector('[data-pho-clock]');
      const value=row?.querySelector('[data-pho-clock-value]')?.textContent,line2=row?.querySelector('[data-pho-clock-line2]')?.textContent;
      const minute=s=>{const [h,m]=s.split(':').map(Number);return h*60+m;};const delta=Math.abs(minute(value)-minute(expected.value));
      const label=document.getElementById('timeModeSetting').closest('label');
      return{tag:row?.tagName,title:row?.querySelector('strong')?.textContent,value,expectedValue:expected.value,minuteDifference:Math.min(delta,1440-delta),line2,expectedLine2:expected.line2,theme:host.textContent.includes('Tự động theo giờ phố'),oldSelect:[...host.querySelectorAll('select')].some(s=>[...s.options].some(o=>o.value==='vietnam')),graphicsLabelHidden:label.hidden,graphicsNoteHidden:label.nextElementSibling.matches('p.pc-muted')&&label.nextElementSibling.hidden};
    });
    check(load,'pho settings',settings.tag==='DIV'&&settings.title==='Giờ phố'&&settings.minuteDifference<=1&&settings.line2===settings.expectedLine2&&settings.theme&&!settings.oldSelect&&settings.graphicsLabelHidden&&settings.graphicsNoteHidden,settings);
    const expansion=await page.evaluate(()=>{const row=document.querySelector('[data-pho-clock]'),button=row.querySelector('button'),info=row.querySelector('#settingsPhoClockInfo');button.click();const expanded=button.getAttribute('aria-expanded')==='true'&&!info.hidden;button.click();return{expanded,collapsed:button.getAttribute('aria-expanded')==='false'&&info.hidden};});
    check(load,'info expander',expansion.expanded&&expansion.collapsed,expansion);
    await png(page,load,'L2-settings.png');
    await page.evaluate(async()=> (await import('/js/phone/registry.js')).closePhone());
    const initial=await page.evaluate(()=>{__hp.setTime(20/24);return{hours:__hp.dayNight.hours,at:performance.now()};});
    check(load,'setTime immediate',Math.abs(initial.hours-20)<1e-9,initial);
    await page.waitForTimeout(10000);
    const motion=await page.evaluate(async initial=>{const m=await import('/js/shared/v2/clock.js'),hours=__hp.dayNight.hours,elapsedS=(performance.now()-initial.at)/1000,delta=hours-initial.hours,bound=elapsedS/m.GAME_DAY_S*24;return{hours,delta,elapsedS,upper:20+bound+.001,ratio:delta/bound};},initial);
    check(load,'setTime advances within rate bound',motion.elapsedS>=10&&motion.hours>20&&motion.hours<=motion.upper,motion);
    await png(page,load,'L2-street.png');
  });
  await runLoad('L3','&v2=1&time=20:30&timefreeze=1',async(page,load)=>{
    await page.waitForFunction(()=>__hp.dayNight.mode==='pho',null,{timeout:120000,polling:1000});
    const first=await page.evaluate(()=>({hours:__hp.dayNight.hours,night:__hp.dayNight.night,mode:__hp.dayNight.mode,at:performance.now()}));
    await page.waitForTimeout(5000);
    const last=await page.evaluate(()=>({hours:__hp.dayNight.hours,night:__hp.dayNight.night,at:performance.now()}));
    // The unchanged URL parser normalises modulo one and can leave a few ulps of residue.
    const targetError=Math.abs(first.hours-20.5),targetTolerance=1e-12;
    check(load,'frozen night',first.mode==='pho'&&targetError<targetTolerance&&last.hours===first.hours&&last.night>.5&&last.at-first.at>=5000,{first,last,targetError,targetTolerance,elapsedS:(last.at-first.at)/1000});
    await png(page,load,'L3-frozen.png');
  });
  summary.pass=summary.loads.length===3&&summary.loads.every(l=>l.pass);
}catch(error){summary.fatal=String(error.stack||error);}
finally{clearTimeout(watchdog);save();await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));}
console.log(JSON.stringify({pass:summary.pass,out,loads:summary.loads.map(l=>({id:l.id,pass:l.pass,tier:l.tier,gpu:l.gpu,requests:l.requests.length,pageerrors:l.pageerrors.length,consoleErrors:l.consoleErrors.length}))}));
process.exitCode=summary.pass?0:1;
