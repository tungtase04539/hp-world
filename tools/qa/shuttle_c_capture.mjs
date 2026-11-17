// DACAU2C: local-only QA, actual saved solo progress and ACTGEAR route/arrival.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {PW_URL} from './pw.mjs';
import {acquireGpu,gpuChromeArgs} from './gpulock.mjs';
import {dismissTourCoach} from './tour_cleanup.mjs';

const ROOT=path.resolve(fileURLToPath(new URL('../../',import.meta.url))),args=process.argv.slice(2);
const option=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const OUT=path.resolve(option('--out','/Users/macstudio/hp-world-work/jobs-out/DACAU2C'));
const RAW=path.join(OUT,'capture'),OWNER=path.join(OUT,'owner'),ATTACH=option('--attach',process.env.MAC_ATTACH_DIR||'/Users/macstudio/hp-world-work/macq/jobs/DACAU2C/incoming/inputs');
const ONLY=option('--only','all'),wanted=name=>ONLY==='all'||ONLY.split(',').includes(name);
fs.mkdirSync(RAW,{recursive:true});fs.mkdirSync(OWNER,{recursive:true});
const require=createRequire(new URL('../../server/package.json',import.meta.url)),sharp=require('sharp');
const pin=fs.readFileSync(path.join(ROOT,'js/assets.js'),'utf8').match(/export const ASSETS_SHA = '([a-f0-9]{40})'/)[1],blobs=new Map();
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.svg':'image/svg+xml'};
function localAsset(relative){
 if(!/^(?:assets|assets_lite)\/[a-zA-Z0-9_./-]+$/.test(relative)||relative.split('/').includes('..'))return null;
 if(blobs.has(relative))return blobs.get(relative);
 let bytes=null;try{bytes=execFileSync('git',['show',pin+':'+relative],{cwd:ROOT,timeout:30000,maxBuffer:100*1024*1024,stdio:['ignore','pipe','ignore']});}catch{}
 blobs.set(relative,bytes);return bytes;
}
const server=http.createServer((req,res)=>{try{
 const url=new URL(req.url,'http://localhost'),relative=decodeURIComponent(url.pathname).replace(/^\/+/,''),file=path.resolve(ROOT,relative||'index.html');
 if(!file.startsWith(ROOT+path.sep)){res.writeHead(403);res.end();return;}
 const bytes=fs.existsSync(file)&&fs.statSync(file).isFile()?fs.readFileSync(file):localAsset(relative);
 if(!bytes){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
 }catch{res.writeHead(400);res.end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const PORT=server.address().port;fs.writeFileSync(path.join(OUT,args.includes('--serve')?'qa-port.txt':'capture-port.txt'),String(PORT));
if(args.includes('--serve')){
 console.log('DACAU2C_HTTP '+PORT);
 await new Promise(resolve=>{for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(resolve));});
}else{
const active=new Set(),metrics={runs:[],boards:[],errors:[],assetSource:'local pinned git objects '+pin,staging:[],port:PORT};
function saved(bits){return JSON.stringify({version:2,levels:Object.fromEntries(Object.entries(bits).map(([key,bits])=>[key,{bits,best:{}}])),free:{best:0,bestStreak:0},paidBits:{},runs:{}});}
async function game({phone=false,tier=3,night=false,bits={1:1,2:1},items={life2_cau_phuong:1}}={}){
 const release=await acquireGpu('DACAU2C owner T'+tier),{chromium}=await import(PW_URL);let browser;
 try{browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding',...gpuChromeArgs()]});}catch(error){release();throw error;}
 const ctx=await browser.newContext({viewport:phone?{width:390,height:844}:ONLY==='cor'?{width:1280,height:720}:{width:1440,height:900},isMobile:phone,hasTouch:phone,deviceScaleFactor:phone&&ONLY==='cor'?3:1,serviceWorkers:'block'});
 const g={browser,ctx,async close(){try{await browser.close();}finally{release();}}};active.add(g);
 await ctx.addInitScript(({shuttle,items,night})=>{
  localStorage.setItem('hp3d.resident.v1.solo',JSON.stringify({version:1,done:{},paused:true,migrated:false}));localStorage.setItem('hp3d.shuttle.v2',shuttle);localStorage.setItem('hp3d.ui3.theme',night?'night':'day');
  localStorage.setItem('hp3d.life2.solo.v1',JSON.stringify({gearV2:true,coinsMerged:true,items,equip:{shuttle:'life2_cau_do_pho'},stamps:[],daily:{day:'',earned:0}}));
  let randomSeed=20261117;Math.random=()=>{randomSeed=(Math.imul(randomSeed,1664525)+1013904223)>>>0;return randomSeed/4294967296;};
 },{shuttle:saved(bits),items,night});
 await ctx.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname)||['data:','blob:','file:'].includes(url.protocol))return route.continue();
  const relative=url.pathname.includes('/'+pin+'/')?url.pathname.split('/'+pin+'/')[1]:url.pathname.includes('/assets-storage/')?url.pathname.split('/assets-storage/')[1]:null;
  const bytes=relative&&localAsset(relative);if(bytes)return route.fulfill({status:200,contentType:mime[path.extname(relative)]||'application/octet-stream',body:bytes});
  return route.abort('blockedbyclient');
 });
 const pg=await ctx.newPage();g.pg=pg;pg.on('pageerror',error=>metrics.errors.push(error.message));
 const began=performance.now();await pg.goto('http://127.0.0.1:'+PORT+'/index.html?quality='+(tier>=2?'full':'lite')+'&qa=1&qaTier='+tier,{waitUntil:'domcontentloaded',timeout:120000});
 await pg.waitForFunction(()=>window.__hp?.teleport,null,{timeout:180000});
 await pg.evaluate(()=>{for(const dialog of document.querySelectorAll('dialog.demo-dialog[open]'))dialog.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();__hp.pinQuality?.(true);});
 await pg.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:120000});
 if(phone)await pg.locator('#rotateDismiss').click({timeout:1000}).catch(()=>{});
 await dismissTourCoach(pg);
 await pg.evaluate(async({night,cor})=>{
  for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
  for(const id of ['titleScreen','dialogue','prompt',...(cor?[]:['touchControls'])]){const node=document.getElementById(id);if(node)node.style.display='none';}
  window.cApi=(await import('/js/shuttle/index.js')).getShuttle();window.cGear=(await import('/js/shared/shuttle_skins.js')).getShuttleGear();
  __hp.weather?.force('clear',true);__hp.setTime(night?.88:.4);window.hp3dTheme?.setMode(night?'night':'day');__hp.teleport(-9,102,0,.25,6);
  await cGear.getProgress();
 },{night,cor:ONLY==='cor'});
 await pg.addStyleTag({content:'.v2-origin-layer,#demoToolbar{display:none!important}'});await pg.waitForTimeout(800);
 const row=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}));metrics.runs.push({...row,phone,night,hpReadyMs:performance.now()-began});
 if(!String(row.gpu).includes('Metal'))throw Error('Metal required: '+row.gpu);return g;
}
async function close(g){await g.close();active.delete(g);}
async function shot(g,name){const file=path.join(RAW,name+'.png');await g.pg.screenshot({path:file});return file;}
async function measure(g){return g.pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,overflow:document.documentElement.scrollWidth>innerWidth,layout:[...document.querySelectorAll('#shuttle-c-dialog,.shuttle-c-bag,.shuttle-c-bag>.shuttle-c-grid')].map(node=>{const box=node.getBoundingClientRect(),css=getComputedStyle(node);return {className:node.className,width:box.width,height:box.height,border:css.borderWidth,padding:css.padding,columns:css.gridTemplateColumns,boxSizing:css.boxSizing};}),states:[...document.querySelectorAll('.shuttle-c-bag .shuttle-c-cell')].map(node=>({item:node.dataset.item,state:node.dataset.state,width:node.getBoundingClientRect().width,height:node.getBoundingClientRect().height})),targets:[...document.querySelectorAll('.shuttle-c-bag button,.shuttle-c-suggestion button')].map(node=>{const box=node.getBoundingClientRect();return {width:box.width,height:box.height};})}));}
async function probeSkin(g){
 // Run before the auxiliary caption page: opening that page throttles the
 // mobile target's RAF on this Chrome even after the caption page is closed.
 await g.pg.bringToFront();
 const row=await g.pg.evaluate(async()=>{
  __hp.teleport(-9,102,0,.25,6);cGear.setEquip('life2_cau_phuong');if(!await cApi.start(1))throw Error('QA skin probe could not start L1');const session=cApi.controller.session,world=session?.world;cApi.controller.pause();
  const skin=world?.shuttle.root.children.find(node=>node.name==='shuttle_cosmetic'),stage=document.querySelector('.shuttle-stage2d'),before={tier:__hp.tier,gpu:__hp.gpu,world:world?.stats,cosmeticAttached:!!skin,featureLights:0,swatch:!!stage&&getComputedStyle(stage).getPropertyValue('--shuttle-swatch').includes('data:image/png')};skin?.traverse(node=>{if(node.isLight)before.featureLights++;});
  const frames=[];await new Promise(resolve=>{let previous=performance.now();function frame(time){frames.push(time-previous);previous=time;if(frames.length>=45)resolve();else requestAnimationFrame(frame);}requestAnimationFrame(frame);});before.visibility=document.visibilityState;before.mobile=matchMedia('(pointer:coarse)').matches;frames.shift();frames.sort((a,b)=>a-b);before.frameMedianMs=frames[Math.floor(frames.length/2)];before.frameP95Ms=frames[Math.floor(frames.length*.95)];
  await cApi.controller.leave();before.cacheAfterLeave=(await import('/js/act3d/shuttle_skin.js')).shuttleSkinCache();return before;
 });(metrics.skinRuns??=[]).push(row);if(row.tier===0?!row.swatch:!row.cosmeticAttached||row.featureLights)throw Error('Actual registry skin hookup failed');
}
async function compose(g,name,files,labels,widths){
 const width=widths.reduce((a,b)=>a+b,0),parts=[];let left=0,height=0;
 for(let i=0;i<files.length;i++){const meta=await sharp(files[i]).metadata(),h=Math.round(meta.height*widths[i]/meta.width);height=Math.max(height,h);parts.push({input:await sharp(files[i]).resize(widths[i],h).png().toBuffer(),left,top:68});left+=widths[i];}
 const page=await g.ctx.newPage();await page.setViewportSize({width,height:68});await page.setContent('<style>body{margin:0;display:flex;background:#13263a;color:#f2f6fa;font:600 18px system-ui}div{box-sizing:border-box;padding:16px 20px}</style>'+labels.map((label,i)=>'<div style="width:'+widths[i]+'px">'+label.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</div>').join(''));
 parts.push({input:await page.screenshot(),left:0,top:0});await page.close();await sharp({create:{width,height:height+68,channels:3,background:'#0e1b2a'}}).composite(parts).jpeg({quality:92}).toFile(path.join(OWNER,name));
}
async function board(g,name,size){
 const context=await g.browser.newContext({viewport:size,deviceScaleFactor:1}),page=await context.newPage();await page.route('**/*',route=>route.request().url().startsWith('file:')?route.continue():route.abort());
 const file=path.join(ATTACH,'design/dacau2/project',name+'.dc.html');await page.goto(pathToFileURL(file).href);await page.waitForTimeout(150);
 if(name==='Modes')await page.evaluate(()=>{
  // The attachment lacks support.js. Evaluate its OWN renderVals and only
  // interpolate the original template; no replacement artwork or layout.
  const source=document.querySelector('script[type="text/x-dc"]').textContent;
  const Component=Function('DCLogic',source+';return Component;')(class {constructor(props){this.props=props;}setState(patch){Object.assign(this.state,patch);}}),component=new Component({});component.state.tab='mine';const values=component.renderVals();
  const lookup=(expression,scope)=>expression.trim()==='false'?false:expression.trim()==='true'?true:expression.trim().split('.').reduce((value,key)=>value?.[key],scope);
  const interpolate=(value,scope)=>value.replace(/\{\{\s*([^}]+?)\s*\}\}/g,(_,expression)=>{const result=lookup(expression,scope);return typeof result==='function'?'':String(result??'');});
  function expand(node,scope){
   if(node.nodeType===Node.TEXT_NODE){node.nodeValue=interpolate(node.nodeValue,scope);return;}
   if(node.nodeType!==Node.ELEMENT_NODE)return;
   if(node.localName==='sc-if'){
    const expression=node.getAttribute('value').replace(/^\{\{|\}\}$/g,'');if(!lookup(expression,scope)){node.remove();return;}
    for(const child of [...node.childNodes])expand(child,scope);node.replaceWith(...node.childNodes);return;
   }
   if(node.localName==='sc-for'){
    const list=lookup(node.getAttribute('list').replace(/^\{\{|\}\}$/g,''),scope)||[],key=node.getAttribute('as'),fragment=document.createDocumentFragment();
    for(const item of list)for(const child of [...node.childNodes]){const clone=child.cloneNode(true);fragment.append(clone);expand(clone,{...scope,[key]:item});}node.replaceWith(fragment);return;
   }
   for(const attribute of [...node.attributes]){if(attribute.name.toLowerCase().startsWith('on'))node.removeAttribute(attribute.name);else node.setAttribute(attribute.name,interpolate(attribute.value,scope));}
   for(const child of [...node.childNodes])expand(child,scope);
  }
  expand(document.querySelector('x-dc'),values);
 });
 const output=path.join(RAW,'board-'+name+'.png');await page.screenshot({path:output});
 metrics.boards.push({name,supportRuntimePresent:fs.existsSync(path.join(path.dirname(file),'support.js')),note:name==='Modes'?'Own Component.renderVals with tab=mine; read-only interpolation of original sc-if/sc-for and bindings. Missing blob/font retained.':'Original attachment file; missing runtime/blob kept visible.'});await context.close();return output;
}
async function bag(g){await g.pg.evaluate(()=>cApi.open('shuttle-opera'));await g.pg.waitForSelector('[data-header-action="shuttle-bag"],.shuttle-header-action');await g.pg.locator('.shuttle-header-action').click();await g.pg.waitForSelector('.shuttle-c-bag');await g.pg.waitForTimeout(350);}
async function result(g){
 await g.pg.evaluate(async()=>{
  const store=cApi.soloStore,{createRun}=await import('/js/shared/shuttle_sim.js');
  const prep=await store.command({action:'start',level:2,requestId:crypto.randomUUID()}),sim=createRun(2,prep),inputs=[];
  while(!sim.result().ended){const flight=sim.next();inputs.push([flight.due,0,0]);sim.press({t:flight.due,aim:0,flags:0});}
  const receipt=await store.command({action:'finish',runId:prep.runId,inputs});window.cReceipt=receipt;
  const {mountResult}=await import('/js/ui3/shuttle-ladder.js');document.querySelector('#activityOverlay')?.close();
  const host=document.createElement('div');host.id='c-result-fixture';host.className='shuttle-kit shuttle-session has-result';document.body.append(host);
  mountResult(host,receipt,{registry:cApi.registry,retry(){},back(){},how(){}});
 });await g.pg.waitForSelector('.shuttle-c-suggestion');await g.pg.waitForTimeout(500);
 metrics.staging.push('Onboarding is seeded paused (the saved Later state) so ACTGEAR arrival guards remain authoritative.');metrics.staging.push('Result: real L2 solo replay after seeded L1; actual receipt mounted through A result slot.');
}
async function gallery(g){
 await g.pg.evaluate(async()=>{
  const {SHUTTLES}=await import('/js/shared/shuttle_skins.js'),{createShuttleSkin}=await import('/js/act3d/shuttle_skin.js'),{copyC}=await import('/js/ui3/shuttle-bag.js'),{setUiText}=await import('/js/shared/ui_text.js'),T=__hp.THREE;
  window.cGalleryStats=[];const wrap=document.createElement('main');wrap.id='c-gallery';wrap.style.cssText='position:fixed;inset:0;z-index:100000;background:#102538;color:#f2f6fa;overflow:auto;display:grid;grid-template-columns:repeat(8,1fr);gap:10px;padding:20px;';document.body.append(wrap);
  for(const tier of [1,3])for(const night of [false,true])for(const item of SHUTTLES){
   const section=document.createElement('section'),heading=document.createElement('strong'),detail=document.createElement('small');setUiText(heading,copyC(item.id));detail.textContent='T'+tier+' · '+(night?'đêm':'ngày');section.append(heading,detail);heading.style.cssText='display:block;font:600 15px/20px system-ui;height:42px';detail.style.cssText='display:block;font:13px system-ui;padding:4px 0';wrap.append(section);
   const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(185,190);renderer.setClearColor(night?0x102538:0xcbdeda);const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,185/190,.01,10);camera.position.set(.4,.23,.65);camera.lookAt(0,.14,0);
   scene.add(new T.HemisphereLight(0xffffff,0x556677,night?.8:2.8));const skin=createShuttleSkin(item.id,tier);skin.root.rotation.z=-.25;skin.update({night,time:1400});scene.add(skin.root);renderer.render(scene,camera);
   const image=document.createElement('img');image.src=renderer.domElement.toDataURL('image/png');image.style.cssText='width:100%;display:block;border-radius:14px';section.append(image);cGalleryStats.push({id:item.id,tier,hpTier:__hp.tier,gpu:__hp.gpu,night,triangles:skin.triangles,texture:skin.textureSize,calls:renderer.info.render.calls,glow:!!skin.glow?.visible,sparkle:!!skin.sparkles,featureLights:skin.root.children.filter(node=>node.isLight).length});skin.dispose();renderer.dispose();renderer.forceContextLoss();
  }
 });await g.pg.setViewportSize({width:1600,height:1100});await g.pg.screenshot({path:path.join(OWNER,'8_qua_cau.jpg'),type:'jpeg',quality:92});metrics.gallery=await g.pg.evaluate(()=>cGalleryStats);await g.pg.evaluate(()=>document.getElementById('c-gallery').remove());
}
try{
 if(wanted('cor')){
  metrics.cor=[];
  const audit=async(g,label)=>{
   await g.pg.evaluate(()=>document.fonts.ready);
   const data=await g.pg.evaluate(()=>{
    const rect=node=>{const b=node.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height};};
    const rgba=text=>{const m=text.match(/[\d.]+/g)?.map(Number)||[];return [m[0]||0,m[1]||0,m[2]||0,m[3]??1];};
    const over=(a,b)=>[...a.slice(0,3).map((v,i)=>v*a[3]+b[i]*(1-a[3])),1];
    const luminance=color=>color.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
    const contrast=node=>{
     const chain=[];for(let p=node;p;p=p.parentElement)chain.unshift(rgba(getComputedStyle(p).backgroundColor));
     return Math.min(...[0,255].map(v=>{let bg=[v,v,v,1];for(const color of chain)bg=over(color,bg);const a=luminance(over(rgba(getComputedStyle(node).color),bg)),b=luminance(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);}));
    };
    const cells=[...document.querySelectorAll('.shuttle-c-cell')].map(cell=>({id:cell.dataset.item,state:cell.dataset.state,...rect(cell),states:cell.querySelector('.shuttle-c-state').children.length,scrollOverflow:cell.scrollWidth>cell.clientWidth,buttons:[...cell.querySelectorAll('button')].map(node=>({text:node.textContent,nowrap:getComputedStyle(node).whiteSpace,...rect(node)})),price:cell.querySelector('.shuttle-c-price')?rect(cell.querySelector('.shuttle-c-price')):null}));
    const text=[...document.querySelectorAll('.shuttle-c-name,.shuttle-c-price,.shuttle-c-button,.shuttle-c-equipped,.shuttle-c-locked')].filter(node=>node.checkVisibility()).map(node=>({text:node.textContent,contrast:contrast(node),...rect(node),scrollOverflow:node.scrollWidth>node.clientWidth+1}));
    return {tier:__hp.tier,gpu:__hp.gpu,dpr:devicePixelRatio,viewport:{width:innerWidth,height:innerHeight},cells,text,overflow:document.documentElement.scrollWidth>innerWidth,selected:document.querySelector('.shuttle-c-cell[data-selected=true]')?.dataset.item,tabs:[...document.querySelectorAll('.gear-tabs button')].map(node=>({text:node.textContent,pressed:node.getAttribute('aria-pressed')}))};
   });metrics.cor.push({label,...data});
   if(data.overflow||data.cells.some(cell=>cell.states!==1||cell.scrollOverflow||cell.buttons.some(b=>b.width<43.9||b.height<43.9||b.nowrap!=='nowrap'))||data.text.some(row=>row.scrollOverflow||row.contrast<4.5))throw Error('COR layout/contrast gate failed: '+label);
  };
  const pc=await game({tier:3});
  await pc.pg.evaluate(async()=>(await import('/js/phone/activities.js')).openActivity('thu-vui',{leisure:'bag'}));await pc.pg.waitForSelector('[data-category="shuttle"]');
  await pc.pg.locator('[data-category="shuttle"]').evaluate(node=>node.scrollIntoView({block:'start'}));await audit(pc,'inventory-pc');await pc.pg.screenshot({path:path.join(OWNER,'tui_do_cau_pc.jpg'),type:'jpeg',quality:94});
  await pc.pg.evaluate(async()=>{(await import('/js/ui3/activity-overlay.js')).closeActivity();__hp.teleport(-9,102,0,.25,6);await(await import('/js/ui3/shuttle-bag.js')).openShuttleBag();});
  await pc.pg.locator('.shuttle-c-cell[data-item="life2_cau_song"] button').click();
  await pc.pg.waitForTimeout(1200);metrics.destination=await pc.pg.evaluate(async()=>(await import('/js/map2/index.js')).getMapInfo().destination);
  if(metrics.destination?.id!=='gearshop:tam_bac_market'||metrics.destination?.kind!=='gearshop')throw Error('COR market directions missing');
  await pc.pg.screenshot({path:path.join(OWNER,'chi_duong_cho_sat_pc.jpg'),type:'jpeg',quality:94});
  await pc.pg.evaluate(()=>__hp.teleport(-1056,210,0,.25,6));await pc.pg.waitForSelector('.gear-panel[data-mode="shop"] [data-selected="true"]',{timeout:30000});
  await audit(pc,'arrival-shop-pc');if(metrics.cor.at(-1).selected!=='life2_cau_song')throw Error('COR arrival lost item selection');await pc.pg.screenshot({path:path.join(OWNER,'cho_sat_cau_pc.jpg'),type:'jpeg',quality:94});await close(pc);
  const phone=await game({tier:1,phone:true});await bag(phone);await audit(phone,'my-shuttles-phone');await shot(phone,'cor-my-shuttles-phone');
  await phone.pg.evaluate(async()=>{document.querySelector('.shuttle-c-close').click();(await import('/js/ui3/activity-overlay.js')).closeActivity();__hp.teleport(-1056,210,0,.25,6);(await import('/js/phone/activities.js')).openActivity('thu-vui',{leisure:'shop',shop:'tam_bac_market',item:'life2_cau_song'});});
  await phone.pg.waitForSelector('.gear-panel[data-mode="shop"] [data-selected="true"]');await audit(phone,'shop-phone');await phone.pg.screenshot({path:path.join(OWNER,'cho_sat_cau_phone.jpg'),type:'jpeg',quality:94});
  await close(phone);if(metrics.errors.length)throw Error('COR capture has JS errors');
  fs.writeFileSync(path.join(OWNER,'tom_tat.txt'),'Túi đồ giữ hàng gọn ACTGEAR1FU, thêm nhóm Cầu dùng chung trang bị.\nChợ Sắt có tab Cầu, chọn sẵn Cầu sóng xanh; nút Mua tách giá.\nMỗi ô một trạng thái; giá có chip riêng, nút không xuống dòng.\nChỉ đường tới Chợ Sắt qua helper ACTGEAR và tự mở đúng món khi tới.\nẢnh game thật: Metal, PC 1280×720 TIER3; phone 390×844 DPR3 TIER1.\nMeshy: 0 model, 0 credit.\n');
 }
 if(wanted('bag')){
  const pc=await game({tier:3,night:true});await bag(pc);const pcShot=await shot(pc,'bag-pc');metrics.bagPC=await measure(pc);const design=await board(pc,'Modes',{width:1440,height:900});await close(pc);
  const phone=await game({tier:1,phone:true});await bag(phone);const phoneShot=await shot(phone,'bag-phone');metrics.bagPhone=await measure(phone);await phone.pg.locator('.shuttle-c-bag>.shuttle-c-grid').evaluate(node=>node.scrollTop=node.scrollHeight);const phoneBottom=await shot(phone,'bag-phone-bottom');await phone.pg.evaluate(()=>document.querySelector('.shuttle-c-close').click());await phone.pg.evaluate(async()=>(await import('/js/ui3/activity-overlay.js')).closeActivity());await probeSkin(phone);await compose(phone,'so_sanh_cau_cua_toi.jpg',[design,pcShot,phoneShot,phoneBottom],['Canvas Modes gốc · Cầu của tôi','Game PC 1440 × 900 · đêm','Game 390 × 844 · ngày','Điện thoại · cuộn tới cầu 20/30 sao'],[1050,1440,390,390]);await close(phone);
 }
 if(wanted('result')||wanted('route')){
  const g=await game({tier:3,night:true,bits:{1:1}});await result(g);metrics.receipt=await g.pg.evaluate(()=>({starsBefore:cReceipt.starsBefore,starsAfter:cReceipt.starsAfter,stagesCleared:cReceipt.stagesCleared}));const resultShot=await shot(g,'result-suggestion'),design=await board(g,'Result',{width:1300,height:820});await compose(g,'so_sanh_goi_y.jpg',[design,resultShot],['Canvas Result gốc · gợi ý (a)','Game · vừa qua Chặng 1 · cầu sóng xanh mở bán'],[1300,1440]);
  await g.pg.locator('.shuttle-c-suggestion button').click();await g.pg.evaluate(()=>document.getElementById('c-result-fixture')?.remove());await g.pg.waitForTimeout(1200);metrics.destination=await g.pg.evaluate(async()=>(await import('/js/map2/index.js')).getMapInfo().destination);const routeShot=await shot(g,'route-hud');
  await g.pg.evaluate(()=>{__hp.teleport(-1056,210,0,.25,6);});try{await g.pg.waitForSelector('.gear-panel[data-mode="shop"] [data-selected="true"]',{timeout:20000});}catch(error){metrics.arrivalDebug=await g.pg.evaluate(()=>({pos:cGear.game.pState.pos,coach:cGear.game.coach?.target,mounted:cGear.game.pState.mounted,phone:cGear.game.pState.phoneOpen,activity:document.querySelector('#activityOverlay')?.open,html:document.querySelector('#activityOverlay')?.innerText}));await shot(g,'arrival-debug');throw error;}await g.pg.waitForTimeout(400);metrics.arrival=await g.pg.evaluate(()=>({selected:document.querySelector('.gear-panel [data-selected="true"]')?.dataset.item,tabs:[...document.querySelectorAll('.gear-tabs button')].map(node=>({label:node.innerText,pressed:node.getAttribute('aria-pressed')})),phone:!!document.querySelector('#phone:not([hidden])')}));const shopShot=await shot(g,'market-shop');await compose(g,'chi_duong_cho_sat.jpg',[routeShot,shopShot],['Chỉ đường · HUD và đường dẫn trên mặt đất','Đã đến Chợ Sắt · tab Cầu · chọn sẵn cầu sóng xanh'],[1440,1440]);metrics.staging.push('Arrival image: teleport to the market door for staging; real ACTGEAR proximity poll opens the sheet, no synthetic arrival event.');await close(g);
 }
 if(wanted('inventory')||wanted('gallery')||wanted('spots')){
  const g=await game({tier:3});
  if(wanted('inventory')){await g.pg.evaluate(async()=>{(await import('/js/phone/activities.js')).openActivity('thu-vui',{leisure:'bag'});});await g.pg.waitForSelector('[data-category="shuttle"]');await g.pg.locator('[data-category="shuttle"]').evaluate(node=>node.scrollIntoView({block:'start'}));await g.pg.screenshot({path:path.join(OWNER,'tui_do_cau.jpg'),type:'jpeg',quality:92});await g.pg.evaluate(async()=>{(await import('/js/ui3/activity-overlay.js')).closeActivity();});}
  if(wanted('gallery'))await gallery(g);
  if(wanted('spots')){for(const [name,x,z]of [['shuttle',-9,102],['market',-1056,210]]){await g.pg.evaluate(({x,z})=>__hp.teleport(x,z,0,.25,6),{x,z});await g.pg.waitForTimeout(500);await shot(g,'spot-t3-'+name);}await probeSkin(g);}
  await close(g);
 }
 if(wanted('spots')){
  const g=await game({tier:0});for(const [name,x,z]of [['shuttle',-9,102],['market',-1056,210]]){await g.pg.evaluate(({x,z})=>__hp.teleport(x,z,0,.25,6),{x,z});await g.pg.waitForTimeout(500);await shot(g,'spot-t0-'+name);}await probeSkin(g);await close(g);
 }
 if(ONLY==='all'){
  fs.writeFileSync(path.join(OWNER,'tom_tat.txt'),'Tám quả cầu tự vẽ, chỉ đổi diện mạo; luật chơi và thưởng giữ nguyên.\nCầu đỏ phố có sẵn; đủ 30 sao nhận cầu ánh sao, không cần cấp vật phẩm.\nCầu đẹp mở bán theo sao và chặng, chỉ tại sạp đồ chơi Chợ Sắt.\nCầu của tôi và Túi đồ dùng chung trang bị, lưu trên máy như ACTGEAR.\nChỉ đường đóng hoạt động, dẫn tới sạp và chọn sẵn quả cầu khi đến.\nMetal thật; TIER 1/3; đèn lồng chỉ sáng đêm. Meshy: 0 model, 0 credit.\n');
  const pass=[metrics.bagPC,metrics.bagPhone].every(row=>row&&!row.overflow&&row.targets.every(target=>target.width>=44&&target.height>=44))&&metrics.gallery.every(row=>row.triangles<=(row.tier===1?80:300)&&!row.featureLights&&row.glow===(row.id==='life2_cau_den_long'&&row.night))&&metrics.destination?.kind==='gearshop'&&metrics.arrival?.selected==='life2_cau_song'&&metrics.errors.length===0;
  fs.writeFileSync(path.join(OUT,'owner-gates.json'),JSON.stringify({pass,ownerFiles:fs.readdirSync(OWNER).sort()},null,2)+'\n');if(!pass)throw Error('DACAU2C owner gates failed; inspect metrics');
 }
 console.log(JSON.stringify(metrics));
}finally{
 for(const g of active)await close(g).catch(()=>{});await new Promise(resolve=>server.close(resolve));fs.writeFileSync(path.join(OUT,ONLY==='all'?'capture-metrics.json':'capture-metrics-'+ONLY.replaceAll(',','-')+'.json'),JSON.stringify(metrics,null,2)+'\n');
}
}
