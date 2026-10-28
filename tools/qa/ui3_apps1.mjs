import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { openGame } from './launch.mjs';
const [artifact,out]=process.argv.slice(2);if(!artifact||!out)throw Error('Pass Pages artifact and evidence directory');
fs.mkdirSync(out,{recursive:true});
const repo=process.cwd(),design='C:/Users/Admin/hp-world-work/design/v3';
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'};
const blobs={'171743c52d0161ca24e857f9787992e9':'wallA.jpg','9c804c54595eb9dea64b834a3f4fbc8e':'wallB.jpg','9c5106a0091e0ac13f324ee93398fa18':'wallA.jpg','48399c4df96a2e251572f5d36397e344':'logoF2.webp'};
const host=http.createServer((req,res)=>{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);try{if(pathname.startsWith('/reference/')){const file=path.basename(pathname);const group=file.startsWith('A-')||file.startsWith('B-')?'directions':'canvas';let html=fs.readFileSync(`${design}/${group}/${file}`,'utf8').replace(/<script src="\.\/support.js"><\/script>/,'').replace(/<link[^>]+fonts.googleapis.com[^>]+>/,'<link rel="stylesheet" href="/css/ui3/fonts.css">').replace(/\/_blob\/([a-f0-9]+)/g,(s,id)=>blobs[id]?'/design-img/'+blobs[id]:s);res.writeHead(200,{'Content-Type':mime['.html']});res.end(html);return;}
 const root=pathname.startsWith('/design-img/')?`${design}/img`:process.env.UI3_WORKING==='1'&&(/^\/(js|css|content|assets\/ui3)\//.test(pathname)||pathname==='/index.html')?repo:artifact;const rel=pathname.startsWith('/design-img/')?path.basename(pathname):'.'+pathname;const file=path.resolve(root,rel);if(!file.startsWith(path.resolve(root)+path.sep))throw Error('path');const bytes=fs.readFileSync(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>host.listen(15120,'127.0.0.1',r));
const report={artifact,working:process.env.UI3_WORKING==='1',runs:[]};
function contrastAudit(){
 const rgb=s=>{const n=s.match(/[\d.]+/g)?.map(Number)||[];return [n[0]||0,n[1]||0,n[2]||0,n[3]??1];};
 const over=(a,b)=>[...a.slice(0,3).map((v,i)=>v*a[3]+b[i]*(1-a[3])),1];
 const luminance=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 const body=document.querySelector('#map2:not([hidden])')||document.querySelector('.u3-quests')||document.querySelector('.tour-book');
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
try{for(const [device,viewport,mobile] of [['pc',{width:1280,height:720},false],['phone',{width:390,height:844},true]]){const g=await openGame({port:15120,quality:'lite',viewport,mobile,extra:'&assetsrc=pages&time=12&timefreeze=1',blockServiceWorkers:true});try{
 assert.ok(g.hpReadyMs&&g.startReadyMs,'game starts');console.log('started',device,g.tier);
 await g.pg.addLocatorHandler(g.pg.locator('#rotateDismiss'),async()=>{await g.pg.locator('#rotateDismiss').click();});
 await g.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});if(await g.pg.locator('#rotateDismiss').isVisible())await g.pg.locator('#rotateDismiss').click();
 for(const theme of ['day','night']){await g.pg.evaluate(theme=>window.hp3dTheme.setMode(theme),theme);await g.pg.waitForTimeout(700);
  for(const [app,screen] of [['maps','Map'],['quests','Quests'],['tour-stamps','Stamps']]){
   await g.pg.evaluate(async app=>(await import('./js/phone/registry.js')).openPhone(app),app);await g.pg.waitForTimeout(1000);await g.pg.evaluate(()=>document.fonts.ready);
   if(app==='maps'){
    await g.pg.locator('#map2Search').fill('Quán Hoa');await g.pg.locator('#map2Results button').first().click();await g.pg.locator('#map2Place button').filter({hasText:'Chỉ đường'}).click();
    assert.equal(await g.pg.locator('#map2Modes button').count(),3);const labels=await g.pg.locator('#map2Labels').innerText();assert.ok(labels.length>0,'HTML map labels');
   }
   if(app==='quests'){
    assert.equal(await g.pg.locator('[role=tab]').count(),3);await g.pg.locator('[role=tab]').first().focus();await g.pg.keyboard.press('ArrowRight');assert.equal(await g.pg.locator('[data-tab=daily]').getAttribute('aria-selected'),'true');
    assert.ok(await g.pg.locator('.u3-quest-row').count()>=3);
    const dailyContrast=await g.pg.evaluate(contrastAudit);assert.deepEqual(dailyContrast.failures,[],'daily text contrast >=4.5');
    await g.pg.screenshot({path:`${out}/${device}-${theme}-daily-game.png`});
    const dailyContext=await g.br.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});try{const ref=await dailyContext.newPage();await ref.goto('http://127.0.0.1:15120/reference/Phone-Quests-Day.dc.html');await ref.evaluate(()=>document.fonts.ready);await ref.screenshot({path:`${out}/${device}-${theme}-daily-reference.png`});const game=fs.readFileSync(`${out}/${device}-${theme}-daily-game.png`).toString('base64'),reference=fs.readFileSync(`${out}/${device}-${theme}-daily-reference.png`).toString('base64');await ref.setViewportSize({width:viewport.width+390,height:900});await ref.setContent(`<body style="margin:0;display:flex"><img width="${viewport.width}" src="data:image/png;base64,${game}"><img width="390" src="data:image/png;base64,${reference}">`);await ref.screenshot({path:`${out}/${device}-${theme}-daily-comparison.png`,fullPage:true});}finally{await dailyContext.close();}
    report.dailyAudits??=[];report.dailyAudits.push({device,theme,contrast:dailyContrast});
    await g.pg.locator('[data-tab=optional]').click();await g.pg.locator('[data-tab=tour]').click();
    await g.pg.locator('.u3-quest-scenes').first().evaluate(e=>e.open=true);await g.pg.locator('#story3-panel').waitFor({state:'visible'});assert.equal(await g.pg.locator('#story3-panel select').count(),0);
    const storyContrast=await g.pg.evaluate(contrastAudit);assert.deepEqual(storyContrast.failures,[],'expanded story text contrast >=4.5');
    await g.pg.screenshot({path:`${out}/${device}-${theme}-story-game.png`});
    await g.pg.locator('.u3-quest-scenes').first().evaluate(e=>e.open=false);
   }
   if(app==='tour-stamps'){assert.equal(await g.pg.locator('.tour-stamp').count(),7);await g.pg.locator('.tour-stamp button').first().click();assert.equal(await g.pg.locator('.tour-postcard button').isDisabled(),true);}
   const stem=`${device}-${theme}-${screen.toLowerCase()}`;await g.pg.screenshot({path:`${out}/${stem}-game.png`});
   const metrics=await g.pg.evaluate(()=>{const root=document.querySelector('#phone');const body=root.querySelector('#map2')||root.querySelector('.u3-quests')||root.querySelector('.tour-book');const small=[...body.querySelectorAll('button')].filter(e=>{const r=e.getBoundingClientRect();return e.checkVisibility()&&r.width>0&&r.height>0&&(r.width<44||r.height<44)}).map(e=>({text:e.innerText,w:e.clientWidth,h:e.clientHeight}));return {theme:document.documentElement.dataset.theme,glass:document.documentElement.dataset.glass,rect:body.getBoundingClientRect().toJSON(),small,overflow:body.scrollWidth>body.clientWidth};});
   assert.equal(metrics.theme,theme);assert.deepEqual(metrics.small,[],'44px app targets');assert.equal(metrics.overflow,false,'no horizontal body overflow');
   metrics.contrast=await g.pg.evaluate(contrastAudit);assert.deepEqual(metrics.contrast.failures,[],'text contrast >=4.5 in the app');
   const referenceContext=await g.br.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});const ref=await referenceContext.newPage();const name=app==='quests'?(theme==='day'?'A-Phone-Tour':'B-Phone-Tour'):`Phone-${screen}-${app==='maps'&&theme==='night'?'Night':'Day'}`;await ref.goto(`http://127.0.0.1:15120/reference/${name}.dc.html`);await ref.evaluate(()=>document.fonts.ready);await ref.screenshot({path:`${out}/${stem}-reference.png`});
   const game=fs.readFileSync(`${out}/${stem}-game.png`).toString('base64'),reference=fs.readFileSync(`${out}/${stem}-reference.png`).toString('base64');await ref.setViewportSize({width:viewport.width+390,height:900});await ref.setContent(`<body style="margin:0;display:flex"><img width="${viewport.width}" src="data:image/png;base64,${game}"><img width="390" src="data:image/png;base64,${reference}">`);await ref.screenshot({path:`${out}/${stem}-comparison.png`,fullPage:true});await referenceContext.close();report.runs.push({device,theme,app,tier:g.tier,gpu:g.gpu,metrics});fs.writeFileSync(`${out}/browser.json`,JSON.stringify(report,null,2));
  }
 }
 report.errors=g.errors;report.failedResponses=g.failedResponses;assert.deepEqual(g.errors,[],'no JS errors');assert.deepEqual(g.failedResponses,[],'no failed HTTP responses');
}finally{await g.close();}}
}finally{await new Promise(r=>host.close(r));fs.writeFileSync(`${out}/browser.json`,JSON.stringify(report,null,2));}
console.log(JSON.stringify(report));
