// Box-only runner. Portable *.test.mjs never import this module.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import os from 'node:os';
import {spawnBounded,waitDevToolsPort} from '../eph_ports.mjs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from '/usr/local/lib/node_modules/playwright-core/index.mjs';

const repo=fileURLToPath(new URL('../../../../',import.meta.url));
const out=process.env.NX116_OUT??'/work/evidence/nxxd/browser';
const cdpTmp=fs.mkdtempSync(path.join(os.tmpdir(),'nx116-cdp-'));
let port;
fs.mkdirSync(out,{recursive:true});
const log=fs.openSync(path.join(out,'game-shot.log'),'w');
const args=['/opt/box/game-shot.mjs','--root',repo,'--name','nx116-fixture','--out',path.join(out,'stock'),
  '--path','/tests/v2/fixtures/nx116/contacts.html','--start','off','--title-shot','off','--qa','off','--frames','0','--settle-s','0',
  '--shots','2','--every-s','500','--w','390','--h','844','--port','0','--ready-timeout-s','90','--timeout-s','590',
  '--chrome-arg','--remote-debugging-port=0'];
const {child:shooter,done}=spawnBounded(process.execPath,args,{cwd:repo,env:{...process.env,TMPDIR:cdpTmp},stdio:['ignore',log,log]},600000);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const result={mode:'CPU DOM layout/function: real mount, lifecycle, kit and npcContacts; local fixture; no world or GPU claim',
  command:`node ${args.join(' ')} (node-side deadline 600s)`,assertions:[],captures:[],errors:[],consoleErrors:[],requests:[],pass:false,
  hashes:Object.fromEntries(['js/phone/npc_contacts.js','css/v2/npc_contacts.css','js/npc80/contacts.js','tests/v2/fixtures/nx116/contacts.mjs',
    'tests/v2/fixtures/nx116/contacts.html','tests/v2/fixtures/nx116/snapshots.mjs','tests/v2/fixtures/nx116/browser.mjs']
    .map(p=>[p,createHash('sha256').update(fs.readFileSync(path.join(repo,p))).digest('hex')]))};
const save=()=>fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2)+'\n');
const check=(ok,message)=>{result.assertions.push({message,pass:!!ok});save();assert.ok(ok,message);};
const selector=id=>`[data-i1-key="${id}"]`;
let browser,page;
async function capture(name){
  const boxes=await page.evaluate(()=>{
    const box=el=>{const b=el.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height};};
    const root=document.querySelector('[data-app="npc-contacts"]');
    return {viewport:{w:innerWidth,h:innerHeight},document:{client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth},
      root:{...box(root),client:root.clientWidth,scroll:root.scrollWidth,height:root.clientHeight,contentHeight:root.scrollHeight,top:root.scrollTop},
      focus:document.activeElement?.dataset.i1Key,
      controls:[...root.querySelectorAll('button,summary')].map(el=>({key:el.dataset.i1Key??el.dataset.action,text:el.textContent,disabled:el.disabled,...box(el)})),
      cards:[...root.querySelectorAll('.nx116-today,.nx116-likes')].map(el=>({className:el.className,text:el.textContent,...box(el)})),
      overflow:[...root.querySelectorAll('*')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>({tag:el.tagName,cls:el.className,client:el.clientWidth,scroll:el.scrollWidth,...box(el)}))};
  });
  result.captures.push({name,...boxes});save();
  check(boxes.document.scroll<=boxes.document.client&&boxes.root.scroll<=boxes.root.client,`${name}: no horizontal overflow`);
  check(boxes.overflow.length===0,`${name}: no overflowing text or descendant`);
  for(const b of boxes.controls)check(b.w>=44&&b.h>=44,`${name}: ${b.key} control at least 44px`);
  await page.screenshot({path:path.join(out,name+'.png'),timeout:30000});
}
async function reachable(name){
  const targets=page.locator('[data-app="npc-contacts"] button,[data-app="npc-contacts"] summary');
  for(let i=0;i<await targets.count();i++){
    const el=targets.nth(i);await el.scrollIntoViewIfNeeded();
    const b=await el.boundingBox(),vp=page.viewportSize();
    check(b&&b.x>=0&&b.y>=0&&b.x+b.width<=vp.width+.5&&b.y+b.height<=vp.height+.5,`${name}: control ${i} reachable by normal scrolling`);
  }
}
async function scrollCard(selector,tag){
  await page.locator(selector).scrollIntoViewIfNeeded();await capture(tag);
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
  check(browser.contexts().length===1,'one stock-shooter Chromium context');
  for(let i=0;i<60&&!page;i++){
    page=browser.contexts().flatMap(ctx=>ctx.pages()).find(p=>p.url().includes('/nx116/contacts.html'));if(!page)await sleep(500);
  }
  assert.ok(page,'fixture page belongs to the stock shooter');
  result.ports={cdp:port,shot:Number(new URL(page.url()).port)};save();
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>{result.errors.push(e.message);save();});
  page.on('console',m=>{if(m.type()==='error'){result.consoleErrors.push(m.text());save();}});
  page.on('requestfailed',r=>{result.requests.push({url:r.url(),failure:r.failure()});save();});
  page.on('response',r=>{if(r.status()>=400){result.requests.push({url:r.url(),status:r.status()});save();}});
  await page.waitForFunction(()=>!!window.__nx116,{timeout:60000});await page.emulateMedia({reducedMotion:'reduce'});
  const first=path.join(out,'stock/nx116-fixture/01.png');
  for(let i=0;i<120&&!fs.existsSync(first);i++){if(shooter.exitCode!==null)throw Error('stock shooter exited before first screenshot');await sleep(500);}
  check(fs.existsSync(first),'stock shooter captured initial fixture');
  result.stock=JSON.parse(fs.readFileSync(path.join(out,'stock/nx116-fixture/summary.json'),'utf8'));
  for(const [w,h]of [[390,844],[844,390],[1280,800]]){
    await page.setViewportSize({width:w,height:h});
    for(const lang of ['vi','en']){
      const tag=`${w}x${h}-${lang}`;console.log('NX116_BROWSER '+tag);
      await page.evaluate(lang=>window.__nx116.reset(lang),lang);await reachable(tag+'-list');
      const id=await page.evaluate(()=>window.__nx116.id),row=page.locator(selector('contact:'+id)),root=page.locator('.i1-phone');
      // The target is last in provider order, making Back restore actual scroll.
      await row.scrollIntoViewIfNeeded();await row.focus();
      const saved=await root.evaluate(el=>el.scrollTop);check(saved>0,tag+': originating list is scrolled');
      await row.press('Enter');await page.waitForSelector('.nx116-likes');
      check(await page.locator(selector('back')).evaluate(el=>el===document.activeElement),tag+': detail focuses Back');
      check(await page.locator('.v2k-relation-meter').getAttribute('data-component')==='RelationMeter',tag+': actual kit detail meter');
      const cards=await page.evaluate(()=>{
        const today=document.querySelector('.nx116-today'),likes=document.querySelector('.nx116-likes ul'),style=getComputedStyle(likes);
        return {height:today.getBoundingClientRect().height,rows:[...today.querySelectorAll('[data-nx116-counter]')].map(row=>{
          const label=row.querySelector('dt'),state=row.querySelector('dd strong');
          return {key:row.dataset.nx116Counter,text:row.textContent,label:label.getBoundingClientRect().x,
            state:state.getBoundingClientRect().x,weight:getComputedStyle(state).fontWeight};
        }),text:today.textContent,likes:{listStyle:style.listStyleType,display:style.display,wrap:style.flexWrap,
          margin:style.margin,padding:style.padding,gap:style.gap,
          chips:[...likes.children].map(li=>{const s=getComputedStyle(li);return {text:li.textContent,children:li.children.length,
            wrap:s.overflowWrap,minWidth:s.minWidth,border:s.borderTopWidth,radius:s.borderTopLeftRadius};})}};
      });
      (result.presentation??=[]).push({tag,...cards});save();
      check(cards.rows.length===4&&cards.rows.every(row=>row.state>row.label&&Number(row.weight)>=600),tag+': four label/value rows with bold states on the right');
      check(!/\+\d\s·\s\d/.test(cards.text),tag+': counters lead with state');
      const rule=lang==='en'?'liked +6, neutral +1, disliked +0; once per Vietnam real day':'đúng sở thích +6, bình thường +1, không thích +0; 1 lần/ngày thật Việt Nam';
      check(cards.text.split(rule).length===2,tag+': gift rule occurs once');
      check(cards.likes.listStyle==='none'&&cards.likes.display==='flex'&&cards.likes.wrap==='wrap'&&cards.likes.margin==='0px'&&cards.likes.padding==='0px',tag+': likes use a wrapping chip list without bullets or inset');
      check(cards.likes.chips.every(li=>li.children===0&&li.wrap==='anywhere'&&li.minWidth==='0px'&&parseFloat(li.border)>0&&parseFloat(li.radius)>0),tag+': likes are text-only chips that wrap long content');
      if(w===390&&h===844)check(cards.height<h*.45,tag+': Today uses less than 45% of the portrait viewport');
      await capture(tag+'-detail');
      await scrollCard('.nx116-today',tag+'-today');await scrollCard('.nx116-likes',tag+'-likes');
      check(await root.evaluate(el=>el.scrollHeight>el.clientHeight),tag+': detail has normal vertical scrolling');
      const bottom=await page.locator('.nx116-likes li').last().boundingBox();
      // Normal scroll reaches the end even when a long likes card is taller than the viewport.
      await page.locator('.nx116-likes li').last().scrollIntoViewIfNeeded();
      const last=await page.locator('.nx116-likes li').last().boundingBox();
      check(last&&last.y>=0&&last.y+last.height<=h+.5,tag+': last authored like is reachable');
      check(bottom!==null,tag+': likes are laid out');
      await capture(tag+'-likes-bottom');
      await reachable(tag+'-detail');
      const stable=await page.evaluate(()=>{
        const f=window.__nx116,root=f.host.querySelector('.i1-phone'),refresh=f.host.querySelector('[data-i1-key="refresh"]');
        refresh.focus({preventScroll:true});const top=root.scrollTop;const meter=f.host.querySelector('.v2k-relation-meter');
        const next=structuredClone(f.f.value);next.states=[{activity:'changed'}];next.stats={updates:99};f.at-=20;f.f.publish(next);
        return refresh===f.host.querySelector('[data-i1-key="refresh"]')&&document.activeElement===refresh&&root.scrollTop===top&&meter===f.host.querySelector('.v2k-relation-meter');
      });
      check(stable,tag+': schedule/stats keep control and meter identity, focus and scroll');
      const updated=await page.evaluate(()=>{
        const f=window.__nx116,root=f.host.querySelector('.i1-phone'),top=root.scrollTop;
        f.update(s=>{s.relationship.completions.third='favour:'+f.id;});
        return document.activeElement?.dataset.i1Key==='refresh'&&root.scrollTop===top&&f.host.querySelector('[data-nx116-counter="favours"]').textContent.includes('3');
      });check(updated,tag+': same-points completion updates detail with stable keyed focus');
      await page.locator(selector('back')).scrollIntoViewIfNeeded();await page.locator(selector('back')).focus();await page.keyboard.press('Space');
      await page.waitForSelector(selector('contact:'+id));
      check(await row.evaluate(el=>el===document.activeElement),tag+': Back restores originating row focus');
      check(await root.evaluate(el=>el.scrollTop)===saved,tag+': Back restores saved list scroll');await capture(tag+'-back');
    }
  }
  const cleanup=await page.evaluate(()=>{const f=window.__nx116;f.stop();f.stop();return {links:document.querySelectorAll('link[data-nx45-contacts],link[data-i1-phone],link[data-v2kit]').length,
    root:!!document.querySelector('.i1-phone'),counts:f.f.counts};});
  check(cleanup.links===0&&!cleanup.root&&cleanup.counts.listeners===0&&cleanup.counts.disposals===0,'disposal removes owned CSS/DOM/listeners and keeps borrowed service');
  check(result.stock.pageerrors.length===0&&result.stock.consoleErrors.length===0&&result.stock.failedRequests.length===0&&result.stock.httpErrors.length===0,'stock initial load has no errors');
  check(result.errors.length===0&&result.consoleErrors.length===0&&result.requests.length===0,'no JS, console or request failures');result.pass=true;save();
}catch(error){result.failure=String(error.stack??error);save();console.error(error);process.exitCode=1;}
finally{
  if(page)await page.evaluate(()=>window.__nx116?.stop?.()).catch(()=>{});
  if(browser)await browser.close().catch(()=>{});
  if(shooter.exitCode===null&&shooter.signalCode===null){try{process.kill(-shooter.pid,'SIGTERM');}catch{}}
  result.shooter=await Promise.race([done,sleep(5000).then(()=>({pending:true}))]);
  if(result.shooter.pending){try{process.kill(-shooter.pid,'SIGKILL');}catch{}result.shooter=await done;}
  fs.rmSync(cdpTmp,{recursive:true,force:true});
  fs.closeSync(log);save();
}
