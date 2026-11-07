// One static Chromium lifetime. Real views/G14 and real solo/PGlite authorities;
// explicit readiness fixtures do not certify world boot or real GPU performance.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {loadI1dPrepared} from './i1d_fixtures.mjs';
import {createI1dServer} from './i1d_server.mjs';
const root=path.resolve(fileURLToPath(new URL('../../',import.meta.url))),args=process.argv.slice(2),out=path.resolve(args[args.indexOf('--out')+1]??'/work/evidence/i1d/gallery');
fs.mkdirSync(out,{recursive:true});
const summary={kind:'static phone fixtures; no world/GPU claim',browserSessions:0,rounds:[],errors:[],requestsFailed:[],pass:false};
const coverageApps=['rep','cups','service','till'];
const minimum=values=>values.length?Math.min(...values):null;
const save=()=>{
 for(const record of summary.rounds){
  record.coverage390=Object.fromEntries(coverageApps.map(app=>[app,{
   frames:record.frames.filter(f=>f.app===app&&f.width===390).length,
   screenshots:record.shots.filter(s=>s.app===app&&s.width===390&&!s.detail).map(s=>s.file),
  }]));
  const dots=record.frames.flatMap(f=>f.dotContrasts),mobile=record.frames.filter(f=>f.width===390);
  record.paginationDotContrast={minimum:3,samples:dots.length,min:minimum(dots),
   min390:minimum(mobile.flatMap(f=>f.dotContrasts)),min390Day:minimum(mobile.filter(f=>f.theme==='day').flatMap(f=>f.dotContrasts))};
 }
 fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
};
const authority=await createI1dServer((await loadI1dPrepared()).tables);
const html=`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/ui3/components.css"><link rel="stylesheet" href="/css/ui3/apps4.css"><link rel="stylesheet" href="/css/uikit.css"><style>html,body{margin:0;min-width:0;background:var(--bg);color:var(--ink);font-family:var(--font-ui)}body{display:flex;justify-content:center}#phone{box-sizing:border-box;width:min(100%,420px);min-width:0;background:var(--bg);border:1px solid var(--line)}#phoneScreen{min-width:0;overflow-x:visible}#caption{padding:var(--space-3);margin:0;font:600 var(--label-size)/var(--label-line) var(--font-ui);border-bottom:1px solid var(--line)}@media(min-width:960px){body{justify-content:flex-end;padding:24px;box-sizing:border-box}#phone{border-radius:var(--radius-card)}}</style><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><main id="phone"><p id="caption"></p><section id="phoneScreen"></section></main></html>`;
const types={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}).end(html);return;}
  if(url.pathname==='/favicon.ico'){res.writeHead(204).end();return;}
  if(url.pathname.startsWith('/v1/')){
   const parts=[];for await(const part of req)parts.push(part);const raw=Buffer.concat(parts).toString(),body=raw?JSON.parse(raw):undefined;
   const data=await authority.request({path:url.pathname+url.search,body,account:url.searchParams.get('qaActor')==='seller'?authority.seller:authority.buyer});
   res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify(data));return;
  }
  const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(root+path.sep))throw Error('outside root');
  res.writeHead(200,{'content-type':types[path.extname(file)]??'application/octet-stream','cache-control':'no-store'}).end(fs.readFileSync(file));
 }catch(error){res.writeHead(error.status??404,{'content-type':'application/json'}).end(JSON.stringify({error:error.code??error.message}));}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const address=`http://127.0.0.1:${server.address().port}`;let browser;

async function boot(input){
 const fixtures=await import('/tools/qa/i1d_fixtures.mjs'),{createI1Content}=await import('/js/v2/integration/ports.js');
 const prepared=await createI1Content().preflight();window.gallery={};let active;
 const online={tier:2,net:{online:true,economyAccountId:()=>input.buyer},v2:{getV2Enabled:()=>true,solo:()=>null,whenV2Ready:async()=>({enabled:true,content:prepared,ports:{request:async({path,body,signal})=>{
  const response=await fetch(path,{method:body===undefined?'GET':'POST',headers:{'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal});const value=await response.json();if(!response.ok)throw Object.assign(Error(value.error),{status:response.status});return value;
 }}})}};
 window.gallery.mount=async({app,lang,theme,glass,motion,width})=>{
  active?.();active=null;const host=document.getElementById('phoneScreen');host.replaceChildren();window.scrollTo(0,0);
  Object.assign(document.documentElement.dataset,{theme,glass,motion});document.documentElement.lang=lang;
  document.getElementById('caption').textContent=`${app} · ${lang} · ${theme} · ${glass} · ${motion} · ${width}`;
  if(['rep','cups','service','till'].includes(app)){
   const ctx={game:online,solo:false,lang,openApp(){}};
   if(app==='rep'){const {mount}=await import('/js/phone/rep.js');const stop=mount(host,ctx,{tab:'nice_home'});active=stop;await stop.ready;}
   if(app==='cups'){const {createCupsTab}=await import('/js/v2/cups_tab.js'),cups=createCupsTab(ctx);cups.show(host,'cups');active=()=>cups.dispose();await cups.refresh();}
   if(app==='service'){const {mountServicePrompt}=await import('/js/v2/services_ui.js'),prompt=mountServicePrompt(host,{game:online,kind:'eat',seller:{id:input.seller,name:'Bình'},lang});active=()=>prompt.destroy();await prompt.ready;}
   if(app==='till'){const {mountTill}=await import('/js/v2/services_ui.js'),till=mountTill(host,{game:online,lang});active=()=>till.destroy();await till.ready;}
  }else{
   const f=await fixtures.createI1dFixture({prepared,storage:fixtures.memoryStorage(),nativeAlbum:true});f.game.tier=2;
   if(app==='so'){const fish=prepared.soContent.catalog.rows.find(r=>r.page==='ca'&&!r.waiting);await f.so.api.confirm(fish.id,{kind:'catch',serverConfirmed:true,atMs:f.now(),weightG:2400});await f.so.refresh();}
   if(app==='album')await f.addPhoto();
   const module=await import('/js/phone/'+(app==='npc-contacts'?'npc_contacts':app)+'.js'),params=app==='so'?{page:'ca'}:app==='origin'?{legacy:false,preloaded:true}:{clock:{nowMs:f.now}};
   if(app==='jobs4'){params.client=f.game.jobs4;delete f.game.jobs4;}
   const stop=module.mount(host,{game:f.game,solo:true,lang},params);active=()=>{stop();f.dispose();};await stop.ready;
   if(app==='shop4')for(const detail of host.querySelectorAll('details'))detail.open=true;
  }
  await document.fonts.ready;await new Promise(resolve=>setTimeout(resolve,120));
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 };
 window.gallery.dispose=()=>{active?.();active=null;};
}

// G14 policy: composited ancestor backgrounds; >=4.5 normal / >=3 large;
// disabled/faded text excluded. Targets >=44, visible text cannot overflow.
async function audit(){
 const host=document.getElementById('phoneScreen'),panel=document.getElementById('phone'),failures=[],checks={contrast:0,targets:0,labels:0,sprites:0,money:0,dots:0,lockedJobs:0,originArt:0};
 const info=e=>({tag:e.tagName,cls:e.getAttribute('class'),text:e.textContent?.trim().slice(0,90)}),fail=(kind,e,more={})=>failures.push({kind,...info(e),...more});
 const rgba=s=>{const v=s.match(/[\d.]+/g)?.map(Number)??[0,0,0,0],scale=s.startsWith('color(srgb')?255:1;return [v[0]*scale,v[1]*scale,v[2]*scale,v[3]??1];};
 const over=(a,b)=>{const alpha=a[3]+b[3]*(1-a[3]);return alpha?[0,1,2].map(i=>(a[i]*a[3]+b[i]*b[3]*(1-a[3]))/alpha).concat(alpha):[0,0,0,0];};
 const lum=c=>c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 const bg=e=>{const chain=[];for(let n=e;n;n=n.parentElement)chain.unshift(n);let value=rgba(getComputedStyle(document.body).backgroundColor);for(const n of chain)value=over(rgba(getComputedStyle(n).backgroundColor),value);return value;};
 const visible=e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return b.width>0&&b.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&e.getClientRects().length>0;};
 if(document.documentElement.scrollWidth>innerWidth+1)fail('viewport-overflow',host,{scroll:document.documentElement.scrollWidth,width:innerWidth});
 if(host.scrollWidth>host.clientWidth+1)fail('panel-overflow',host,{scroll:host.scrollWidth,width:host.clientWidth});
 for(const e of host.querySelectorAll('*')){
  if(!visible(e)||e.namespaceURI==='http://www.w3.org/2000/svg')continue;const style=getComputedStyle(e);
  if(document.documentElement.dataset.glass==='solid'&&e.classList.contains('v2k-root')&&style.backdropFilter!=='none')fail('solid-blur',e);
  const texts=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim());if(!texts.length)continue;checks.labels++;
  if(!e.hasAttribute('data-v2k-ellipsis')&&e.clientWidth>1&&e.scrollWidth>e.clientWidth+1)fail('clipped-label',e,{scroll:e.scrollWidth,elWidth:e.clientWidth});
  if(e.closest(':disabled,[data-v2k-faded="true"]'))continue;const background=bg(e),foreground=over(rgba(style.color),background),a=lum(foreground),b=lum(background),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),size=parseFloat(style.fontSize),minimum=size>=24||size>=18.66&&parseFloat(style.fontWeight)>=700?3:4.5;checks.contrast++;
  if(ratio+.005<minimum)fail('contrast',e,{ratio,minimum,color:style.color,background});
 }
 for(const e of host.querySelectorAll('button,input,select,summary,[role="radio"]')){
  if(!visible(e))continue;const r=e.getBoundingClientRect();checks.targets++;if(r.width<43.99||r.height<43.99)fail('small-target',e,{width:r.width,height:r.height});
  if(!e.textContent.trim()&&!e.getAttribute('aria-label')&&!e.labels?.length)fail('unnamed-control',e);
 }
 const spriteDocs=new Map();
 for(const use of host.querySelectorAll('svg use')){
  if(!visible(use.closest('svg')))continue;checks.sprites++;const href=use.getAttribute('href')??use.getAttribute('xlink:href'),[src,id]=href.split('#');
  if(!spriteDocs.has(src)){const response=await fetch(src);spriteDocs.set(src,new DOMParser().parseFromString(await response.text(),'image/svg+xml'));}
  if(!spriteDocs.get(src).getElementById(id))fail('unknown-glyph',use,{href});try{const b=use.getBBox();if(!b.width&&!b.height)fail('empty-glyph',use,{href});}catch(error){fail('glyph-error',use,{href,error:String(error)});}
 }
 for(const img of host.querySelectorAll('img'))if(visible(img)&&img.complete&&img.naturalWidth===0)fail('missing-image',img,{src:img.src});
 if(host.querySelector('svg text,svg tspan'))fail('svg-text',host);if(/\p{Extended_Pictographic}/u.test(host.textContent))fail('emoji',host);
 if(/Coming soon|Sắp mở/.test(host.textContent))fail('coming-soon',host);
 for(const e of host.querySelectorAll('*'))for(const n of e.childNodes){
  if(n.nodeType!==3||!visible(e))continue;
  checks.money+=(n.textContent.match(/\d\u00a0đ/g)??[]).length;
  if(/\d +đ(?:\s|[.,/]|$)/.test(n.textContent))fail('breaking-money',e);
 }
 const dotContrasts=[];
 for(const e of host.querySelectorAll('.v2-origin-dots span')){
  if(!visible(e))continue;checks.dots++;const a=lum(bg(e)),b=lum(bg(e.parentElement)),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);dotContrasts.push(ratio);
  if(ratio<3)fail('dot-contrast',e,{ratio,minimum:3});
 }
 for(const e of host.querySelectorAll('.v2-origin-art')){
  checks.originArt++;if(!visible(e)||!e.querySelector('svg use'))fail('missing-origin-art',e);
 }
 const lockedJobCards=[];
 for(const e of host.querySelectorAll('.v2k-offer-card[data-state="locked"]')){
  checks.lockedJobs++;
  if(e.querySelectorAll('.v2k-rank').length!==1||e.querySelector('.v2k-rank-badge,.v2k-facts,.v2k-expiry,.v2k-place')||/[–—]|\b(?:XP|KN)\b/.test(e.textContent))fail('locked-job-facts',e);
  const title=e.querySelector('.v2k-title')?.textContent??'',rank=e.querySelector('.v2k-rank')?.textContent??'',state=document.documentElement.lang==='en'?'This job is unavailable':'Nghề này chưa khả dụng';
  if(e.querySelector('button,.v2k-actions')||e.querySelectorAll('.u3-chip').length!==1||e.querySelector('.v2k-state')?.textContent!==state||e.textContent!==title+rank+state)fail('locked-job-content',e);
  const bounds=e.getBoundingClientRect();lockedJobCards.push({jobId:e.dataset.jobId,width:bounds.width,height:bounds.height,
   minHeight:getComputedStyle(e).minHeight,buttons:e.querySelectorAll('button').length,actions:e.querySelectorAll('.v2k-actions').length,text:e.textContent});
 }
 if(host.querySelector('.v2k-vehicle-card')&&/\b(?:lít|litres|liters)\b/.test(host.querySelector('.v2k-vehicle-card').textContent))fail('fuel-unit',host);
 return {checks,failures,dotContrasts,lockedJobCards,components:[...new Set([...host.querySelectorAll('.v2k-root')].map(e=>e.className.split(' ').find(c=>c.startsWith('v2k-')&&c!=='v2k-root')))],panel:{width:panel.clientWidth,height:panel.clientHeight},fonts:['Be Vietnam Pro','Baloo 2','Saira Condensed'].map(f=>({family:f,loaded:document.fonts.check('700 16px "'+f+'"','ệ')}))};
}
const apps=['jobs4','shop4','fleet','house','so','album','rep','origin','npc-contacts','service','cups','till'];
async function contactSheet(context,shots,name){
 const page=await context.newPage();await page.setViewportSize({width:960,height:Math.ceil(shots.length/4)*440});
 await page.setContent('<html><body style="margin:0"><canvas id="sheet"></canvas></body></html>');
 const data=shots.map(s=>({label:s.app,url:'data:image/png;base64,'+fs.readFileSync(path.join(out,s.file)).toString('base64')}));
 const encoded=await page.evaluate(async rows=>{const c=document.getElementById('sheet');c.width=960;c.height=Math.ceil(rows.length/4)*440;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);for(let i=0;i<rows.length;i++){const x=i%4*240,y=Math.floor(i/4)*440,image=new Image();image.src=rows[i].url;await image.decode();g.fillStyle='black';g.font='bold 16px sans-serif';g.fillText(rows[i].label,x+8,y+20);const scale=Math.min(232/image.width,408/image.height);g.drawImage(image,x+4,y+28,image.width*scale,image.height*scale);}return c.toDataURL('image/png').split(',')[1];},data);
 fs.writeFileSync(path.join(out,name),Buffer.from(encoded,'base64'));await page.close();
}
try{
 if(args.includes('--static-check')){
  summary.staticCheckOnly=true;summary.routes=[];
  for(const route of ['/',...apps.filter(app=>!['service','cups','till'].includes(app)).map(app=>'/js/phone/'+(app==='npc-contacts'?'npc_contacts':app)+'.js'),'/tools/qa/i1d_fixtures.mjs','/js/v2/phone/kit.js','/css/v2/i1_phone.css','/assets/v2/D1/icons.svg','/content/v2/jobs.json']){
   const response=await fetch(address+route),body=await response.text();summary.routes.push({route,status:response.status,type:response.headers.get('content-type'),bytes:Buffer.byteLength(body)});
   if(!response.ok||!body.length)throw Error('static_route_failed:'+route);
  }
  summary.pass=true;
 }else{
 const {chromium}=await import('/usr/local/lib/node_modules/playwright-core/index.mjs');summary.browserSessions++;save();
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();
 page.on('pageerror',error=>{summary.errors.push(error.message);save();});page.on('requestfailed',request=>summary.requestsFailed.push({url:request.url(),error:request.failure()?.errorText}));page.on('response',response=>{if(response.status()>=400)summary.requestsFailed.push({url:response.url(),status:response.status()});});
 for(let round=1;round<=4;round++){
  const record={round,frames:[],failures:[],shots:[]};summary.rounds.push(record);await page.goto(address);await page.evaluate(boot,{buyer:authority.buyer,seller:authority.seller});
  for(const width of [390,1280])for(const theme of ['day','night'])for(const glass of ['blur','solid'])for(const motion of ['full','reduced']){
   const height=width===390?844:900,lang=motion==='reduced'?'en':'vi';await page.setViewportSize({width,height});await page.emulateMedia({reducedMotion:motion==='reduced'?'reduce':'no-preference'});
   for(const app of apps){
    const dimensions={app,width,height,theme,glass,motion,lang};await page.evaluate(options=>gallery.mount(options),dimensions);const result=await page.evaluate(audit);const frame={...dimensions,...result};record.frames.push(frame);record.failures.push(...result.failures.map(f=>({...dimensions,...f})));
    const file=`r${round}-${app}-${width}-${theme}-${glass}-${motion}.png`;
    await page.screenshot({path:path.join(out,file),timeout:120000});record.shots.push({...dimensions,file});
    if(app==='jobs4'||app==='origin'){
     const selector=app==='jobs4'?'.v2k-offer-card[data-state="locked"]':'.v2-origin-dots',target=page.locator(selector).first();
     if(await target.isVisible()){
      await target.scrollIntoViewIfNeeded();const detailFile=`r${round}-${app}-detail-${width}-${theme}-${glass}-${motion}.png`;
      await page.screenshot({path:path.join(out,detailFile),timeout:120000});record.shots.push({...dimensions,file:detailFile,detail:true});
     }
    }
    save();
   }
  }
  await page.evaluate(()=>gallery.dispose());
  for(const width of [390,1280])for(const theme of ['day','night'])for(const glass of ['blur','solid'])for(const motion of ['full','reduced'])await contactSheet(context,record.shots.filter(s=>!s.detail&&s.width===width&&s.theme===theme&&s.glass===glass&&s.motion===motion),`contact-r${round}-${width}-${theme}-${glass}-${motion}.png`);
  console.log(JSON.stringify({round,frames:record.frames.length,failures:record.failures.length,errors:summary.errors.length,failedRequests:summary.requestsFailed.length}));save();
  if(!args.includes('--review'))break;
  fs.writeFileSync(path.join(out,'review-ready.json'),JSON.stringify({round,failures:record.failures.length,control:'Write rerun or finish to review-control.txt within 10 minutes.'}));
  let control='';for(let i=0;i<600;i++){try{control=fs.readFileSync(path.join(out,'review-control.txt'),'utf8').trim();}catch{}if(control)break;await new Promise(resolve=>setTimeout(resolve,1000));}
  try{fs.unlinkSync(path.join(out,'review-control.txt'));}catch{}if(control!=='rerun')break;
 }
 const final=summary.rounds.at(-1);summary.pass=!!final&&final.failures.length===0&&summary.errors.length===0&&summary.requestsFailed.length===0;
 }
}catch(error){summary.error=error.stack;console.error(error);}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));await authority.dispose();save();}
console.log(JSON.stringify({pass:summary.pass,rounds:summary.rounds.length,error:summary.error}));if(!summary.pass)process.exitCode=1;
