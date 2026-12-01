// Linux box entry only. All layout probes attach to the stock shooter's one
// Chromium session. Cross-platform *.test.mjs never import this file.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import os from 'node:os';
import {spawnBounded,waitDevToolsPort} from '../eph_ports.mjs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from '/usr/local/lib/node_modules/playwright-core/index.mjs';

const repo=fileURLToPath(new URL('../../../../',import.meta.url));
const out=process.env.NX45_OUT??'/work/evidence/nxib/browser';
const cdpTmp=fs.mkdtempSync(path.join(os.tmpdir(),'nx45-cdp-'));
let port;
fs.mkdirSync(out,{recursive:true});
const log=fs.openSync(path.join(out,'game-shot.log'),'w');
const args=['/opt/box/game-shot.mjs','--root',repo,'--name','nx45-fixture','--out',path.join(out,'stock'),
  '--path','/tests/v2/fixtures/nx45/contacts.html','--start','off','--title-shot','off','--qa','off','--frames','0','--settle-s','0',
  '--shots','2','--every-s','500','--w','390','--h','844','--port','0','--ready-timeout-s','90','--timeout-s','560',
  '--chrome-arg','--remote-debugging-port=0'];
const {child:shooter,done}=spawnBounded(process.execPath,args,{cwd:repo,env:{...process.env,TMPDIR:cdpTmp},stdio:['ignore',log,log]},570000);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const result={mode:'CPU DOM layout/function only; injected snapshots, real mount/lifecycle/G14; no world boot or performance claim',
  command:`node ${args.join(' ')} (node-side deadline 570s)`,assertions:[],captures:[],errors:[],consoleErrors:[],requests:[],pass:false,
  hashes:Object.fromEntries(['js/phone/npc_contacts.js','css/v2/npc_contacts.css'].map(p=>[p,createHash('sha256').update(fs.readFileSync(path.join(repo,p))).digest('hex')]))};
const save=()=>fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2)+'\n');
const check=(ok,message)=>{result.assertions.push({message,pass:!!ok});save();assert.ok(ok,message);};
const selector=id=>`[data-i1-key="${id}"]`;
let browser,page;
async function capture(name){
  const boxes=await page.evaluate(()=>{
    const box=el=>{const b=el.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height};};
    const root=document.querySelector('[data-app="npc-contacts"]');
    return {viewport:{w:innerWidth,h:innerHeight},document:{client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth},
      root:{...box(root),client:root.clientWidth,scroll:root.scrollWidth,top:root.scrollTop},
      controls:[...root.querySelectorAll('button')].map(el=>({key:el.dataset.i1Key??el.dataset.action,text:el.textContent,disabled:el.disabled,...box(el)})),
      avatars:[...root.querySelectorAll('.nx45-avatar')].map(box),
      overflow:[...root.querySelectorAll('*')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>({tag:el.tagName,cls:el.className,client:el.clientWidth,scroll:el.scrollWidth,...box(el)}))};
  });
  result.captures.push({name,...boxes});save();
  check(boxes.document.scroll<=boxes.document.client&&boxes.root.scroll<=boxes.root.client,`${name}: no horizontal overflow`);
  for(const b of boxes.controls)check(b.w>=44&&b.h>=44,`${name}: ${b.key} target at least 44px`);
  for(const b of boxes.controls.filter(b=>b.key?.startsWith('contact:')))check(b.h>=68,`${name}: ${b.key} row at least 68px`);
  await page.screenshot({path:path.join(out,name+'.png'),timeout:30000});
}
async function reachable(name){
  const controls=page.locator('[data-app="npc-contacts"] button');
  for(let i=0;i<await controls.count();i++){
    const el=controls.nth(i);await el.scrollIntoViewIfNeeded();
    const b=await el.boundingBox(),vp=page.viewportSize(),key=await el.getAttribute('data-i1-key');
    check(b&&b.x>=0&&b.y>=0&&b.x+b.width<=vp.width+.5&&b.y+b.height<=vp.height+.5,`${name}: ${key} reachable by normal scrolling`);
    result.captures.push({name:name+'-reach',key,...b});
  }
  save();
}
try{
  save();
  const cdpDeadline=Date.now()+45000;
  ({port}=await waitDevToolsPort(cdpTmp,{timeoutMs:45000,alive:()=>shooter.exitCode===null}));
  for(let i=0;i<90&&Date.now()<cdpDeadline;i++){
    try{if((await fetch(`http://127.0.0.1:${port}/json/version`)).ok)break;}catch{}
    if(shooter.exitCode!==null)throw Error('stock shooter exited before CDP');await sleep(500);
  }
  browser=await chromium.connectOverCDP(`http://127.0.0.1:${port}`,{timeout:30000});
  for(let i=0;i<60&&!page;i++){
    page=browser.contexts().flatMap(ctx=>ctx.pages()).find(p=>p.url().includes('/nx45/contacts.html'));if(!page)await sleep(500);
  }
  assert.ok(page,'fixture page is owned by stock shooter');
  result.ports={cdp:port,shot:Number(new URL(page.url()).port)};save();
  page.on('pageerror',e=>{result.errors.push(e.message);save();});
  page.on('console',m=>{if(m.type()==='error'){result.consoleErrors.push(m.text());save();}});
  page.on('requestfailed',r=>{result.requests.push({url:r.url(),failure:r.failure()});save();});
  page.on('response',r=>{if(r.status()>=400){result.requests.push({url:r.url(),status:r.status()});save();}});
  await page.waitForFunction(()=>!!window.__nx45,{timeout:60000});
  await page.emulateMedia({reducedMotion:'reduce'});
  // Wait for the shooter's own first screenshot before resizing its page.
  const first=path.join(out,'stock/nx45-fixture/01.png');
  for(let i=0;i<120&&!fs.existsSync(first);i++){if(shooter.exitCode!==null)throw Error('stock shooter exited before first screenshot');await sleep(500);}
  check(fs.existsSync(first),'stock shooter captured the fixture first');
  for(const [w,h]of [[390,844],[844,390],[640,360],[1280,800]]){
    const tag=`${w}x${h}`;console.log('NX45_BROWSER '+tag);await page.setViewportSize({width:w,height:h});
    await page.evaluate(()=>window.__nx45.reset());await capture(tag+'-list');await reachable(tag+'-list');
    check(await page.locator('.nx45-contact').first().evaluate(el=>getComputedStyle(el).transitionDuration)==='0s',tag+': reduced motion removes transitions');
    check((await page.locator('.nx45-avatar').first().boundingBox()).width===44,tag+': list avatar 44px');
    // Real keyboard activation, with a scrolled originating row.
    const row=page.locator(selector('contact:npc.b'));
    await page.locator('.i1-phone').evaluate(el=>{el.scrollTop=180;});await row.focus();
    const saved=await page.locator('.i1-phone').evaluate(el=>el.scrollTop);
    check(saved>0,tag+': originating list has a nonzero scroll offset');
    await row.press('Enter');await page.waitForSelector(selector('back'));await capture(tag+'-detail-keyboard');
    check(await page.locator(selector('back')).evaluate(el=>el===document.activeElement),tag+': Enter opens detail and focuses Back');
    check((await page.locator('.nx45-avatar').boundingBox()).width===72,tag+': detail avatar 72px');await reachable(tag+'-detail');
    await page.locator(selector('back')).focus();await page.keyboard.press('Space');await page.waitForSelector(selector('contact:npc.b'));
    check(await row.evaluate(el=>el===document.activeElement),tag+': Space on Back restores originating row focus');
    check(await page.locator('.i1-phone').evaluate(el=>el.scrollTop)===saved,tag+': Back restores saved root scroll');await capture(tag+'-back');
    await page.locator(selector('contact:npc.a')).press('Space');await page.waitForSelector(selector('story'));
    await capture(tag+'-detail-story');await reachable(tag+'-detail-story');
    await page.evaluate(()=>window.__nx45.long());await capture(tag+'-long-content');await reachable(tag+'-long-content');await capture(tag+'-long-bottom');
    await page.locator(selector('close')).scrollIntoViewIfNeeded();await capture(tag+'-long-top');
    // English content and the other theme use the same app and document.
    await page.evaluate(()=>{document.documentElement.dataset.theme='night';return window.__nx45.reset('en');});
    await capture(tag+'-en-list');await page.locator(selector('contact:npc.a')).press('Enter');await page.evaluate(()=>window.__nx45.long());
    await capture(tag+'-en-long');await reachable(tag+'-en-long');await capture(tag+'-en-long-bottom');
    await page.evaluate(()=>{document.documentElement.dataset.theme='day';});
  }
  const handoff=await page.evaluate(async()=>{
    const f=window.__nx45;await f.reset();f.host.querySelector('[data-i1-key="contact:npc.a"]').click();
    await Promise.resolve();await Promise.resolve();const action=f.host.querySelector('[data-i1-key="story"]');action.click();action.click();
    await Promise.resolve();await Promise.resolve();await Promise.resolve();
    return {opens:f.opens,args:f.args,closes:f.closes};
  });
  check(handoff.opens===1&&handoff.args[0]===0&&handoff.closes===1,'browser notebook handoff calls once with zero args then closes once');
  const cleanup=await page.evaluate(()=>{const f=window.__nx45;f.stop();f.stop();return {links:document.querySelectorAll('link[data-nx45-contacts],link[data-i1-phone],link[data-v2kit]').length,root:!!document.querySelector('.i1-phone'),counts:f.f.counts};});
  check(cleanup.links===0&&!cleanup.root&&cleanup.counts.listeners===0&&cleanup.counts.disposals===0,'browser disposal removes all owned CSS, view and borrowed listener');
  result.stock=JSON.parse(fs.readFileSync(path.join(out,'stock/nx45-fixture/summary.json'),'utf8'));
  check(result.stock.pageerrors.length===0&&result.stock.consoleErrors.length===0&&result.stock.failedRequests.length===0&&result.stock.httpErrors.length===0,'stock launcher recorded no failures during initial load');
  check(result.errors.length===0&&result.consoleErrors.length===0&&result.requests.length===0,'no JS, console or request failures');result.pass=true;save();
}catch(error){result.failure=String(error.stack??error);save();console.error(error);process.exitCode=1;}
finally{
  if(page)await page.evaluate(()=>window.__nx45?.stop?.()).catch(()=>{});
  // Close the one browser before terminating its bounded screenshot parent.
  if(browser)await browser.close().catch(()=>{});
  if(shooter.exitCode===null&&shooter.signalCode===null){try{process.kill(-shooter.pid,'SIGTERM');}catch{}}
  result.shooter=await Promise.race([done,sleep(5000).then(()=>({pending:true}))]);
  if(result.shooter.pending){try{process.kill(-shooter.pid,'SIGKILL');}catch{}result.shooter=await done;}
  fs.rmSync(cdpTmp,{recursive:true,force:true});
  fs.closeSync(log);save();
}
