import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { openGame } from './launch.mjs';
const [artifact,out]=process.argv.slice(2);if(!artifact||!out)throw Error('Pass Pages artifact and evidence directory');
fs.mkdirSync(out,{recursive:true});
const port=Number(process.env.UI3_PHONE_A_PORT||16040);
const repo=process.cwd(),design='C:/Users/Admin/hp-world-work/design/v3';
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'};
const blobs={'171743c52d0161ca24e857f9787992e9':'wallA.jpg','9c804c54595eb9dea64b834a3f4fbc8e':'wallB.jpg','9c5106a0091e0ac13f324ee93398fa18':'wallA.jpg','48399c4df96a2e251572f5d36397e344':'logoF2.webp','dc4d7e49603545320eaa1db05d16eae6':'logoF3.webp','12842e44b8060882cd97b4720fda89b5':'heroDay.jpg','b0c464110b2d9d84043093121295a88d':'wallB.jpg'};
const host=http.createServer((req,res)=>{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);try{if(pathname.startsWith('/reference/')){const file=path.basename(pathname);const group=file.startsWith('A-')||file.startsWith('B-')?'directions':'canvas';let html=fs.readFileSync(`${design}/${group}/${file}`,'utf8').replace(/<script src="\.\/support.js"><\/script>/,'<meta name="viewport" content="width=device-width,initial-scale=1">').replace(/<link[^>]+fonts.googleapis.com[^>]+>/,'<link rel="stylesheet" href="/css/ui3/fonts.css">').replace(/\/_blob\/([a-f0-9]+)/g,(s,id)=>blobs[id]?'/design-img/'+blobs[id]:s);res.writeHead(200,{'Content-Type':mime['.html']});res.end(html);return;}
 const root=pathname.startsWith('/design-img/')?`${design}/img`:repo;const rel=pathname.startsWith('/design-img/')?path.basename(pathname):pathname==='/'?'index.html':'.'+pathname;let file=path.resolve(root,rel);if(!file.startsWith(path.resolve(root)+path.sep))throw Error('path');let bytes;if(fs.existsSync(file))bytes=fs.readFileSync(file);else{file=path.resolve(artifact,'.'+pathname);bytes=fs.existsSync(file)?fs.readFileSync(file):gunzipSync(fs.readFileSync(file+'.gz'));}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>host.listen(port,'127.0.0.1',r));
const product=['js/phone/registry.js','js/phone/routes.js','js/phone/home.js','js/phone/quests.js','js/ui/story3.js','js/coach/runtime.js','js/tour/stamps.js','js/map2/index.js','js/map2/render.js','js/map2/labels.js','css/phone.css','css/phone-quests.css','css/map2.css','css/tour-stamps.css','design/v3/ds/tokens.json','tools/gen_ui3_tokens.mjs','css/ui3/tokens.css'];
const report={artifact,revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),sourceOverlay:true,sourceHashes:Object.fromEntries(product.map(f=>[f,createHash('sha256').update(fs.readFileSync(f)).digest('hex')])),runs:[]};
function contrastAudit(){
 const rgb=s=>{const n=s.match(/[\d.]+/g)?.map(Number)||[];return [n[0]||0,n[1]||0,n[2]||0,n[3]??1];};
 const over=(a,b)=>[...a.slice(0,3).map((v,i)=>v*a[3]+b[i]*(1-a[3])),1];
 const luminance=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 const body=document.querySelector('#map2:not([hidden])')||document.querySelector('.u3-quests')||document.querySelector('.tour-book')||document.querySelector('#phoneHome');
 const failures=[];let checked=0;
 for(const e of body.querySelectorAll('*')){
  if(!e.checkVisibility()||!Array.from(e.childNodes).some(n=>n.nodeType===3&&n.textContent.trim())||e.closest('svg'))continue;
  const css=getComputedStyle(e);let bg=[0,0,0,0],chain=[];
  for(let n=e;n;n=n.parentElement)chain.push(rgb(getComputedStyle(n).backgroundColor));
  bg=rgb(getComputedStyle(document.documentElement).backgroundColor);if(!bg[3])bg=rgb(getComputedStyle(body).backgroundColor);
  for(const c of chain.reverse())bg=over(c,bg);
  const fg=over(rgb(css.color),bg),a=luminance(fg),b=luminance(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);checked++;
  if(ratio<4.5)failures.push({text:e.textContent.trim().slice(0,70),ratio,color:css.color,background:bg});
 }
 return {checked,failures};
}
try{for(const [device,viewport,mobile] of [['pc',{width:1280,height:720},false],['phone',{width:390,height:844},true]]){const g=await openGame({port,software:process.env.UI3_PHONE_A_SOFTWARE==='1',quality:'lite',viewport,mobile,extra:'&assetsrc=pages&time=12&timefreeze=1',blockServiceWorkers:true});try{
 assert.ok(g.hpReadyMs&&g.startReadyMs,'game starts');console.log('started',device,g.tier);
 if(mobile){await g.pg.locator('#rotateDismiss').waitFor({state:'visible'});await g.pg.locator('#rotateDismiss').click();await g.pg.locator('#rotateHint').waitFor({state:'hidden'});}
 await g.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
 for(const theme of ['day','night']){await g.pg.evaluate(theme=>{__hp.setTime((theme==='night'?22:12)/24);window.hp3dTheme.setMode('auto');},theme);await g.pg.waitForTimeout(700);
  for(const [app,screen] of [[null,'Home'],['maps','Map'],['quests','Quests'],['tour-stamps','Stamps']]){
   await g.pg.evaluate(async app=>(await import('./js/phone/registry.js')).openPhone(app),app);await g.pg.waitForTimeout(1000);await g.pg.evaluate(()=>document.fonts.ready);
   if(app==='maps'){
    await g.pg.locator('#map2Search').fill('Quán Hoa');await g.pg.locator('#map2Results button').first().click();await g.pg.locator('#map2Place button').filter({hasText:'Chỉ đường'}).click();
     // Native moving map starts with the detail sheet collapsed; expand it
     // before exercising the existing transport keyboard contract.
     if(!await g.pg.locator('#map2Sheet').evaluate(e=>e.classList.contains('expanded')))await g.pg.locator('#map2SheetHandle').click();
     assert.equal(await g.pg.locator('#map2Modes button').count(),3);const labels=await g.pg.locator('#map2Labels').innerText();assert.ok(labels.length>0,'HTML map labels');
    assert.equal(await g.pg.locator('#map2Modes [data-mode=boat]').getAttribute('aria-disabled'),'true');
    await g.pg.locator('#map2Modes [data-mode=walk]').focus();await g.pg.keyboard.press('ArrowRight');assert.equal(await g.pg.locator('#map2Modes [data-mode=drive]').getAttribute('aria-checked'),'true');await g.pg.keyboard.press('ArrowLeft');
    if(!await g.pg.locator('#map2Sheet').evaluate(e=>e.classList.contains('expanded')))await g.pg.locator('#map2SheetHandle').click();await g.pg.locator('#map2Options').evaluate(e=>e.open=true);await g.pg.locator('#map2Night').click();assert.equal(await g.pg.evaluate(()=>hp3dTheme.getMode()),'auto','Map appearance link preserves automatic mode');await g.pg.evaluate(async()=>(await import('./js/phone/registry.js')).openPhone('maps'));await g.pg.locator('#map2Options').evaluate(e=>e.open=false);if(await g.pg.locator('#map2Sheet').evaluate(e=>e.classList.contains('expanded')))await g.pg.locator('#map2SheetHandle').click();
   }
   if(app==='maps'){
    // Re-enter the real destination after Settings recentres the map on the player.
    const food=g.pg.locator('.map2-poi-bowl').first();if(await food.count()){await food.click();assert.ok(await g.pg.locator('#map2Place button').filter({hasText:'Chỉ đường'}).isVisible(),'food marker opens its directions');}
    await g.pg.locator('#map2Search').fill('Quán Hoa');await g.pg.locator('#map2Results button').first().click();await g.pg.locator('#map2Place button').filter({hasText:'Chỉ đường'}).click();
    const route=await g.pg.evaluate(async()=>{const r=(await import('./js/map2/index.js')).getMapInfo().route;return r&&{metres:r.metres,points:r.points.length};});assert.ok(route?.metres>0&&route.points>1,'real street route exists');
   }
   if(app==='quests'){
    assert.equal(await g.pg.locator('[role=tab]').count(),3);await g.pg.locator('[role=tab]').first().focus();await g.pg.keyboard.press('ArrowRight');assert.equal(await g.pg.locator('[data-tab=daily]').getAttribute('aria-selected'),'true');
    assert.ok(await g.pg.locator('.u3-quest-row').count()>=3);
    const dailyContrast=await g.pg.evaluate(contrastAudit);assert.deepEqual(dailyContrast.failures,[],'daily text contrast >=4.5');
    await g.pg.screenshot({path:`${out}/${device}-${theme}-daily-game.png`});
    const dailyContext=await g.br.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});try{const ref=await dailyContext.newPage();await ref.goto(`http://127.0.0.1:${port}/reference/Phone-Quests-Day.dc.html`);await ref.evaluate(()=>document.fonts.ready);await ref.screenshot({path:`${out}/${device}-${theme}-daily-reference.png`});const game=fs.readFileSync(`${out}/${device}-${theme}-daily-game.png`).toString('base64'),reference=fs.readFileSync(`${out}/${device}-${theme}-daily-reference.png`).toString('base64');await ref.setViewportSize({width:viewport.width+390,height:900});await ref.setContent(`<body style="margin:0;display:flex;align-items:flex-start"><img width="${viewport.width}" src="data:image/png;base64,${game}"><img width="390" src="data:image/png;base64,${reference}">`);await ref.screenshot({path:`${out}/${device}-${theme}-daily-comparison.png`,fullPage:true});}finally{await dailyContext.close();}
    report.dailyAudits??=[];report.dailyAudits.push({device,theme,contrast:dailyContrast});
    await g.pg.locator('[data-tab=optional]').click();await g.pg.locator('[data-tab=tour]').click();
    await g.pg.locator('.u3-quest-scenes').first().evaluate(e=>e.open=true);await g.pg.locator('#story3-panel').waitFor({state:'visible'});assert.equal(await g.pg.locator('#story3-panel select').count(),0);
    const storyContrast=await g.pg.evaluate(contrastAudit);assert.deepEqual(storyContrast.failures,[],'expanded story text contrast >=4.5');
    await g.pg.screenshot({path:`${out}/${device}-${theme}-story-game.png`});
    await g.pg.locator('.u3-quest-scenes').first().evaluate(e=>e.open=false);
    await g.pg.locator('.u3-quest-guide').evaluate(e=>e.open=true);
    const guideContrast=await g.pg.evaluate(contrastAudit);assert.deepEqual(guideContrast.failures,[],'resident guide contrast >=4.5');
    await g.pg.keyboard.press('Escape');assert.equal(await g.pg.locator('.u3-quest-guide').evaluate(e=>e.open),false,'Escape closes guide before leaving Quests');
    await g.pg.evaluate(()=>document.querySelector('#phoneScreen').scrollTop=0);
   }
   if(app==='tour-stamps'){assert.equal(await g.pg.locator('.tour-stamp').count(),7);await g.pg.locator('.tour-stamp button').first().click();assert.equal(await g.pg.locator('.tour-postcard button').isDisabled(),true);}
   const stem=`${device}-${theme}-${screen.toLowerCase()}`;await g.pg.evaluate(()=>{const home=document.querySelector('#phoneHome');if(home)home.scrollTop=0;const screen=document.querySelector('#phoneScreen');if(screen)screen.scrollTop=0;});assert.equal(await g.pg.locator('#rotateHint').isVisible(),false,'portrait prompt cannot cover evidence');await g.pg.screenshot({path:`${out}/${stem}-game.png`});await g.pg.locator('#phone').screenshot({path:`${out}/${stem}-phone.png`});
   const metrics=await g.pg.evaluate(()=>{const root=document.querySelector('#phone');const body=root.querySelector('#map2')||root.querySelector('.u3-quests')||root.querySelector('.tour-book')||root.querySelector('#phoneHome');const small=[...root.querySelectorAll('button,summary')].filter(e=>{const r=e.getBoundingClientRect();return e.checkVisibility()&&r.width>0&&r.height>0&&(r.width<44||r.height<44)}).map(e=>({text:e.innerText,w:e.clientWidth,h:e.clientHeight}));return {clock:document.querySelector('#phoneClock').textContent,closeInHeader:!!document.querySelector('.phoneAppHeader #phoneClose'),theme:document.documentElement.dataset.theme,glass:document.documentElement.dataset.glass,rect:body.getBoundingClientRect().toJSON(),small,overflow:body.scrollWidth>body.clientWidth};});
   assert.equal(metrics.theme,theme);assert.match(metrics.clock,theme==='night'?/^(21:59|22:00)$/:/^(11:59|12:00)$/);assert.equal(metrics.closeInHeader,app!==null);assert.deepEqual(metrics.small,[],'44px app targets');assert.equal(metrics.overflow,false,'no horizontal body overflow');
   metrics.contrast=await g.pg.evaluate(contrastAudit);assert.deepEqual(metrics.contrast.failures,[],'text contrast >=4.5 in the app');
   const referenceContext=await g.br.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});const ref=await referenceContext.newPage();const name=app==='quests'?(theme==='day'?'A-Phone-Tour':'B-Phone-Tour'):`Phone-${screen}-${(app==='maps'||app===null)&&theme==='night'?'Night':'Day'}`;await ref.goto(`http://127.0.0.1:${port}/reference/${name}.dc.html`);await ref.evaluate(()=>document.fonts.ready);await ref.screenshot({path:`${out}/${stem}-reference.png`});
   const game=fs.readFileSync(`${out}/${stem}-game.png`).toString('base64'),reference=fs.readFileSync(`${out}/${stem}-reference.png`).toString('base64');await ref.setViewportSize({width:viewport.width+390,height:900});await ref.setContent(`<body style="margin:0;display:flex;align-items:flex-start"><img width="${viewport.width}" src="data:image/png;base64,${game}"><img width="390" src="data:image/png;base64,${reference}">`);await ref.screenshot({path:`${out}/${stem}-comparison.png`,fullPage:true});await referenceContext.close();report.runs.push({device,theme,app,tier:g.tier,gpu:g.gpu,metrics});fs.writeFileSync(`${out}/browser.json`,JSON.stringify(report,null,2));
  }
 }
 const navigation=await g.pg.evaluate(async()=>{
  const p=await import('./js/phone/registry.js'),result=[];
  for(const app of p.visiblePhoneApps()){
    const opened=p.openPhone(app.id);const close=document.querySelector('#phoneClose'),r=close.getBoundingClientRect(),phone=document.querySelector('#phone').getBoundingClientRect();
    if(!opened||close.parentElement!==document.querySelector('.phoneAppHeader')||r.x<phone.x||r.right>phone.right)throw Error('header navigation '+app.id);
    for(let i=0;i<6&&!document.querySelector('#phone').classList.contains('phoneAtHome');i++)p.backPhone();
    if(!document.querySelector('#phone').classList.contains('phoneAtHome'))throw Error('no Home path '+app.id);
    result.push(app.id);
  }
  const handle=p.registerPhoneApp({id:'qa-header-action',solo:true,title:{vi:'Kiểm đầu trang'},icon:'guide',mount(_host,ctx){ctx.shell.setAction({label:'Lưu',icon:'check',onClick(){}});}});
  p.openPhone('qa-header-action');const a=document.querySelector('#phoneHeaderAction').getBoundingClientRect(),c=document.querySelector('#phoneClose').getBoundingClientRect();
  if(a.right>c.left)throw Error('header action overlaps Close');p.openPhone();handle();return result;
 });
 report.navigation??=[];report.navigation.push({device,apps:navigation});
 if(mobile){await g.pg.setViewportSize({width:844,height:390});await g.pg.waitForTimeout(300);const r=await g.pg.locator('#phone').boundingBox();assert.equal(r.height,390,'landscape sheet spans the viewport height');assert.equal(r.x+r.width,844,'landscape sheet is anchored to the right edge');assert.ok(r.width>0&&r.width<=480,'landscape sheet uses the narrow/wide side-sheet range');await g.pg.screenshot({path:`${out}/phone-landscape-home-game.png`});report.landscape=r;}
 report.errors=g.errors;report.failedResponses=g.failedResponses;assert.deepEqual(g.errors,[],'no JS errors');assert.deepEqual(g.failedResponses,[],'no failed HTTP responses');
}finally{await g.close();}}
}finally{await new Promise(r=>host.close(r));fs.writeFileSync(`${out}/browser.json`,JSON.stringify(report,null,2));}
report.complete=true;fs.writeFileSync(`${out}/browser.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));


