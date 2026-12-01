import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/c2/fix-content-evidence';
fs.mkdirSync(out,{recursive:true});
const server=spawn('python',['-m','http.server','10900','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
try {
  for(let i=0;i<40;i++){try{if((await fetch('http://127.0.0.1:10900/')).ok)break;}catch{}await delay(200);}
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11',...gpuChromeArgs()]});
  for(const lang of ['vi','en']) {
    const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/js/solo.js',r=>r.fulfill({contentType:'text/javascript',body:'export const PUBLIC_SOLO=false;'}));
    await page.route('**/entry-fixture',r=>r.fulfill({contentType:'text/html',body:'<html><head><link rel="stylesheet" href="/css/port-kit.css"></head><body></body></html>'}));
    await page.goto('http://127.0.0.1:10900/entry-fixture');
    await page.evaluate(async lang=>{
      const {enterIdentity}=await import('/js/entry.js');
      window.exchangeCalls=0;
      const session={access_token:'fixture',user:{id:'fixture'}};
      window.entryResult=enterIdentity({client:{auth:{getSession:async()=>({data:{session}})}},session:{exchangeIdentity:async(_token,body)=>{if(!body)return {ok:false,error:'terms_required'};window.exchangeCalls++;return {ok:false,error:'fixture'};}},options:{}},{lang});
    },lang);
    await page.locator('[name=nickname]').fill('Test Resident');await page.locator('[name=terms]').check();
    const year=new Date().getFullYear();
    await page.locator('[name=year]').fill(String(year-16));
    // Invoke submit directly too: HTML max alone must not be the age check.
    await page.locator('form').evaluate(f=>f.dispatchEvent(new Event('submit',{cancelable:true})));
    assert.equal(await page.evaluate(()=>window.exchangeCalls),0,'unknown birthday must not admit the current 16-year cohort');
    assert.equal(await page.locator('[name=year]').getAttribute('max'),String(year-17));
    await page.locator('[name=year]').fill(String(year-17));
    await page.locator('form').evaluate(f=>f.dispatchEvent(new Event('submit',{cancelable:true})));
    await page.waitForFunction(()=>window.exchangeCalls===1);
    assert.deepEqual(errors,[]);await page.close();
  }
  fs.writeFileSync(out+'/entry.json',JSON.stringify({languages:['vi','en'],blocked:'year-16',allowed:'year-17',errors:[]},null,2));
} finally {await browser?.close();server.kill();}
