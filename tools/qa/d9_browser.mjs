import assert from 'node:assert/strict';
import { PW_URL } from './pw.mjs';
import { gpuChromeArgs } from './gpulock.mjs';
import os from 'node:os';
import path from 'node:path';
const { chromium } = await import(PW_URL);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless:true, args:['--use-angle=d3d11',...gpuChromeArgs()] });
try {
  const captchaContext=await browser.newContext(),captchaPage=await captchaContext.newPage();
  try {
    await captchaPage.goto('http://127.0.0.1:9803/');
    const sdk=await captchaPage.evaluate(async()=>{
      const {identityClient}=await import('./js/net/supabase.js');
      const c=await identityClient({enabled:true,url:'https://jenbqabgxlnefxaoxeoc.supabase.co',anonKey:'fixture-public-only'});
      return typeof c.auth.signInAnonymously==='function'&&typeof c.auth.linkIdentity==='function';
    });
    assert.equal(sdk,true);
    const official=await captchaPage.evaluate(async()=>{
      const {captcha}=await import('./js/net/supabase.js');
      return Promise.race([captcha('1x00000000000000000000AA').then(t=>typeof t==='string'&&t.length>0,()=>false),new Promise(resolve=>setTimeout(()=>resolve(false),30000))]);
    });
    console.log(JSON.stringify({officialCloudflareLocalhostTestKey:official,pinnedBrowserSdkLoaded:sdk}));
  }finally{await captchaContext.close();}
  for (const viewport of [{width:1280,height:800},{width:390,height:844}]) {
    const context = await browser.newContext({ viewport, reducedMotion:'reduce', ...(viewport.width===390?{isMobile:true,hasTouch:true,deviceScaleFactor:2}:{}) });
    const page = await context.newPage(), errors=[]; page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:9803/index.html?server=http://127.0.0.1:9804');
    await page.evaluate(()=>history.replaceState(null,'',location.pathname));
    await page.evaluate(async () => {
      const { enterIdentity } = await import('./js/entry.js');
      let identity=null;
      window.d9={calls:[],done:false,ctx:{ options:{enabled:true,siteKey:'1x00000000000000000000AA',policyVersion:'demo-2026-10-25'},client:{auth:{getSession:async()=>({data:{session:identity}}),signInAnonymously:async()=>{identity={access_token:'mock',user:{id:'same-user'}};return {data:{session:identity}};},linkIdentity:async opts=>{window.d9.link=opts;return {data:{}};} }},session:{hasAccount:false,exchangeIdentity:async(token,fields)=>{window.d9.calls.push({token,fields});return {ok:true,account:{id:'same-game-id'}};}}}};
      // Official Cloudflare test key has its own integration probe; deterministic UI fixture supplies its callback.
      window.turnstile={render:(_el,opts)=>{setTimeout(()=>opts.callback('test-captcha'),0);return 1;},remove:()=>{}};
      enterIdentity(window.d9.ctx).then(r=>{window.d9.done=r;});
    });
    const d=page.locator('.pc-entry'); await d.waitFor({state:'visible'});
    const bounds=await d.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=viewport.width+1,'entry overflows viewport');
    assert.match(await d.evaluate(el=>getComputedStyle(el).fontFamily),/Be Vietnam Pro/);
    const started=Date.now();
    await d.locator('[name=nickname]').fill('KhachBien'); await d.locator('[name=year]').fill('2020'); await d.locator('[name=terms]').check();
    await d.locator('[type=submit]').click(); assert.equal(await page.evaluate(()=>window.d9.calls.length),0);
    await d.locator('[name=year]').fill('2000'); await d.locator('[name=gender]').selectOption('1');
    await page.screenshot({path:path.join(os.tmpdir(),`d9-entry-${viewport.width}.png`)});
    await d.locator('[type=submit]').click();
    await page.waitForFunction(()=>window.d9.done===true);
    assert.ok(Date.now()-started<30000); assert.equal(await page.evaluate(()=>window.d9.calls[0].fields.gender),1);
    assert.equal(new URL(page.url()).search,'');
    await page.evaluate(async()=>{
      const {enterIdentity}=await import('./js/entry.js');const auth=window.d9.ctx.client.auth,original=auth.getSession;
      sessionStorage.setItem('phocang.linkBackup',JSON.stringify({access_token:'backup',refresh_token:'fixture'}));
      auth.getSession=async()=>({data:{session:null},error:{code:'callback_failed'}});
      auth.setSession=async backup=>{window.d9.restored=backup.access_token==='backup'&&backup.refresh_token==='fixture';auth.getSession=original;return original();};
      history.replaceState(null,'',location.pathname+'?error=identity_already_exists');
      enterIdentity(window.d9.ctx).then(r=>{window.d9.recovered=r;});
    });
    await page.locator('dialog[aria-labelledby=pc-account-choice-title] button').first().click();
    await page.waitForFunction(()=>window.d9.recovered===true&&window.d9.restored===true);
    assert.equal(new URL(page.url()).search,'');
    await page.evaluate(async()=>{
      const {googleLink}=await import('./js/net/supabase.js'); await googleLink(window.d9.ctx.client);
      const {saveCharacter}=await import('./js/ui/save-character.js');
      document.getElementById('welcome').hidden=true;document.getElementById('titleScreen').hidden=true;
      window.reminder=saveCharacter({identityOptions:async()=>({ok:true,body:{enabled:true}}),exchangeIdentity:async()=>({ok:true,googleLinked:false})},{getClient:async()=>window.d9.ctx.client});
      window.reminder.tick(1);
    });
    assert.equal(await page.evaluate(()=>window.d9.link.provider),'google');
    assert.equal(await page.locator('.pc-save').evaluate(el=>el.classList.contains('pc-save-pulse')),false);
    // Avoid SDK networking in reminder fixture while checking the actual DOM and motion policy.
    await page.evaluate(()=>{for(let i=0;i<600;i++)window.reminder.tick(1);});
    assert.equal(await page.locator('.pc-save').evaluate(el=>el.classList.contains('pc-save-pulse')),true);
    await page.emulateMedia({reducedMotion:'no-preference'});
    assert.equal(await page.locator('.pc-save').evaluate(el=>getComputedStyle(el).animationIterationCount),'3');
    await page.waitForTimeout(150);
    const before=await page.locator('.pc-save').evaluate(el=>el.getAnimations()[0].currentTime);
    await page.evaluate(()=>{window.reminder.milestone();window.reminder.tick(0);});
    const after=await page.locator('.pc-save').evaluate(el=>el.getAnimations()[0].currentTime);
    assert.ok(after<before,'the first economy milestone restarts the gentle reminder after the timer');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.screenshot({path:path.join(os.tmpdir(),`d9-${viewport.width}.png`)});
    assert.equal(await page.locator('.pc-save').evaluate(el=>getComputedStyle(el).animationName),'none');
    await page.locator('.pc-save button').nth(1).click(); assert.equal(await page.locator('.pc-save').isVisible(),false);
    assert.deepEqual(errors,[]); console.log(JSON.stringify({viewport,entryFormMs:Date.now()-started,jsErrors:errors.length,mockLink:true}));
    await context.close();
  }
  const sdkMock = `window.supabase={createClient:()=>({auth:{
    getSession:async()=>{if(!localStorage.getItem('d9.fixture.identity'))return {data:{session:null}};const linked=localStorage.getItem('d9.fixture.linked')==='1';const r=await fetch('http://127.0.0.1:9804/qa/d9/token'+(linked?'?linked=1':''));const j=await r.json();return {data:{session:{access_token:j.token,refresh_token:'fixture',user:{id:'12345678-2222-4333-8444-123456789012'}}}};},
    signInAnonymously:async function(){localStorage.setItem('d9.fixture.identity','1');return this.getSession();},
    linkIdentity:async function(o){window.d9Provider=o.provider;localStorage.setItem('d9.fixture.linked','1');return {data:{}};},
    refreshSession:async function(){return this.getSession();},
    signInWithOAuth:async function(o){window.d9LoginProvider=o.provider;localStorage.setItem('d9.fixture.identity','1');localStorage.setItem('d9.fixture.linked','1');return {data:{}};}
  }})};`;
  let desktopAccount;
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
    const quality=viewport.width===390?'lite':'full';
    const ctx=await browser.newContext({viewport,reducedMotion:'reduce',...(viewport.width===390?{isMobile:true,hasTouch:true,deviceScaleFactor:2}:{})}),p=await ctx.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/lib/supabase/supabase-2.79.0.js',r=>r.fulfill({contentType:'text/javascript',body:sdkMock}));
    await p.addInitScript(()=>{window.turnstile={render:(_el,o)=>{setTimeout(()=>o.callback('fixture-captcha'),0);return 1;},remove:()=>{}};});
    await p.goto('http://127.0.0.1:9803/?server=http://127.0.0.1:9804&quality='+quality);
    const t=Date.now();
    if(viewport.width===390){
      await p.locator('#brandGoogle').click();await p.waitForFunction(()=>window.d9LoginProvider==='google');
      await p.evaluate(()=>history.replaceState(null,'',location.href+'&qa=1'));
      await p.locator('#brandPlay').click();
    }else{
      await p.locator('#brandPlay').click();const d=p.locator('.pc-entry');await d.waitFor();
      await d.locator('[name=nickname]').fill('KhachDesktop');
      await d.locator('[name=gender]').selectOption('1');
      await d.locator('[name=year]').fill('2000');await d.locator('[name=terms]').check();
      await p.evaluate(()=>history.replaceState(null,'',location.href+'&qa=1'));
      await d.locator('[type=submit]').click();
    }
    await p.waitForFunction(()=>window.__hp?.net?.status()?.conn==='live' && !document.getElementById('hud').classList.contains('hidden'),null,{timeout:120000});
    const entered=Date.now()-t;assert.ok(entered<30000,'entry exceeded 30 seconds: '+entered);
    await p.waitForTimeout(1000);
    assert.deepEqual(errors,[]);
    await p.keyboard.press('Escape');
    if(viewport.width!==390){
      await p.locator('.pc-save .primary').click();await p.waitForFunction(()=>window.d9Provider==='google');
    }
    await p.waitForFunction(()=>document.querySelector('.pc-save')?.hidden);
    const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('hp3d.mp.v1'))['http://127.0.0.1:9804'].account.id);
    if(viewport.width===390)assert.equal(saved,desktopAccount);else desktopAccount=saved;
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('hp3d.mp.v1'))['http://127.0.0.1:9804'].account.nickname),'KhachDesktop');
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('hp3d.appearance.v1')).gender),'female');
    await p.evaluate(q=>history.replaceState(null,'',location.pathname+'?server=http://127.0.0.1:9804&quality='+q),quality);
    await p.reload();await p.evaluate(()=>history.replaceState(null,'',location.href+'&qa=1'));await p.locator('#brandPlay').click();
    await p.waitForFunction(()=>window.__hp?.net?.status()?.conn==='live' && !document.getElementById('hud').classList.contains('hidden'),null,{timeout:120000});
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('hp3d.mp.v1'))['http://127.0.0.1:9804'].account.id),saved);
    console.log(JSON.stringify({viewport,quality,gameEntryMs:entered,mockedGoogle:true,sameGameAccountOnReturn:true,jsErrors:errors.length}));
    await ctx.close();
  }
} finally { await browser.close(); }
