// The same local solo city and native input path are used for both revisions.
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
import {PW_URL} from '../pw.mjs';

export const devices=[[390,844],[844,390],[360,780],[1366,768]];

export async function withCityBrowser(label,work){
  const release=await acquireGpu('PHONEUX2 '+label);
  let browser;
  try{
    if(process.env.PHONEUX2_TMP)process.env.TMPDIR=process.env.PHONEUX2_TMP;
    const {chromium}=await import(PW_URL);
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[
      ...gpuChromeArgs(),...(process.platform==='darwin'?['--use-angle=metal']:[]),'--enable-gpu',
      '--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding',
    ]});
    await work(browser);
  }finally{try{await browser?.close();}finally{release();}}
}
export function cityContext(browser,width,height){
  const touch=width!==1366;
  return browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:1,serviceWorkers:'block'});
}
export async function enterCity(page,origin,width,run,{seed,v2=false}={}){
  const context=page.context(),touch=width!==1366;
  const press=async selector=>{const el=page.locator(selector).first();await(touch?el.tap():el.click());};
  page.setDefaultTimeout(12000);page.on('pageerror',e=>run.errors.push(e.message));
  if(touch){
    run.safe=width===390?{top:47,bottom:34,left:0,right:0}:width===844?{top:0,bottom:21,left:47,right:47}:{top:0,bottom:0,left:0,right:0};
    const cdp=await context.newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:run.safe});
  }
  if(seed!==undefined)await page.addInitScript(seed=>{
    let state=seed;
    Math.random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
  },seed);
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const route='/?qa=1&qaTier=2&time=12:00&timefreeze=1&server=off&nq2011=0&schools2011=0&assetsrc=pages';
  await page.goto(origin+route+(seed!==undefined?'&weather=clear&aq=0':'')+(v2?'&v2=1':''),{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__hp?.teleport&&!document.querySelector('#startBtn')?.classList.contains('loading'),null,{timeout:150000});
  for(const sel of ['#rotateDismiss','#appearanceChoice [data-gender="male"]','#mpSolo','#startBtn']){
    if(await page.locator(sel).isVisible())await press(sel);
  }
  await page.waitForTimeout(1500);
  if(await page.locator('#rotateDismiss').isVisible())await press('#rotateDismiss');
  if(v2){
    const picker=page.locator('.v2-origin-layer');
    await picker.waitFor();await press('.v2-origin-layer .v2-origin-footer > button');
    if(await picker.locator('.v2-origin-confirm button').first().isVisible())await press('.v2-origin-confirm button');
    await picker.waitFor({state:'detached'});
    const story=page.locator('#v2-story-scene');
    await story.waitFor();await page.keyboard.press('Escape');await story.waitFor({state:'hidden'});
  }
  run.quality=await page.evaluate(async()=>{
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    document.querySelector('[data-coach="resident.later"]')?.click();
    (await import('/js/ui.js')).closeDialogue();return __hp.pinQuality(true);
  });
  await page.waitForFunction(()=>document.getElementById('phoneLauncher')?.getClientRects().length);
  Object.assign(run,await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,layout:document.getElementById('phone').dataset.phoneLayout})));
  return press;
}
export function measureFrames(page,ms){
  return page.evaluate(duration=>new Promise(resolve=>{
    const intervals=[];let start,previous;
    function sample(now){
      if(previous!==undefined)intervals.push(now-previous);else start=now;
      previous=now;
      if(now-start<duration){requestAnimationFrame(sample);return;}
      intervals.sort((a,b)=>a-b);
      resolve({count:intervals.length,elapsedMs:now-start,fps:intervals.length*1000/(now-start),
        p50:intervals[Math.floor(intervals.length*.5)],p95:intervals[Math.floor(intervals.length*.95)]});
    }
    requestAnimationFrame(sample);
  }),ms);
}
