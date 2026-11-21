// Run against a packaged dist. Both variants enter the same local solo city.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
import {PW_URL} from '../pw.mjs';
import {serve} from '../helmet/serve.mjs';

const [variant,dist,output,only]=process.argv.slice(2);
assert.ok(['before','after'].includes(variant)&&dist&&output,'proof.mjs before|after DIST OUTPUT [width]');
fs.mkdirSync(output,{recursive:true});
const devices=[[390,844],[844,390],[360,780],[1366,768]];
const server=await serve(dist),origin=`http://127.0.0.1:${server.port}`;
const release=await acquireGpu('PHONEUX2 '+variant);
const {chromium}=await import(PW_URL);
let browser;
try {
  if(process.env.PHONEUX2_TMP)process.env.TMPDIR=process.env.PHONEUX2_TMP;
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),...(process.platform==='darwin'?['--use-angle=metal']:[]),'--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  for(const [width,height] of devices.filter(([width])=>!only||only===String(width))){
    const touch=width!==1366,device=`${width}x${height}`,context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:1,serviceWorkers:'block'});
    const page=await context.newPage(),run={variant,device,revision:JSON.parse(fs.readFileSync(path.join(dist,'version.json'))).sha,errors:[],shots:[]};
    const save=()=>fs.writeFileSync(path.join(output,device+'.json'),JSON.stringify(run,null,2)+'\n');
    const shot=async name=>{const file=device+'-'+name+'.png';await page.screenshot({path:path.join(output,file)});run.shots.push(file);};
    const press=async selector=>{const el=page.locator(selector).first();await (touch?el.tap():el.click());};
    try {
      page.setDefaultTimeout(12000);
      page.on('pageerror',e=>run.errors.push(e.message));
      if(touch){
        run.safe=width===390?{top:47,bottom:34,left:0,right:0}:width===844?{top:0,bottom:21,left:47,right:47}:{top:0,bottom:0,left:0,right:0};
        const cdp=await context.newCDPSession(page);
        try{await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:run.safe});run.safeMethod='CDP';}
        catch{
          run.safeMethod='CSS env fixture';
          await page.addInitScript(safe=>document.addEventListener('DOMContentLoaded',()=>{
            const style=document.createElement('style');
            style.textContent='#phone{'+Object.entries(safe).map(([edge,n])=>'--phone-safe-'+edge+':'+n+'px').join(';')+'}';
            document.head.append(style);
          }),run.safe);
        }
      }
      await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
      console.log(variant,device,'boot');
      await page.goto(origin+'/?qa=1&qaTier=2&time=12:00&timefreeze=1&server=off&nq2011=0&schools2011=0&assetsrc=pages',{waitUntil:'domcontentloaded',timeout:120000});
      await page.waitForFunction(()=>window.__hp?.teleport&&!document.querySelector('#startBtn')?.classList.contains('loading'),null,{timeout:150000});
      for(const sel of ['#rotateDismiss','#appearanceChoice [data-gender="male"]','#mpSolo','#startBtn'])if(await page.locator(sel).isVisible())await press(sel);
      await page.waitForTimeout(1500);
      if(await page.locator('#rotateDismiss').isVisible())await press('#rotateDismiss');
      await page.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('[data-coach="resident.later"]')?.click();(await import('/js/ui.js')).closeDialogue();__hp.pinQuality(true);});
      await page.waitForFunction(()=>document.getElementById('phoneLauncher')?.getClientRects().length);
      Object.assign(run,await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,layout:document.getElementById('phone').dataset.phoneLayout})));
      await press('#phoneLauncher');await page.waitForSelector('#phone:not([hidden])');await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(500);
      await shot('home-day');
      const pcSnapshot=async name=>{
        const markup=await page.locator('#phone').evaluate(el=>el.outerHTML.replaceAll(location.origin,'LOCAL'));
        fs.writeFileSync(path.join(output,'pc-'+name+'.html'),markup+'\n');
      };
      if(!touch)await pcSnapshot('home');
      if(variant==='after'&&touch){const {checkTouch}=await import('./touch-proof.mjs');await checkTouch({page,press,run,shot,width,height,context});}
      else {
        await page.keyboard.press('m');await page.waitForSelector('#phoneScreen #map2:not([hidden])');await page.waitForTimeout(500);await shot('maps-day');
        if(!touch)await pcSnapshot('maps');
        await page.keyboard.press('Escape');await page.waitForSelector('#phoneHome:not([hidden])');
        await page.evaluate(()=>{__hp.setTime(22/24);hp3dTheme.setMode('night');});await page.waitForTimeout(450);await shot('home-night');
        await press('#phoneClose');await page.waitForSelector('#phone[hidden]',{state:'attached'});
      }
      // Identical warmed route for the paired frame measurement (city + actual map app).
      await page.evaluate(()=>{__hp.setTime(12/24);hp3dTheme.setMode('day');});
      await page.keyboard.press('m');await page.waitForSelector('#phoneScreen #map2:not([hidden])');await page.waitForTimeout(4500);
      run.frames=await page.evaluate(()=>new Promise(resolve=>{const intervals=[];let start,previous;function sample(now){if(previous!=null)intervals.push(now-previous);else start=now;previous=now;if(now-start<6000)return requestAnimationFrame(sample);intervals.sort((a,b)=>a-b);resolve({count:intervals.length,elapsedMs:now-start,fps:intervals.length*1000/(now-start),p50:intervals[Math.floor(intervals.length*.5)],p95:intervals[Math.floor(intervals.length*.95)]});}requestAnimationFrame(sample);}));
      assert.deepEqual(run.errors,[]);console.log(variant,device,'fps',run.frames.fps.toFixed(2));
    } catch(error){run.failure=String(error);
      run.hitStack=await page.evaluate(()=>[.57,.72].map(f=>document.elementsFromPoint(innerWidth/2,innerHeight*f).map(e=>[e.tagName,e.id,e.getAttribute('class'),e.getBoundingClientRect().width,e.getBoundingClientRect().height])));
      await shot('failure').catch(()=>{});throw error;}
    finally{save();await context.close();}
  }
} finally {try{await browser?.close();}finally{release();await server.close();}}
