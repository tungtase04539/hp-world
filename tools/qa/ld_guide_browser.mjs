import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
const {chromium}=await import((await import('./pw.mjs')).PW_URL);
import {gpuChromeArgs} from './gpulock.mjs';

const port=Number(process.env.HPW_GUIDE_PORT||10120);
const out=process.env.HPW_GUIDE_OUT||'C:/Users/Admin/hp-world-work/phaseD/ld/guide_review';
fs.mkdirSync(out,{recursive:true});
const server=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1',...(process.env.HPW_GUIDE_DIST?['--directory',process.env.HPW_GUIDE_DIST]:[])],{stdio:['ignore',fs.openSync(out+'/server.log','w'),fs.openSync(out+'/server.log','a')]});
let browser;
const results=[];
try{
  let ready=false;
  for(let i=0;i<30;i++){
    if(server.exitCode!==null)throw new Error('Guide server stopped');
    try{const r=await fetch(`http://127.0.0.1:${port}/cam-nang/`);if(r.ok){ready=true;break;}}catch{}
    await delay(200);
  }
  assert.ok(ready,'guide server did not start');
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:process.env.HPW_GUIDE_SOFTWARE==='1'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--use-angle=d3d11','--enable-gpu',...gpuChromeArgs()]});
  const viewports=process.env.HPW_GUIDE_ALL_VIEWPORTS==='1'?[[1366,768,false],[390,844,true],[360,740,true],[844,390,true],[740,360,true]]:[[1366,768,false],[390,844,true]];
  for(const [width,height,mobile] of viewports)for(const lang of ['vi','en']){
    const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
    await ctx.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
    const page=await ctx.newPage();const errors=[],bad=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)bad.push(`${r.status()} ${r.url()}`);});
    const url=`http://127.0.0.1:${port}/cam-nang/${lang==='en'?'?lang=en':''}`;
    await page.goto(url,{waitUntil:'networkidle'});
    assert.equal(await page.locator('html').getAttribute('lang'),lang);
    assert.equal(await page.locator('.section').count(),18);
    assert.equal(await page.locator('#toc a').count(),18);
    assert.ok(await page.locator('#welcome').isVisible());
    assert.equal(await page.locator('#privacy').getAttribute('href'),'../privacy.html');
    assert.ok(await page.locator('#places li').count()>=15);
    assert.ok(await page.locator('.section img').count()===3);
    assert.equal(await page.locator('body').evaluate(e=>e.scrollWidth<=innerWidth+1),true,'horizontal overflow');
    await page.locator('#search').fill(lang==='vi'?'bản đồ':'map');
    assert.ok(await page.locator('.section:visible').count()>0);
    assert.ok(await page.locator('.section:visible').count()<18);
    await page.locator('#search').fill('zz-no-match-948');
    assert.ok(await page.locator('#empty').isVisible());
    assert.equal(await page.locator('#toc a:visible').count(),0);
    if(lang==='vi'){
      await page.locator('#search').fill('di lai');
      assert.ok(await page.locator('#travel').isVisible(),'accent-insensitive Vietnamese search');
    }
    await page.locator('#search').fill('');
    await page.locator('#toc a[href="#places"]').click();
    assert.equal(new URL(page.url()).hash,'#places');
    await page.goto(url+'#%',{waitUntil:'networkidle'});
    assert.ok(await page.locator('#welcome').isVisible(),'malformed fragment keeps guide readable');
    await page.screenshot({path:`${out}/guide-${width}x${height}-${lang}.png`});
    assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
    const perf=process.env.HPW_FUNCTIONAL_ONLY==='1'?{}:await page.evaluate(()=>({transfer:performance.getEntriesByType('resource').reduce((s,x)=>s+x.transferSize,0),dom:document.querySelectorAll('*').length}));
    results.push({width,height,lang,errors,bad,...perf});
    await ctx.close();
  }
  const landing=await browser.newPage();
  await landing.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  await landing.goto(`http://127.0.0.1:${port}/`,{waitUntil:'domcontentloaded'});
  assert.equal(await landing.locator('#brandGuide').getAttribute('href'),'cam-nang/');
  assert.ok(await landing.locator('#brandGuide').isVisible());
  await landing.close();
  // PRE-C2C: the legal page must select the truthful solo copy or the online draft.
  const built=!!process.env.HPW_GUIDE_DIST;
  const publicSolo=built&&/PUBLIC_SOLO_SITE\s*=\s*true/.test(fs.readFileSync(process.env.HPW_GUIDE_DIST+'/js/site_mode.js','utf8'));
  const siteOnline=built&&!publicSolo;
  for(const kind of ['privacy','terms'])for(const lang of ['vi','en'])for(const onlineQuery of [false,true]){
    // Public solo builds intentionally ignore a pasted server query, including
    // legal copy. A query must not claim account/chat processing on that site.
    const online=!publicSolo&&(siteOnline||onlineQuery);
    const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
    await page.goto(`http://127.0.0.1:${port}/${kind}.html?lang=${lang}${onlineQuery?'&server=wss://example.invalid':''}`,{waitUntil:'networkidle'});
    const text=await page.locator('main').innerText();
    if(online){
      // LEGAL1 19/11/2026: the online pages are final; they show the last-updated date, never a draft notice.
      assert.match(text,lang==='vi'?/Cập nhật lần cuối: 20\/11\/2026/:/Last updated: 20 November 2026/);assert.doesNotMatch(text,/Bản nháp|Draft/i);
      if(kind==='privacy')assert.match(text,lang==='vi'?/phiên đã ghi bị xoá/:/recorded sessions are deleted/);
      assert.doesNotMatch(text,/chưa triển khai bộ thu|has no such collector|Dưới 12|under 12/);
    }else{
      assert.doesNotMatch(text,/Bản nháp|Draft|14 ngày|14 days/);
      assert.match(text,/hp3d\.quan\.solo\.v1/);assert.match(text,/hp3d\.interior\.phone\.solo\.v1/);
    }
    assert.deepEqual(errors,[]);await page.screenshot({path:`${out}/${kind}-${online?'online':'solo'}-${lang}.png`});
    results.push({page:kind,lang,online,errors});await page.close();
  }
  fs.writeFileSync(out+'/results.json',JSON.stringify(results,null,2)+'\n');
  console.log(JSON.stringify(results));
}finally{await browser?.close();server.kill();}
