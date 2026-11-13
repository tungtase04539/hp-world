// Box-only runner: one stock-shooter session, reused through CDP. Portable
// Node test files neither import nor invoke this entry point.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import os from 'node:os';
import {spawnBounded,waitDevToolsPort} from '../eph_ports.mjs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from '/usr/local/lib/node_modules/playwright-core/index.mjs';

const repo=fileURLToPath(new URL('../../../../',import.meta.url));
const out=process.env.NX117_OUT??'/work/evidence/nxxe/browser';
const cdpTmp=fs.mkdtempSync(path.join(os.tmpdir(),'nx117-cdp-'));
let port;
fs.mkdirSync(out,{recursive:true});const log=fs.openSync(path.join(out,'game-shot.log'),'w');
const args=['/opt/box/game-shot.mjs','--root',repo,'--name','nx117-fixture','--out',path.join(out,'stock'),
  '--path','/tests/v2/fixtures/nx117/talk.html','--start','off','--title-shot','off','--qa','off','--frames','0','--settle-s','0',
  '--shots','2','--every-s','500','--w','390','--h','844','--port','0','--ready-timeout-s','90','--timeout-s','590',
  '--chrome-arg','--remote-debugging-port=0'];
const {child:shooter,done}=spawnBounded(process.execPath,args,{cwd:repo,env:{...process.env,TMPDIR:cdpTmp},stdio:['ignore',log,log]},600000);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const result={mode:'CPU DOM view and local authored-content fixture; no world/GPU/performance proof',sessionCount:1,
  command:`node ${args.join(' ')} (node-side deadline 600s)`,assertions:[],captures:[],errors:[],consoleErrors:[],requests:[],pass:false,
  hashes:Object.fromEntries(['js/npc80/talk_ui.js','js/npc80/street_news.js','tests/v2/fixtures/nx117/talk.mjs'].map(p=>[p,createHash('sha256').update(fs.readFileSync(path.join(repo,p))).digest('hex')]))};
const save=()=>fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2)+'\n');
const check=(ok,message)=>{result.assertions.push({message,pass:!!ok});save();assert.ok(ok,message);};
let browser,page;
const rootSelector='[data-npc80-talk]';
async function capture(name){
  const boxes=await page.evaluate(()=>{
    const box=el=>{const b=el.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height};};
    const root=document.querySelector('[data-npc80-talk]'),news=root.querySelector('[data-npc80-news]');
    return {viewport:{w:innerWidth,h:innerHeight},document:{client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth},
      root:{...box(root),client:root.clientWidth,scroll:root.scrollWidth,top:root.scrollTop},news:news?{...box(news),event:news.dataset.eventId,text:news.textContent}:null,
      controls:[...root.querySelectorAll('button')].map(el=>({text:el.textContent,...box(el)})),
      overflow:[...root.querySelectorAll('*')].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+1).map(el=>({tag:el.tagName,client:el.clientWidth,scroll:el.scrollWidth,...box(el)}))};
  });
  result.captures.push({name,...boxes});save();
  check(boxes.document.scroll<=boxes.document.client&&boxes.root.scroll<=boxes.root.client&&boxes.overflow.length===0,name+': no horizontal overflow');
  check(boxes.root.x>=0&&boxes.root.x+boxes.root.w<=boxes.viewport.w+.5,name+': dialog stays within viewport');
  for(const b of boxes.controls)check(b.w>=44&&b.h>=44,name+': '+b.text+' target >=44px');
  await page.screenshot({path:path.join(out,name+'.png'),timeout:30000});
}
async function reachable(name){
  const controls=page.locator(rootSelector+' button');
  for(let i=0;i<await controls.count();i++){
    const control=controls.nth(i);await control.scrollIntoViewIfNeeded();const box=await control.boundingBox(),vp=page.viewportSize();
    const hit=await control.evaluate(el=>{const b=el.getBoundingClientRect();return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));});
    check(box&&box.x>=0&&box.y>=0&&box.x+box.width<=vp.width+.5&&box.y+box.height<=vp.height+.5&&hit,name+': '+await control.textContent()+' reachable by normal scrolling');
    result.captures.push({name:name+'-reach',text:await control.textContent(),box,hit});
  }
  save();
}
async function focusUpdates(name){
  const preserved=await page.evaluate(()=>{
    const f=window.__nx117,root=f.talk.root,buttons=[...root.querySelectorAll('button')];
    buttons.at(-1).focus();const scroll=root.scrollTop,news=root.querySelector('[data-npc80-news]');
    let focusCalls=0;const originalFocus=HTMLElement.prototype.focus;HTMLElement.prototype.focus=function(...args){focusCalls++;return originalFocus.apply(this,args);};
    const observer=new MutationObserver(()=>{});observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true});
    try{
      for(let i=0;i<12;i++)f.step(f.context.state.nowMs+1);
      const unchangedWrites=observer.takeRecords().length;
      f.context.game.i1Client.content.tables.events.rows.find(r=>r.id==='xe_chet_may').title.en+=' '+f.args.line.en;
      f.frame();const updatedRow=root.querySelector('[data-npc80-news]')===news;
      f.step(f.instant(2,21));const occurrence=root.querySelector('[data-npc80-news]').dataset.eventId;
      return {sameControls:buttons.every((b,i)=>root.querySelectorAll('button')[i]===b),sameFocus:document.activeElement===buttons.at(-1),
        sameScroll:root.scrollTop===scroll,unchangedWrites,focusCalls,updatedRow,occurrence};
    }finally{observer.disconnect();HTMLElement.prototype.focus=originalFocus;}
  });
  result.captures.push({name:name+'-focus',...preserved});save();
  check(preserved.sameControls&&preserved.sameFocus&&preserved.unchangedWrites===0&&preserved.focusCalls===0&&preserved.updatedRow&&preserved.occurrence==='k3.3.0',name+': unchanged, text and clock updates retain controls/focus without focus calls');
}
try{
  save();
  const cdpDeadline=Date.now()+50000;
  ({port}=await waitDevToolsPort(cdpTmp,{timeoutMs:50000,alive:()=>shooter.exitCode===null}));
  for(let i=0;i<100&&Date.now()<cdpDeadline;i++){
    try{if((await fetch(`http://127.0.0.1:${port}/json/version`,{signal:AbortSignal.timeout(1000)})).ok)break;}catch{}
    if(shooter.exitCode!==null)throw Error('stock shooter exited before CDP');await sleep(500);
  }
  browser=await chromium.connectOverCDP(`http://127.0.0.1:${port}`,{timeout:30000});
  for(let i=0;i<60&&!page;i++){page=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().includes('/nx117/talk.html'));if(!page)await sleep(500);}
  check(!!page,'attached to the stock shooter fixture page');page.setDefaultTimeout(15000);
  result.ports={cdp:port,shot:Number(new URL(page.url()).port)};save();
  page.on('pageerror',e=>{result.errors.push(e.message);save();});
  page.on('console',m=>{if(m.type()==='error'){result.consoleErrors.push(m.text());save();}});
  page.on('requestfailed',r=>{result.requests.push({url:r.url(),failure:r.failure()});save();});
  page.on('response',r=>{if(r.status()>=400){result.requests.push({url:r.url(),status:r.status()});save();}});
  await page.waitForFunction(()=>!!window.__nx117,{timeout:60000});await page.emulateMedia({reducedMotion:'reduce'});
  const first=path.join(out,'stock/nx117-fixture/01.png');
  for(let i=0;i<120&&!fs.existsSync(first);i++){if(shooter.exitCode!==null)throw Error('stock shooter exited before screenshot');await sleep(500);}
  check(fs.existsSync(first),'stock shooter captured the actual view before CDP resizing');
  for(const [width,height]of [[390,844],[844,390],[1280,800]]){
    const size=`${width}x${height}`;console.log('NX117_BROWSER '+size);await page.setViewportSize({width,height});
    for(const lang of ['vi','en']){
      const name=size+'-'+lang;await page.evaluate(lang=>window.__nx117.reset(lang,true),lang);
      await page.locator(rootSelector).evaluate(el=>{el.scrollTop=0;});await capture(name+'-long-top');
      await page.locator('[data-npc80-news]').scrollIntoViewIfNeeded();await capture(name+'-news');
      await reachable(name);await capture(name+'-controls');await focusUpdates(name);
    }
  }
  await page.evaluate(()=>window.__nx117.reset());
  const next=page.getByRole('button',{name:'Tiếp / Next',exact:true}),close=page.getByRole('button',{name:'Đóng / Close',exact:true});
  for(let i=0;i<8;i++){await next.press('Enter');await page.evaluate(()=>window.__nx117.frame());}
  check(await page.evaluate(()=>window.__nx117.nexts===8&&document.querySelectorAll('[data-npc80-news]').length===1),'rapid real Next activation keeps one news row');
  await page.evaluate(()=>window.__nx117.switchAccount());check(await page.locator('[data-npc80-news]').count()===0,'account switch plus new current client clears stale news');
  await next.press('Space');await page.evaluate(()=>window.__nx117.frame());check(await page.locator('[data-npc80-news]').count()===0,'Next does not revive the old account level');
  await close.press('Enter');check(await page.locator(rootSelector).count()===0,'keyboard Close removes dialog');
  check(await page.locator('#open').evaluate(el=>el===document.activeElement),'Close restores opener focus');
  await page.locator('#open').press('Enter');check(await page.locator(rootSelector).count()===1,'reopen creates one dialog');await page.keyboard.press('Escape');
  check(await page.locator(rootSelector).count()===0,'Escape closes reopened dialog');
  result.stock=JSON.parse(fs.readFileSync(path.join(out,'stock/nx117-fixture/summary.json'),'utf8'));
  check(result.stock.pageerrors.length===0&&result.stock.consoleErrors.length===0&&result.stock.failedRequests.length===0&&result.stock.httpErrors.length===0,'stock launcher reports zero initial JS/console/request failures');
  check(result.errors.length===0&&result.consoleErrors.length===0&&result.requests.length===0,'CDP view has zero JS/console/request failures');
  result.pass=true;save();
}catch(error){result.failure=String(error.stack??error);save();console.error(error);process.exitCode=1;}
finally{
  if(page)await page.evaluate(()=>{window.__nx117?.stop();window.__nx117?.stop();}).catch(()=>{});
  if(browser)await browser.close().catch(()=>{});
  if(shooter.exitCode===null&&shooter.signalCode===null){try{process.kill(-shooter.pid,'SIGTERM');}catch{}}
  result.shooter=await Promise.race([done,sleep(5000).then(()=>({pending:true}))]);
  if(result.shooter.pending){try{process.kill(-shooter.pid,'SIGKILL');}catch{}result.shooter=await done;}
  fs.rmSync(cdpTmp,{recursive:true,force:true});
  fs.closeSync(log);save();
}
