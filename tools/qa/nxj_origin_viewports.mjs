// Native rendered origin acceptance. No runtime source or response overrides.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {acquireGpu,gpuChromeArgs} from './gpulock.mjs';
import {startI1InternalServe} from '../v2/internal_serve.mjs';
import {openGame} from './i1_cdp_loader.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex');
const save=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');

/** Evaluate observations from the actual rendered DOM, never CSS strings. */
export function evaluateReachability(row) {
  const checks={};
  const b=row.start, v=row.viewport?.visual,r=b?.rect;
  checks.startPresent=!!r&&!!v;
  checks.startInViewport=!!r&&!!v&&r.x>=v.x-.5&&r.y>=v.y-.5&&r.right<=v.x+v.width+.5&&r.bottom<=v.y+v.height+.5;
  checks.startSize=!!r&&r.height>=55.99&&r.width>=43.99;
  checks.startEnabled=!!b&&!b.disabled;
  checks.startHit=!!b&&b.hits?.length>=3&&b.hits.every(p=>p.hit);
  checks.sixChoices=row.choices?.length===6&&new Set(row.choices.map(c=>c.id)).size===6;
  checks.selectedNameMatches=!!row.selectedName&&b?.text.includes(row.selectedName);
  checks.noPageOverflow=row.pageOverflow<=1;
  checks.fontsReady=Array.isArray(row.fonts)&&row.fonts.length>0&&row.fonts.every(f=>f.status!=='error');
  if(row.reachability){
    checks.everyChoiceReachable=row.reachability.length===6&&row.reachability.every(c=>c.card?.hit&&c.card.rect?.width>=44&&c.card.rect?.height>=44);
    checks.everyDetailReachable=row.reachability.length===6&&row.reachability.every(c=>c.details?.length===6&&c.details.every(d=>d.visible&&d.hit&&d.labelHit?.hit));
    const port=row.geometry?.[row.layout==='carousel'?'.v2-origin-body':'.v2-origin-detail']?.rect;
    checks.detailsWithinScrollport=!!port&&row.reachability.every(c=>c.details?.every(d=>d.labelRect?.y>=port.y-.5&&d.labelRect?.x>=port.x-.5&&d.rect?.x>=port.x-.5&&d.rect?.right<=port.right+.5&&d.rect?.bottom<=port.bottom+.5));
    checks.selectionMatchesAfterScroll=row.reachability.every(c=>!!c.selected&&c.start?.includes(c.selected));
  }
  if(row.afterScroll){const later=evaluateReachability({...row.afterScroll});checks.startAfterScroll=later.checks.startInViewport&&later.checks.startHit&&later.checks.startEnabled&&later.checks.selectedNameMatches;}
  if(row.insets?.simulated)checks.simulatedInsetsApplied=row.insets.pass===true;
  if(row.controls)checks.controlSizes=row.controls.length>0&&row.controls.every(c=>c.rect.width>=43.99&&c.rect.height>=43.99);
  return {pass:Object.values(checks).every(Boolean),checks};
}

// This function is serialized into Chromium and reads geometry/hit tests only.
export function measureOrigin() {
  const root=document.querySelector('.v2-origin'),v=visualViewport;
  const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};};
  const inspect=e=>{
    if(!e)return null;
    const r=rect(e),xs=[.25,.5,.75],hits=xs.map(f=>{
      const x=r.x+r.width*f,y=r.y+r.height*.5,h=document.elementFromPoint(x,y);
      return {x,y,hit:!!h&&(h===e||e.contains(h)),element:h?{tag:h.tagName,cls:h.getAttribute('class')}:null};
    });
    const s=getComputedStyle(e);
    return {text:e.textContent,rect:r,disabled:!!e.disabled,hits,hit:hits.every(p=>p.hit),style:{display:s.display,position:s.position,overflowX:s.overflowX,overflowY:s.overflowY,minHeight:s.minHeight,gridTemplateRows:s.gridTemplateRows,padding:s.padding,flex:s.flex},scroll:{width:e.scrollWidth,height:e.scrollHeight,clientWidth:e.clientWidth,clientHeight:e.clientHeight,left:e.scrollLeft,top:e.scrollTop}};
  };
  return {
    viewport:{innerWidth,innerHeight,outerWidth,outerHeight,dpr:devicePixelRatio,visual:{x:v?.offsetLeft??0,y:v?.offsetTop??0,width:v?.width??innerWidth,height:v?.height??innerHeight,scale:v?.scale??1}},
    layout:root?.dataset.layout,start:inspect(root?.querySelector('.v2-origin-footer > button')),
    selectedName:root?.querySelector('[aria-checked="true"] h3')?.textContent,
    choices:[...root?.querySelectorAll('.v2-origin-card')??[]].map(e=>({id:e.dataset.origin,...inspect(e),description:{hook:inspect(e.querySelector('.v2-origin-hook')),scrollport:inspect(e.querySelector('.v2-origin-card-copy'))}})),
    textAppearance:[...root?.querySelectorAll('h2,h3,p,dt,dd,button')??[]].filter(e=>e.textContent.trim()).map(e=>{
      const s=getComputedStyle(e),backgrounds=[];
      for(let p=e;p;p=p.parentElement){const b=getComputedStyle(p);backgrounds.push({tag:p.tagName,cls:p.className,color:b.backgroundColor,image:b.backgroundImage,opacity:b.opacity});}
      return {text:e.textContent,color:s.color,rect:rect(e),backgrounds};
    }),
    input:{maxTouchPoints:navigator.maxTouchPoints,coarse:matchMedia('(pointer:coarse)').matches},
    geometry:Object.fromEntries(['.v2-origin','.v2-origin-body','.v2-origin-choices','.v2-origin-detail','.v2-origin-footer','.i1-phone','.i1-phone-content'].map(s=>[s,inspect(document.querySelector(s))])),
    controls:[...root?.querySelectorAll('button,[role="radio"]')??[]].filter(e=>e.getClientRects().length).map(inspect),
    pageOverflow:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-innerWidth,
    fonts:[...document.fonts].map(f=>({family:f.family,status:f.status})),
    active:document.activeElement?.dataset.originFocus??document.activeElement?.tagName,
    activeElement:{tag:document.activeElement?.tagName,id:document.activeElement?.id,key:document.activeElement?.dataset.originFocus,focusVisible:document.activeElement?.matches(':focus-visible')},
  };
}

async function freePort(){const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
async function settle(page){await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});}

async function gpuInfo(page){return page.evaluate(()=>{
  const canvas=document.querySelector('canvas');let gl=canvas?.getContext('webgl2')??canvas?.getContext('webgl'),owned=false;
  if(!gl){gl=document.createElement('canvas').getContext('webgl2');owned=true;}
  const ext=gl?.getExtension('WEBGL_debug_renderer_info');
  const info={source:owned?'probe-canvas':'game-canvas',vendor:ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):null,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,contextLost:gl?.isContextLost()??true,tier:window.__hp?.tier??window.nxjc?.tier,runtimeGPU:window.__hp?.gpu??null};
  if(owned)gl?.getExtension('WEBGL_lose_context')?.loseContext();return info;
});}

async function realPage(browser,chromium,endpoint,serve,lang,out,events){
  const context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'});
  // All game resources must come from the approved local checkout.
  await context.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(!['http:','https:'].includes(u.protocol)||u.origin===serve.url)return route.continue();
    events.push({kind:'external-blocked',url:u.href});await route.abort('blockedbyclient');
  });
  const page=await context.newPage();page.setDefaultTimeout(90000);
  page.on('pageerror',e=>events.push({kind:'pageerror',message:e.message}));
  page.on('console',m=>{if(['error','warning'].includes(m.type()))events.push({kind:'console-'+m.type(),message:m.text()});});
  page.on('requestfailed',r=>events.push({kind:'requestfailed',url:r.url(),error:r.failure()?.errorText}));
  page.on('response',r=>{if(r.status()>=400)events.push({kind:'http',url:r.url(),status:r.status()});});
  const query=new URLSearchParams({quality:'lite',v2:'1',server:'off',qa:'1',aq:'0',lang});
  await page.goto(serve.url+'/index.html?'+query,{waitUntil:'domcontentloaded',timeout:180000});
  await page.waitForFunction(()=>!!window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:300000});
  // Follow the production appearance and Start controls; no authority call.
  const appearance=page.locator('#appearanceChoice button[data-gender="male"]');
  if(await appearance.count())await appearance.click();
  const solo=page.locator('#mpSolo');
  if(await solo.count()&&await solo.isVisible()&&await solo.isEnabled())await solo.click();
  else await page.locator('#startBtn').click();
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:180000});
  const game=await openGame({quality:'lite',start:false,pin:true,viewport:{width:640,height:360},extra:'&v2=1&server=off'},{chromium,endpoint,baseURL:serve.url+'/',out,viewport:{width:640,height:360}});
  // Preserve the real context selected by openGame; its one entry viewport is bounded.
  await game.pg.waitForSelector('.v2-origin-layer .v2-origin',{timeout:180000});
  await settle(game.pg);
  return {page:game.pg,context,adapter:game};
}

async function snapshot(page,{id,lang,kind='real-page',out,zoom=1,insets={top:0,right:0,bottom:0,left:0}},summary,complete=false){
  await settle(page);
  const row={id,phase:summary.phase,base:summary.base,cssHash:summary.cssHash,language:lang,kind,zoom,insets,errors:[...summary.events],renderer:await gpuInfo(page),...await page.evaluate(measureOrigin)};
  row.screenshot=path.join(out,id+'.png');
  await page.screenshot({path:row.screenshot,timeout:90000});
    if(complete){
      row.reachability=await measureChoices(page);
      row.detailScreenshot=path.join(out,id+'-details.png');
      await page.screenshot({path:row.detailScreenshot,timeout:90000});
      row.afterScroll=await page.evaluate(measureOrigin);
    }
  row.assertions=evaluateReachability(row);
  summary.rows.push(row);save(path.join(out,id+'.json'),row);save(path.join(out,'summary.json'),summary);
  console.log(JSON.stringify({id,viewport:row.viewport,start:row.start,assertions:row.assertions}));
  return row;
}

async function measureChoices(page){
  const rows=[];
  for(const id of await page.locator('.v2-origin-card').evaluateAll(els=>els.map(e=>e.dataset.origin))){
    const card=page.locator(`.v2-origin-card[data-origin="${id}"]`);
    await card.scrollIntoViewIfNeeded();await card.click();await settle(page);
    const observation=await page.evaluate(async id=>{
      const card=document.querySelector(`.v2-origin-card[data-origin="${id}"]`),root=document.querySelector('.v2-origin');
      const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};};
      const hit=e=>{const r=rect(e),x=Math.max(0,r.x)+Math.min(r.width,innerWidth-Math.max(0,r.x))/2,y=Math.max(0,r.y)+Math.min(r.height,innerHeight-Math.max(0,r.y))/2,h=document.elementFromPoint(x,y);return {rect:r,x,y,hit:!!h&&(h===e||e.contains(h))};};
      const original=hit(card),details=[];
      const parent=root.dataset.layout==='carousel'?card:root.querySelector('.v2-origin-detail');
      for(const dd of parent.querySelectorAll('dd')){
        dd.previousElementSibling.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
        await new Promise(r=>requestAnimationFrame(r));
        const r=rect(dd),label=dd.previousElementSibling,lr=rect(label),h=hit(dd);
        details.push({label:label.textContent,labelRect:lr,labelHit:hit(label),value:dd.textContent,...h,visible:lr.x>=-.5&&lr.y>=-.5&&r.x>=-.5&&r.y>=-.5&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5});
      }
      return {id,card:original,details,start:root.querySelector('.v2-origin-footer > button').textContent,selected:root.querySelector('[aria-checked="true"] h3')?.textContent};
    },id);
    rows.push(observation);
  }
  return rows;
}

async function readCascade(page){return page.evaluate(()=>({
  head:[...document.head.children].filter(e=>e.matches('link[rel="stylesheet"],style,meta[name="viewport"],script[type="importmap"]')).map(e=>e.outerHTML).join('\n'),
  htmlAttrs:[...document.documentElement.attributes].map(a=>[a.name,a.value]),
  bodyAttrs:[...document.body.attributes].map(a=>[a.name,a.value]),
  shell:document.querySelector('.v2-origin-layer').cloneNode(false).outerHTML,
  stylesheets:[...document.styleSheets].map(s=>({href:s.href,disabled:s.disabled,rules:s.cssRules.length})),
}));}

async function zoomController(owner){
  const page=await owner.newPage();await page.goto('chrome://settings/appearance',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof chrome.settingsPrivate?.setDefaultZoom==='function');
  return {
    method:'native chrome.settingsPrivate.setDefaultZoom (browser zoom; no deviceScaleFactor or page-scale emulation)',
    async set(factor){return page.evaluate(async factor=>{
      await new Promise((yes,no)=>chrome.settingsPrivate.setDefaultZoom(factor,()=>chrome.runtime.lastError?no(Error(chrome.runtime.lastError.message)):yes()));
      return new Promise(yes=>chrome.settingsPrivate.getDefaultZoom(yes));
    },factor);},
    close:()=>page.close(),
  };
}

async function applyInsets(page,insets){
  const cdp=await page.context().newCDPSession(page);
  try{
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets});
    const measured=await page.evaluate(()=>{
      const e=document.createElement('div');e.style.cssText='position:fixed;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';document.body.append(e);
      const s=getComputedStyle(e),values={top:parseFloat(s.paddingTop),right:parseFloat(s.paddingRight),bottom:parseFloat(s.paddingBottom),left:parseFloat(s.paddingLeft)};e.remove();return values;
    });
    return {simulated:true,method:'CDP Emulation.setSafeAreaInsetsOverride; Chromium env() only, no Safari claim',requested:insets,measured,pass:Object.entries(insets).every(([k,v])=>measured[k]===v)};
  }finally{await cdp.detach();}
}

// A CSS focus flag alone can describe a card outside its clipped scroll pane.
function measureFocusedControl(){
  const e=document.activeElement,r=e.getBoundingClientRect(),v=visualViewport;
  let left=v.offsetLeft,top=v.offsetTop,right=left+v.width,bottom=top+v.height;
  const ancestors=[];
  for(let p=e.parentElement;p;p=p.parentElement){
    const s=getComputedStyle(p),b=p.getBoundingClientRect(),x=/auto|scroll|hidden|clip/.test(s.overflowX),y=/auto|scroll|hidden|clip/.test(s.overflowY);
    if(x){left=Math.max(left,b.x+p.clientLeft);right=Math.min(right,b.x+p.clientLeft+p.clientWidth);}
    if(y){top=Math.max(top,b.y+p.clientTop);bottom=Math.min(bottom,b.y+p.clientTop+p.clientHeight);}
    if(x||y)ancestors.push({tag:p.tagName,cls:p.getAttribute('class'),x,y,rect:{x:b.x,y:b.y,width:b.width,height:b.height},scrollLeft:p.scrollLeft,scrollTop:p.scrollTop});
  }
  left=Math.max(left,r.x);top=Math.max(top,r.y);right=Math.min(right,r.right);bottom=Math.min(bottom,r.bottom);
  const width=Math.max(0,right-left),height=Math.max(0,bottom-top),s=getComputedStyle(e);
  const hits=width&&height?[.25,.5,.75].map(f=>{const x=left+width*f,y=top+height/2,h=document.elementFromPoint(x,y);return {x,y,hit:!!h&&(h===e||e.contains(h)),tag:h?.tagName};}):[];
  return {tag:e.tagName,key:e.dataset.originFocus,rect:{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom},visibleRect:{left,top,right,bottom,width,height},ancestors,hits,
    focusVisible:e.matches(':focus-visible'),outline:s.outlineWidth,usableAndHit:width>=43.99&&height>=43.99&&hits.length===3&&hits.every(p=>p.hit)};
}

async function keyboard(page){
  const observations=[];
  await settle(page);
  await page.locator('.v2-origin-card').first().scrollIntoViewIfNeeded();
  await page.locator('.v2-origin-card').first().click();
  await page.locator('.v2-origin-card').first().focus();
  const carousel=await page.locator('.v2-origin').getAttribute('data-layout')==='carousel';
  for(const [key,id]of [['ArrowRight','dan_chai'],['End','tai_xe'],['Home','sinh_vien'],['ArrowDown',carousel?'dan_chai':'tho_cang'],['ArrowLeft',carousel?'sinh_vien':'van_phong'],['ArrowUp','tai_xe']]){
    await page.keyboard.press(key);
    const observation=await page.evaluate(({key,id})=>{
      const e=document.activeElement,s=getComputedStyle(e);return {key,expected:id,selected:document.querySelector('.v2-origin-card[aria-checked="true"]')?.dataset.origin,active:e.dataset.origin,focusVisible:e.matches(':focus-visible'),outline:s.outlineWidth,boxShadow:s.boxShadow};
    },{key,id});
    observation.geometry=await page.evaluate(measureFocusedControl);observations.push(observation);
  }
  const tabs=await tabCycle(page);
  return {observations,tabs,pass:observations.every(r=>r.selected===r.expected&&r.active===r.expected&&r.focusVisible&&parseFloat(r.outline)>0&&r.geometry.usableAndHit)&&tabs.pass};
}

async function tabCycle(page){
  const rows=[];
  for(const key of ['Tab','Shift+Tab'])for(let i=0;i<10;i++){
    await page.keyboard.press(key);
    const row=await page.evaluate(key=>{
      const dialog=document.querySelector('.v2-origin-confirm')??document.querySelector('.v2-origin');
      const e=document.activeElement;return {key,active:e?.dataset.originFocus||e?.id||e?.tagName,tag:e?.tagName,cls:e?.getAttribute('class'),inside:!!dialog?.contains(e),focusVisible:e?.matches(':focus-visible')??false};
    },key);
    row.geometry=await page.evaluate(measureFocusedControl);rows.push(row);
  }
  return {rows,pass:rows.length===20&&rows.every(r=>r.inside&&r.focusVisible&&r.geometry.usableAndHit)};
}

async function candidateMatrix(real,{lang,out},summary,zoom){
  const page=real.page,rows=[];
  const auditKeyboard=async row=>{
    row.keyboard=await keyboard(page);row.assertions.checks.keyboard=row.keyboard.pass;row.assertions.pass=Object.values(row.assertions.checks).every(Boolean);
    summary.keyboard.push({kind:'real-page',id:row.id,language:lang,layout:row.layout,viewport:row.viewport,zoom:row.zoom,...row.keyboard});
    save(path.join(out,row.id+'.json'),row);save(path.join(out,'summary.json'),summary);return row;
  };
  rows.push(await auditKeyboard(await snapshot(page,{id:`real-${lang}-640x360`,lang,out},summary,true)));
  const cascade=await readCascade(page);
  for(const [width,height]of [[390,844],[1280,800]]){
    await page.setViewportSize({width,height});
    rows.push(await auditKeyboard(await snapshot(page,{id:`real-${lang}-${width}x${height}`,lang,out},summary,true)));
  }
  const zoomResult=await zoom.set(2);
  await page.setViewportSize({width:1280,height:800});await settle(page);
  const zoomRow=await snapshot(page,{id:`real-${lang}-1280x800-zoom200`,lang,out,zoom:2},summary,true);
  zoomRow.zoomMethod={method:zoom.method,appliedFactor:zoomResult};
  const cdp=await page.context().newCDPSession(page);zoomRow.layoutMetrics=await cdp.send('Page.getLayoutMetrics');await cdp.detach();
  zoomRow.assertions.checks.actualZoomViewport=zoomResult===2&&zoomRow.viewport.innerWidth===640&&zoomRow.viewport.innerHeight===400&&zoomRow.viewport.visual.width===640&&zoomRow.viewport.visual.height===400&&zoomRow.layout==='grid';
  zoomRow.assertions.pass=Object.values(zoomRow.assertions.checks).every(Boolean);rows.push(await auditKeyboard(zoomRow));
  save(path.join(out,zoomRow.id+'.json'),zoomRow);
  const simulated={top:9,right:13,bottom:21,left:11};
  const insetZoom=await applyInsets(page,simulated);
  const safeZoom=await snapshot(page,{id:`real-${lang}-zoom200-safe`,lang,out,zoom:2,insets:insetZoom},summary,true);rows.push(await auditKeyboard(safeZoom));
  await applyInsets(page,{top:0,right:0,bottom:0,left:0});await zoom.set(1);
  for(const [width,height]of [[640,360],[390,844]]){
    await page.setViewportSize({width,height});
    const applied=await applyInsets(page,simulated);
    rows.push(await auditKeyboard(await snapshot(page,{id:`real-${lang}-${width}x${height}-safe`,lang,out,insets:applied},summary,true)));
    await applyInsets(page,{top:0,right:0,bottom:0,left:0});
  }
  await page.setViewportSize({width:640,height:360});
  return {rows,cascade};
}

function measureState(){
  const measure=e=>{
    if(!e)return null;const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    const hits=[.25,.5,.75].map(f=>{const x=r.x+r.width*f,y=r.y+r.height/2,h=document.elementFromPoint(x,y);return {x,y,hit:!!h&&(h===e||e.contains(h)),tag:h?.tagName};});
    return {text:e.textContent,disabled:!!e.disabled,rect:{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom},visible:r.width>0&&r.height>0&&r.x>=0&&r.y>=0&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5,hit:hits.every(p=>p.hit),hits,focusVisible:e.matches(':focus-visible'),outline:s.outlineWidth,scrollTop:e.scrollTop,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight};
  };
  const get=s=>measure(document.querySelector(s));
  return {state:window.nxjc.snapshot(),selected:document.querySelector('.v2-origin-card[aria-checked="true"]')?.dataset.origin,
    start:get('[data-origin-focus="start"]'),accept:get('[data-origin-focus="accept"]'),review:get('[data-origin-focus="review"]'),
    notice:get('.v2-origin-footer [role="status"]'),confirmation:get('.v2-origin-confirm'),readonly:get('.v2-origin-readonly'),next:get('[data-origin-focus="continue"]'),
    controls:[...document.querySelectorAll('.v2-origin button,.v2-origin [role="radio"],.v2-origin-readonly button')].filter(e=>e.getClientRects().length).map(measure),
    geometry:{width:innerWidth,height:innerHeight,visual:{width:visualViewport.width,height:visualViewport.height,scale:visualViewport.scale}},
    viewport:{innerWidth,innerHeight,dpr:devicePixelRatio,visual:{x:visualViewport.offsetLeft,y:visualViewport.offsetTop,width:visualViewport.width,height:visualViewport.height,scale:visualViewport.scale}},
    active:document.activeElement?.dataset.originFocus||document.activeElement?.id||document.activeElement?.tagName,
    activeElement:{tag:document.activeElement?.tagName,id:document.activeElement?.id,key:document.activeElement?.dataset.originFocus,focusVisible:document.activeElement?.matches(':focus-visible')},
    fonts:[...document.fonts].map(f=>({family:f.family,status:f.status})),
    pageOverflow:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-innerWidth};
}

async function harnessStates(browser,serve,cascade,reference,out,summary,zoom){
  const context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'});
  const page=await context.newPage();page.setDefaultTimeout(30000);
  page.on('pageerror',e=>summary.events.push({kind:'harness-pageerror',message:e.message}));
  page.on('console',m=>{if(['error','warning'].includes(m.type()))summary.events.push({kind:'harness-console-'+m.type(),message:m.text()});});
  page.on('requestfailed',r=>summary.events.push({kind:'harness-requestfailed',url:r.url(),error:r.failure()?.errorText}));
  page.on('response',r=>{if(r.status()>=400)summary.events.push({kind:'harness-http',url:r.url(),status:r.status()});});
  const esc=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
  const attrs=rows=>rows.map(([k,v])=>`${k}="${esc(v)}"`).join(' ');
  await context.route(serve.url+'/__nxjc_harness',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html ${attrs(cascade.htmlAttrs)}><head><meta charset="utf-8">${cascade.head}</head><body ${attrs(cascade.bodyAttrs)}>${cascade.shell}</body></html>`}));
  await page.goto(serve.url+'/__nxjc_harness',{waitUntil:'domcontentloaded'});
  await page.evaluate(async()=>{const {initializeHarness}=await import('/tests/v2/fixtures/nxjc/state.mjs');await initializeHarness();});
  await settle(page);
  const calibration=await snapshot(page,{id:'harness-calibration-640x360',lang:'vi',kind:'harness',out},summary);
  const comparisons=[];
  for(const selector of ['.v2-origin','.v2-origin-body','.v2-origin-choices','.v2-origin-detail','.v2-origin-footer','.i1-phone','.i1-phone-content'])for(const key of ['x','y','width','height']){
    const actual=calibration.geometry[selector]?.rect[key],expected=reference.geometry[selector]?.rect[key];
    comparisons.push({selector,key,actual,expected,pass:Number.isFinite(actual)&&Math.abs(actual-expected)<=.5});
  }
  summary.calibration={kind:'harness vs actual solo page at 640x360',cascade:cascade.stylesheets,comparisons,pass:comparisons.every(r=>r.pass)};
  if(!summary.calibration.pass){await context.close();throw Error('harness geometry differs from real page');}
  const open=async options=>{await page.setViewportSize({width:640,height:360});await page.evaluate(options=>window.nxjc.open(options),options);await settle(page);};
  const select=async id=>{const e=page.locator(`[data-origin="${id}"]`);await e.scrollIntoViewIfNeeded();await e.click();};
  const activate=key=>page.locator(`[data-origin-focus="${key}"]`).click();
  const savingFocus=async label=>({label,...await page.evaluate(()=>{
    const dialog=document.querySelector('.v2-origin-confirm')??document.querySelector('.v2-origin'),active=document.activeElement;
    return {inside:!!dialog?.contains(active),disabled:!!active?.disabled,tag:active?.tagName,key:active?.dataset.originFocus,tabIndex:active?.tabIndex};
  })});
  const record=async(id,lang,checks,extra={})=>{
    await settle(page);const measured=await page.evaluate(measureState);
    const row={id,kind:'harness',phase:summary.phase,base:summary.base,cssHash:summary.cssHash,language:lang,zoom:1,insets:{top:0,right:0,bottom:0,left:0},errors:[...summary.events],renderer:await gpuInfo(page),...measured,...extra};
    row.assertions={checks:{...checks(row),controlSizes:row.controls.every(c=>c.rect.width>=44&&c.rect.height>=44),noPageOverflow:row.pageOverflow<=1,fontsReady:row.fonts.length>0&&row.fonts.every(f=>f.status!=='error')}};row.assertions.pass=Object.values(row.assertions.checks).every(Boolean);
    row.screenshot=path.join(out,id+'.png');await page.screenshot({path:row.screenshot,timeout:30000});
    summary.stateRows.push(row);save(path.join(out,id+'.json'),row);save(path.join(out,'summary.json'),summary);
    console.log(JSON.stringify({id,assertions:row.assertions,active:row.active,calls:row.state.calls}));return row;
  };
  const visible=e=>!!e&&e.visible&&e.hit;
  const usable=e=>visible(e)&&e.rect.width>=44&&e.rect.height>=44;
  const start=e=>usable(e)&&e.rect.height>=56;
  try{
    if(summary.phase==='before'){
      summary.legacyOutcomes=[];
      for(const lang of ['vi','en'])for(const [width,height]of [[640,360],[568,320]]){
        await page.setViewportSize({width,height});await page.evaluate(lang=>window.nxjc.open({lang,legacy:true}),lang);await settle(page);
        const row=await snapshot(page,{id:`harness-legacy-${lang}-${width}x${height}`,lang,kind:'harness',out},summary);
        if((!row.assertions.checks.startInViewport||!row.assertions.checks.startHit)&&row.assertions.checks.fontsReady&&row.start&&!row.start.disabled)summary.behavioralRed??=row.id;
        if(row.assertions.checks.startHit){
          await activate('start');const state=await page.evaluate(measureState);
          const screenshot=path.join(out,`harness-legacy-${lang}-${width}x${height}-confirm.png`);await page.screenshot({path:screenshot});
          summary.legacyOutcomes.push({language:lang,viewport:{width,height},screenshot,...state});
        }
      }
      return;
    }
    const stateViewports=[
      {id:'640x360',width:640,height:360,zoom:1},
      {id:'390x844',width:390,height:844,zoom:1},
      {id:'1280x800',width:1280,height:800,zoom:1},
      {id:'1280x800-zoom200',width:1280,height:800,zoom:2},
      {id:'zoom200-safe',width:1280,height:800,zoom:2,safe:true},
      {id:'640x360-safe',width:640,height:360,zoom:1,safe:true},
      {id:'390x844-safe',width:390,height:844,zoom:1,safe:true},
    ];
    for(const lang of ['vi','en'])for(const spec of stateViewports){
      await zoom.set(spec.zoom);await page.setViewportSize({width:spec.width,height:spec.height});
      const insets=await applyInsets(page,spec.safe?{top:9,right:13,bottom:21,left:11}:{top:0,right:0,bottom:0,left:0});
      await page.evaluate(lang=>window.nxjc.open({lang,legacy:true,chooseMode:'hold-result'}),lang);await settle(page);
      await select('tho_cang');await activate('start');
      const tabs=await tabCycle(page);
      await record(`harness-${lang}-${spec.id}-confirm`,lang,r=>({accept:usable(r.accept),review:usable(r.review),startSize:r.start.rect.height>=56,noChoose:r.state.calls.length===0,controls:r.controls.every(c=>c.rect.width>=44&&c.rect.height>=44),insets:insets.pass,tabContained:tabs.pass}),{zoom:spec.zoom,insets,zoomMethod:zoom.method,tabs});
      await activate('accept');await page.evaluate(()=>window.nxjc.reject());await settle(page);
      await record(`harness-${lang}-${spec.id}-retry`,lang,r=>({liveRetry:visible(r.notice)&&/try again|thử lại/.test(r.notice.text),enabled:!r.start.disabled,start:start(r.start),oneChoose:r.state.calls.length===1,controls:r.controls.every(c=>c.rect.width>=44&&c.rect.height>=44),insets:insets.pass}),{zoom:spec.zoom,insets,zoomMethod:zoom.method});
      await applyInsets(page,{top:0,right:0,bottom:0,left:0});
    }
    await zoom.set(1);
    for(const lang of ['vi','en']){
      await open({lang});const keys=await keyboard(page);summary.keyboard.push({kind:'harness',language:lang,...keys});
      await page.keyboard.press('Home');await page.keyboard.press('End');await page.keyboard.press('ArrowLeft');const transitions=[];
      for(const [width,height]of [[1280,800],[390,844],[640,360]]){
        await page.setViewportSize({width,height});await settle(page);
        const transition=await page.evaluate(()=>({width:innerWidth,height:innerHeight,selected:document.querySelector('[aria-checked="true"]')?.dataset.origin,active:document.activeElement?.dataset.originFocus}));
        transition.geometry=await page.evaluate(measureFocusedControl);transitions.push(transition);
      }
      await record(`harness-${lang}-selection-resize`,lang,r=>({selection:r.selected==='bep_que',focus:transitions.every(t=>t.active==='card:bep_que'),focusVisible:transitions.every(t=>t.geometry.focusVisible&&t.geometry.usableAndHit),retained:transitions.every(t=>t.selected==='bep_que'),noChoose:r.state.calls.length===0,start:start(r.start),keyboard:keys.pass}),{transitions});

      await open({lang,legacy:true});await select('tai_xe');await activate('start');
      const confirmationTransitions=[];
      for(const [width,height]of [[390,844],[1280,800],[640,360]]){
        await page.setViewportSize({width,height});await settle(page);
        confirmationTransitions.push(await page.evaluate(()=>({selected:document.querySelector('[aria-checked="true"]')?.dataset.origin,active:document.activeElement?.dataset.originFocus,confirm:!!document.querySelector('.v2-origin-confirm')})));
      }
      const confirmTabs=await tabCycle(page);
      await record(`harness-${lang}-legacy-confirm`,lang,r=>({confirm:usable(r.accept)&&usable(r.review),retained:confirmationTransitions.every(t=>t.selected==='tai_xe'&&t.confirm&&t.active==='accept'),noChoose:r.state.calls.length===0,tabContained:confirmTabs.pass}),{transitions:confirmationTransitions,tabs:confirmTabs});
      await activate('review');await record(`harness-${lang}-legacy-review`,lang,r=>({closed:!r.confirmation,selected:r.selected==='tai_xe',focus:r.active==='start',start:start(r.start),noChoose:r.state.calls.length===0}));

      await open({lang,chooseMode:'hold-success'});await select('tho_cang');await activate('start');
      const pendingFocus=[await savingFocus('disabled')];
      await page.setViewportSize({width:390,height:844});await settle(page);pendingFocus.push(await savingFocus('portrait'));
      await page.setViewportSize({width:640,height:360});await settle(page);pendingFocus.push(await savingFocus('landscape'));
      const pendingStart=await page.locator('[data-origin-focus="start"]').boundingBox();
      await page.mouse.click(pendingStart.x+pendingStart.width/2,pendingStart.y+pendingStart.height/2,{clickCount:2});
      const pendingTabs=await tabCycle(page);
      await record(`harness-${lang}-pending`,lang,r=>({disabled:r.start.disabled,selected:r.selected==='tho_cang',saving:visible(r.notice)&&/Saving|Đang lưu/.test(r.notice.text),oneChoose:r.state.calls.length===1,start:start(r.start),focusContained:pendingFocus.every(f=>f.inside&&!f.disabled),tabContained:pendingTabs.pass}),{tabs:pendingTabs,savingFocus:pendingFocus});
      await page.evaluate(()=>window.nxjc.resolve());await settle(page);
      await record(`harness-${lang}-resolved`,lang,r=>({readonly:!!r.readonly,stored:r.state.origin.origin==='tho_cang',oneChoose:r.state.calls.length===1,noCallback:r.state.chosen.length===0}));

      // Reject before any Tab can move focus away from the saving fallback.
      await open({lang,chooseMode:'hold-result'});await select('tho_cang');await activate('start');
      await page.evaluate(()=>window.nxjc.reject());await settle(page);
      const freshRetry=await page.evaluate(measureState);
      (summary.focusRetries??=[]).push({language:lang,active:freshRetry.active,selected:freshRetry.selected,notice:freshRetry.notice,disabled:freshRetry.start.disabled,calls:freshRetry.state.calls});

      await open({lang,legacy:true,chooseMode:'hold-result'});await select('dan_chai');await activate('start');await activate('accept');
      const legacyPendingFocus=[await savingFocus('disabled')];
      await page.setViewportSize({width:390,height:844});await settle(page);legacyPendingFocus.push(await savingFocus('portrait'));
      await page.setViewportSize({width:640,height:360});await settle(page);legacyPendingFocus.push(await savingFocus('landscape'));
      const legacyPendingTabs=await tabCycle(page);
      await record(`harness-${lang}-legacy-pending`,lang,r=>({disabled:r.start.disabled&&r.accept.disabled&&r.review.disabled,saving:visible(r.notice)&&/Saving|Đang lưu/.test(r.notice.text),oneChoose:r.state.calls.length===1,confirm:usable(r.accept)&&usable(r.review),focusContained:legacyPendingFocus.every(f=>f.inside&&!f.disabled),tabContained:legacyPendingTabs.pass}),{tabs:legacyPendingTabs,savingFocus:legacyPendingFocus});
      await page.evaluate(()=>window.nxjc.reject());await settle(page);
      await record(`harness-${lang}-retry`,lang,r=>({liveRetry:visible(r.notice)&&/try again|thử lại/.test(r.notice.text),enabled:!r.start.disabled,start:start(r.start),selected:r.selected==='dan_chai',oneChoose:r.state.calls.length===1,confirmationClosed:!r.confirmation}));
      await page.evaluate(()=>window.nxjc.setReal());await activate('start');await activate('accept');await settle(page);
      await record(`harness-${lang}-retried`,lang,r=>({readonly:!!r.readonly,stored:r.state.origin.origin==='dan_chai',twoChoose:r.state.calls.length===2}));

      await open({lang,stored:'dan_chai',callback:true});
      const readOnly=await record(`harness-${lang}-readonly`,lang,r=>({continue:usable(r.next),stored:r.state.origin.origin==='dan_chai',noChoose:r.state.calls.length===0,noCallback:r.state.chosen.length===0}));
      await activate('continue');readOnly.afterContinue=await page.evaluate(()=>window.nxjc.snapshot());
      readOnly.assertions.checks.oneContinue=readOnly.afterContinue.chosen.length===1&&readOnly.afterContinue.chosen[0].origin==='dan_chai';readOnly.assertions.pass=Object.values(readOnly.assertions.checks).every(Boolean);save(path.join(out,readOnly.id+'.json'),readOnly);

      await open({lang,callback:true,chooseMode:'hold-result'});await select('tho_cang');await activate('start');await page.evaluate(()=>window.nxjc.conflict('dan_chai'));await settle(page);
      const conflict=await record(`harness-${lang}-conflict`,lang,r=>({continue:usable(r.next),stored:r.state.origin.origin==='dan_chai',oneChoose:r.state.calls.length===1,noCallback:r.state.chosen.length===0}));
      await activate('continue');conflict.afterContinue=await page.evaluate(()=>window.nxjc.snapshot());
      conflict.assertions.checks.oneContinue=conflict.afterContinue.chosen.length===1&&conflict.afterContinue.chosen[0].origin==='dan_chai'&&conflict.afterContinue.chosen[0].conflict;conflict.assertions.pass=Object.values(conflict.assertions.checks).every(Boolean);save(path.join(out,conflict.id+'.json'),conflict);

      for(const ending of ['resolve','reject']){
        await open({lang,callback:true,chooseMode:'hold-result'});await select('tho_cang');await activate('start');await page.evaluate(()=>window.nxjc.close());
        const beforeClose=await page.evaluate(()=>window.nxjc.snapshot());
        await page.evaluate(ending=>ending==='resolve'?window.nxjc.resolve({ok:true,data:{origin:'tho_cang'}}):window.nxjc.reject(),ending);await settle(page);
        await record(`harness-${lang}-close-${ending}`,lang,r=>({closed:!r.start&&!r.readonly,noLaterDOM:r.state.html===beforeClose.html,noCallback:r.state.chosen.length===0,oneChoose:r.state.calls.length===1}),{beforeClose});
      }
      await open({lang});await page.locator('#nxjc-outside').focus();await page.setViewportSize({width:1280,height:800});await settle(page);
      const outsideResize=await page.evaluate(()=>document.activeElement?.id);await page.evaluate(()=>window.nxjc.close());
      await record(`harness-${lang}-external-focus`,lang,r=>({resizeDidNotSteal:outsideResize==='nxjc-outside',closeDidNotSteal:r.active==='nxjc-outside',noChoose:r.state.calls.length===0}));
    }
  }finally{await page.evaluate(()=>window.nxjc?.dispose()).catch(()=>{});await context.close();}
}

export async function runProbe({phase,base,out}){
  if(!['before','after'].includes(phase)||!/^\w{40}$/.test(base??'')||!out)throw Error('usage: --phase before|after --base SHA --out DIR');
  out=path.resolve(out);fs.mkdirSync(out,{recursive:true});
  const css=fs.readFileSync(path.join(root,'css/v2/origin.css'));
  const baseCss=execFileSync('git',['show',base+':css/v2/origin.css'],{cwd:root,timeout:30000});
  const summary={phase,base,cssHash:hash(css),baseCssHash:hash(baseCss),preEditHashProof:phase==='before'?css.equals(baseCss):null,started:new Date().toISOString(),browserLaunches:0,rows:[],stateRows:[],keyboard:[],events:[],pass:false};
  const sources=['css/v2/origin.css','js/phone/origin.js','js/v2/phone/lifecycle.js','css/v2/i1_phone.css','index.html','tools/qa/i1_cdp_loader.mjs','tools/qa/nxj_origin_viewports.mjs','tests/v2/fixtures/nxjc/state.mjs','tests/v2/fixtures/nxjc/rendered.test.mjs'];
  summary.sources=Object.fromEntries(sources.map(p=>[p,hash(fs.readFileSync(path.join(root,p)))]));
  save(path.join(out,'summary.json'),summary);
  if(phase==='before'&&!summary.preEditHashProof)throw Error('before CSS differs from dispatch BASE');
  const executablePath=process.env.CHROME_PATH,pw=process.env.PW_PATH;
  if(!executablePath||!pw||!fs.existsSync(executablePath))throw Error('native CHROME_PATH and PW_PATH required; no download/fallback');
  const {chromium}=await import(path.isAbsolute(pw)?pathToFileURL(pw).href:pw);
  const release=await acquireGpu('NXJ origin viewports');let browser,owner,serve;
  try{
    serve=await startI1InternalServe({root});const port=await freePort(),endpoint=`http://127.0.0.1:${port}`;
    owner=await chromium.launchPersistentContext(path.join(out,'private-profile'),{executablePath,headless:true,viewport:{width:640,height:360},args:[...gpuChromeArgs(),'--use-angle=metal','--remote-debugging-port='+port,'--no-first-run','--no-default-browser-check'],downloadsPath:path.join(out,'downloads')});
    browser=await chromium.connectOverCDP(endpoint);summary.browserLaunches++;
    summary.native={executablePath,playwright:pw,endpoint,baseURL:serve.url,version:browser.version()};
    const audit=await browser.newBrowserCDPSession();
    summary.native.processes=(await audit.send('SystemInfo.getProcessInfo')).processInfo.map(({type,id})=>({type,id}));
    await audit.detach();
    if(phase==='before'){
      let calibrationInput;
      for(const lang of ['vi','en']){
        const real=await realPage(browser,chromium,endpoint,serve,lang,out,summary.events);
        for(const [width,height]of [[640,360],[568,320]]){
          await real.page.setViewportSize({width,height});
          const row=await snapshot(real.page,{id:`real-${lang}-${width}x${height}`,lang,out},summary);
          if(lang==='vi'&&width===640)calibrationInput={cascade:await readCascade(real.page),reference:row};
          if(!row.renderer.renderer||row.renderer.contextLost||/swiftshader|software|llvmpipe|softpipe/i.test(row.renderer.renderer+' '+row.renderer.runtimeGPU))throw Error('native hardware renderer required');
          if((!row.assertions.checks.startInViewport||!row.assertions.checks.startHit)&&row.assertions.checks.fontsReady&&row.choices.length===6&&row.start&&!row.start.disabled){summary.behavioralRed=row.id;break;}
        }
        await real.adapter.close();await real.context.close();if(summary.behavioralRed)break;
      }
      if(!summary.behavioralRed&&calibrationInput)await harnessStates(browser,serve,calibrationInput.cascade,calibrationInput.reference,out,summary,null);
      summary.pass=summary.preEditHashProof&&!!summary.behavioralRed;
      if(!summary.pass)summary.unmet=['no real-page short-height red; preserve metrics and make no speculative production change'];
    }else{
      const zoom=await zoomController(owner);let calibrationInput;
      try{
        for(const lang of ['vi','en']){
          await zoom.set(1);
          const real=await realPage(browser,chromium,endpoint,serve,lang,out,summary.events);
          try{
            const matrix=await candidateMatrix(real,{lang,out},summary,zoom);
            if(lang==='vi')calibrationInput={cascade:matrix.cascade,reference:matrix.rows[0]};
          }finally{await real.adapter.close();await real.context.close();}
        }
        await harnessStates(browser,serve,calibrationInput.cascade,calibrationInput.reference,out,summary,zoom);
      }finally{await zoom.set(1);await zoom.close();}
      const expected=[];
      for(const lang of ['vi','en'])for(const suffix of ['640x360','390x844','1280x800','1280x800-zoom200','zoom200-safe','640x360-safe','390x844-safe'])expected.push(`real-${lang}-${suffix}`);
      const stateExpected=[];
      for(const lang of ['vi','en'])for(const suffix of ['selection-resize','legacy-confirm','legacy-review','pending','resolved','legacy-pending','retry','retried','readonly','conflict','close-resolve','close-reject','external-focus'])stateExpected.push(`harness-${lang}-${suffix}`);
      for(const lang of ['vi','en'])for(const suffix of ['640x360','390x844','1280x800','1280x800-zoom200','zoom200-safe','640x360-safe','390x844-safe'])for(const state of ['confirm','retry'])stateExpected.push(`harness-${lang}-${suffix}-${state}`);
      summary.unmet=[...expected.filter(id=>!summary.rows.some(r=>r.id===id)),...stateExpected.filter(id=>!summary.stateRows.some(r=>r.id===id))].map(id=>'missing '+id);
      for(const row of [...summary.rows,...summary.stateRows]){
        if(!row.assertions.pass)summary.unmet.push(row.id+': '+Object.entries(row.assertions.checks).filter(([,pass])=>!pass).map(([key])=>key).join(','));
        if(!row.renderer.renderer||row.renderer.contextLost||/swiftshader|software|llvmpipe|softpipe/i.test(row.renderer.renderer+' '+row.renderer.runtimeGPU))summary.unmet.push(row.id+': hardware renderer unavailable');
      }
      for(const row of summary.keyboard)if(!row.pass)summary.unmet.push('keyboard '+row.kind+' '+row.language);
      for(const lang of ['vi','en']){
        const retry=summary.focusRetries?.find(r=>r.language===lang);
        if(!retry||retry.active!=='start'||retry.disabled||retry.selected!=='tho_cang'||retry.calls.length!==1||!retry.notice?.visible||!/try again|thử lại/.test(retry.notice.text))summary.unmet.push('fresh retry focus '+lang);
      }
      if(summary.keyboard.length!==16)summary.unmet.push('missing keyboard rows');
      if(!summary.calibration?.pass)summary.unmet.push('missing harness calibration');
      summary.pass=summary.unmet.length===0;
    }
  }catch(error){summary.fatal={message:error.message,stack:error.stack};console.error(error.stack);}
  finally{await owner?.close().catch(()=>{});await serve?.close();release();summary.finished=new Date().toISOString();save(path.join(out,'summary.json'),summary);}
  console.log(`NXJ_ORIGIN phase=${phase} pass=${summary.pass} rows=${summary.rows.length} out=${out}`);
  return summary;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),get=k=>args[args.indexOf('--'+k)+1];
  try{const result=await runProbe({phase:get('phase'),base:get('base'),out:get('out')});process.exitCode=result.pass?0:1;}
  catch(error){console.error(error.stack);process.exitCode=1;}
}
