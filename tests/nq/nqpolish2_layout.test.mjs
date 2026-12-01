await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
const {staticServer}=await import('../../tools/qa/gfx/perf_gate_lib.mjs');
const {PW_URL}=await import('../../tools/qa/pw.mjs');
const {chromium}=await import(PW_URL);
const root=fileURLToPath(new URL('../../',import.meta.url));
let browser,server,tmp,oldTmp;
test.before(async()=>{
  const tempRoot=process.env.HPW_TEST_TMP_ROOT||(process.platform==='darwin'?path.join(os.homedir(),'hp-world-work/tmp'):os.tmpdir());
  fs.mkdirSync(tempRoot,{recursive:true});tmp=fs.mkdtempSync(path.join(tempRoot,'NQPOLISH2-layout-'));oldTmp=process.env.TMPDIR;process.env.TMPDIR=tmp;
  server=await staticServer(root);browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--disable-gpu'],timeout:30000});
});
test.after(async()=>{await browser?.close();await server?.close();if(oldTmp===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=oldTmp;if(tmp)fs.rmSync(tmp,{recursive:true,force:true});});
async function pageFor(viewport,lang){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2}),page=await context.newPage();
  await page.route('**/fixture',route=>route.fulfill({contentType:'text/html',body:`<html lang="${lang}"><head><meta name="viewport" content="width=device-width,initial-scale=1"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><link rel="stylesheet" href="/css/nq.css"><link rel="stylesheet" href="/css/ui3/fonts.css"></head><body></body></html>`}));
  await page.goto(`http://127.0.0.1:${server.port}/fixture`);return {context,page};
}
async function controlsFit(page,selector){
  const rows=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>{
    const r=n.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    let clipped=false;
    for(let parent=n.parentElement;parent;parent=parent.parentElement){const style=getComputedStyle(parent),box=parent.getBoundingClientRect();if(/auto|scroll|hidden|clip/.test(style.overflowY)&&(r.y<box.y-1||r.bottom>box.bottom+1))clipped=true;}
    return {width:r.width,height:r.height,x:r.x,y:r.y,right:r.right,bottom:r.bottom,clipped,visible:n===top||n.contains(top),vw:innerWidth,vh:innerHeight};
  }));
  assert.ok(rows.length>0);for(const r of rows){assert.ok(r.width>=44&&r.height>=44,JSON.stringify(r));assert.ok(!r.clipped&&r.x>=0&&r.y>=0&&r.right<=r.vw&&r.bottom<=r.vh&&r.visible,'reachable action '+JSON.stringify(r));}
}
for(const viewport of [{width:932,height:430},{width:430,height:932}])for(const lang of ['vi','en']){
  test(`NQPOLISH2 item 1: timeline actions reachable ${lang} ${viewport.width}x${viewport.height}`,{timeout:60000},async()=>{
    const {context,page}=await pageFor(viewport,lang);
    try{
      await page.evaluate(async lang=>{
        const {createNqTimeline}=await import('/js/nq/timeline/ui.js'),{contentTable}=await import('/js/shared/ui_text.js');
        const load=async name=>contentTable(await(await fetch('/content/nq/'+name+'.json')).json(),'content/nq/'+name+'.json');
        const history=await load('history'),plaques=await load('plaques');window.__years=Object.fromEntries(history.milestones.map(r=>[r.id,r.year]));
        window.__timeline=createNqTimeline({doc:document,win:window,lang:()=>lang,history,plaques});__timeline.open();
      },lang);
      for(let round=0;round<3;round++){
        await controlsFit(page,'[data-timeline-action]');
        const cards=await page.locator('[data-timeline-card]').count();assert.equal(cards,4+round);
        for(let i=0;i<cards;i++){await page.locator('[data-timeline-card]').nth(i).scrollIntoViewIfNeeded();await controlsFit(page,'[data-timeline-slot="'+i+'"] [data-timeline-card]');}
        await page.evaluate(()=>{const inputs=()=>[...document.querySelectorAll('[data-timeline-card]')];const ids=inputs().map(n=>n.dataset.timelineCard).sort((a,b)=>__years[a]-__years[b]);ids.forEach((id,index)=>{let at=inputs().findIndex(n=>n.dataset.timelineCard===id);while(at>index){inputs()[at].focus();inputs()[at].dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true}));at--;}});document.querySelector('[data-timeline-action="done"]').click();});
        await controlsFit(page,'[data-timeline-action]');
        if(round<2)await page.locator('[data-timeline-action="next"]').click();
      }
    }finally{await context.close();}
  });
  test(`NQPOLISH2 item 5: hosting actions reachable ${lang} ${viewport.width}x${viewport.height}`,{timeout:60000},async()=>{
    const {context,page}=await pageFor(viewport,lang);
    try{
      await page.evaluate(async lang=>{
        const {createClassPhoto}=await import('/js/nq/classphoto/ui.js'),{SITE}=await import('/js/nq/site.js');
        const session={id:'layout',shootAt:null,participants:Array.from({length:12},(_,slot)=>({netId:slot+1,pose:'wave',slot})),self:{slot:0,pose:'wave'}};
        const net={online:true,conn:'live',nqClassPhotoApi:async()=>({ok:true,data:{enabled:true,session,nearby:[]}})};
        window.__photo=createClassPhoto({game:{net,pState:{pos:SITE.photo},interior:{},releaseKeys(){}},doc:document,win:window,site:SITE,anchors:{photo:SITE.photo},search:'?nq2011sync=1',hooks:{on:()=>()=>{},addInteraction:()=>()=>{}},lang:()=>lang});__photo.show();await __photo.session.poll(true);
      },lang);
      await controlsFit(page,'.nq-classphoto-panel > .nq-classphoto-actions button');
      await page.locator('.nq-classphoto-panel').evaluate(n=>{const body=n.querySelector('.nq-classphoto-body')??n;body.scrollTop=body.scrollHeight;});
      await controlsFit(page,'.nq-classphoto-panel > .nq-classphoto-actions button');
      assert.equal(await page.locator('.nq-classphoto-panel').evaluate(n=>n.scrollWidth<=n.clientWidth),true);
    }finally{await context.close();}
  });
}
