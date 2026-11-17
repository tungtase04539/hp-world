// Local-only Metal capture and real running-world court probes. No asset fetches.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {PW_URL} from './pw.mjs';
import {acquireGpu,gpuChromeArgs} from './gpulock.mjs';
const ROOT=path.resolve(fileURLToPath(new URL('../../',import.meta.url)));
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.wasm':'application/wasm','.woff2':'font/woff2'};
export async function localGame({out,phone=false,tier=1,night=false,viewport=phone?{width:390,height:844}:{width:1280,height:720},dpr=phone?3:1}={}) {
 const assetSha=/export const ASSETS_SHA = '([a-f0-9]+)'/.exec(fs.readFileSync(path.join(ROOT,'js/assets.js'),'utf8'))[1],assetCache=new Map();
 const server=http.createServer((req,res)=>{try{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,''),file=path.resolve(ROOT,rel||'index.html');if(!file.startsWith(ROOT+path.sep)){res.writeHead(403);res.end();return;}
  if(!fs.existsSync(file)||!fs.statSync(file).isFile()){
   if(/^assets(?:_lite)?\/[a-zA-Z0-9_./-]+$/.test(rel)&&!rel.split('/').includes('..')){try{let data=assetCache.get(rel);if(!data){data=execFileSync('git',['show',assetSha+':'+rel],{cwd:ROOT,timeout:15000,maxBuffer:128*1024*1024,stdio:['ignore','pipe','ignore']});if(assetCache.size<12)assetCache.set(rel,data);}res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream'});res.end(data);return;}catch{}}
   res.writeHead(404);res.end();return;
  }res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);}catch{res.writeHead(400);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const release=await acquireGpu('DACAU2B T'+tier);let browser;
 try{
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling',...gpuChromeArgs()]});
  const context=await browser.newContext({viewport,isMobile:phone,hasTouch:phone,deviceScaleFactor:dpr,serviceWorkers:'block'});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return ['127.0.0.1','localhost'].includes(u.hostname)||['data:','blob:','file:'].includes(u.protocol)?r.continue():r.abort();});
  await context.addInitScript(()=>{let seed=20261116;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};localStorage.setItem('hp3d.shuttle.v2',JSON.stringify({version:2,levels:Object.fromEntries(Array.from({length:10},(_,i)=>[i+1,{bits:7,best:{}}])),free:{best:0,bestStreak:0},paidBits:{},runs:{}}));});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message);});page.on('requestfailed',r=>{if(r.url().startsWith('http://127.0.0.1:'))console.error('LOCAL_FAILED',r.url().split('/').slice(3).join('/'),r.failure()?.errorText);});page.on('console',m=>{if(m.type()==='error')console.error('CONSOLE',m.text().slice(0,500));});page.on('response',r=>{if(r.status()>=400)console.error('HTTP',r.status(),r.url().split('/').slice(3).join('/'));});
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html?qa=1&qaTier='+tier+'&quality='+(tier>=2?'full':'lite'),{waitUntil:'domcontentloaded',timeout:120000});
  const bootFailure=await page.evaluate(()=>Promise.race([import('/js/main.js').then(()=>null,e=>({message:e.message,stack:e.stack})),new Promise(r=>setTimeout(()=>r(null),2000))]));if(bootFailure){console.error('BOOT_FAILURE',JSON.stringify(bootFailure));throw Error(bootFailure.message);}
  try{await page.waitForFunction(()=>window.__hp?.teleport,null,{timeout:90000});}catch(e){fs.writeFileSync(path.join(out,'boot-debug.json'),JSON.stringify(await page.evaluate(()=>({title:document.title,body:document.body.innerText.slice(0,5000),resources:performance.getEntriesByType('resource').slice(-25).map(r=>({name:r.name.split('/').slice(3).join('/'),duration:r.duration})),html:document.documentElement.outerHTML.slice(-6000)})),null,2));await page.screenshot({path:path.join(out,'boot-debug.png')});throw e;}
  await page.evaluate(night=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();__hp.pinQuality(true);__hp.weather?.force('clear',true);__hp.setTime(night?.88:.4);},night);
  await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:120000});await page.waitForTimeout(1500);
  if(phone){const portrait=page.getByRole('button',{name:'Vẫn chơi màn hình dọc',exact:true});try{await portrait.waitFor({state:'visible',timeout:4000});await portrait.click();}catch{if(await portrait.isVisible())throw Error('portrait consent could not be clicked');}}
  const modules=execFileSync('git',['-C',ROOT,'diff','f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43','--name-only'],{encoding:'utf8',timeout:20000}).trim().split('\n').filter(f=>f.startsWith('js/')&&f.endsWith('.js'));
  const imports=await page.evaluate(async modules=>{const results=[];for(const file of modules){await import('/'+file);results.push(file);}return results;},modules);
  fs.writeFileSync(path.join(out,'browser-imports-'+(phone?'phone':'pc')+'.json'),JSON.stringify({viewport,dpr,tier,imports},null,2)+'\n');
  return {page,context,browser,errors,port:server.address().port,async close(){try{await browser.close();}finally{release();await new Promise(r=>server.close(r));}}};
 }catch(e){try{await browser?.close();}finally{release();await new Promise(r=>server.close(r));}throw e;}
}
export async function runCourtMeasurement({out,measure}) {
 const g=await localGame({out,tier:1});
 try{
  const runtime=await g.page.evaluate(async()=>{
   const hp=__hp,{trunkNear}=await import('/js/trees.js');
   const near=(x,z)=>Math.hypot(x+9,z-102)<100||Math.hypot(x+205,z-190)<80;
   return {colliders:hp.world.colliders.filter(c=>near(c.x,c.z)).map(c=>({...c,tree:trunkNear(c.x,c.z,.1)})),beds:hp.world.flowerbeds.stats.beds.filter(c=>near(c.x,c.z)),masses:(hp.world.lmMasses||[]).filter(m=>m.ring.some(([x,z])=>near(x,z))).map(m=>m.ring)};
  });
  fs.writeFileSync(path.join(out,'court-runtime.json'),JSON.stringify(runtime,null,2)+'\n');
  const result=await measure({runtime,probe:async c=>g.page.evaluate(async c=>{
   const hp=__hp,world=hp.world,a=c.yaw*Math.PI/180,co=Math.cos(a),si=Math.sin(a),point=(x,z)=>[c.x+co*x+si*z,c.z-si*x+co*z];
   let min=Infinity,max=-Infinity,samples=0;
   for(let x=-6;x<=6;x+=.5)for(let z=-3.5;z<=3.5;z+=.5){const [wx,wz]=point(x,z),h=world.surfaceY(wx,wz,2);samples++;min=Math.min(min,h);max=Math.max(max,h);if(h<=.32||hp.footprints.blocked(wx,wz)||!world.isFree(wx,wz,.45))return {ok:false,reasons:['surface_collision']};}
   if(max-min>.15)return {ok:false,reasons:['surface_height']};
   // Drive the actual on-foot controller, not a duplicate collision solver.
   const corners=[[-6,-3.5],[6,-3.5],[6,3.5],[-6,3.5]],edges=[[0,1],[1,2],[2,3],[3,0],[0,2],[1,3]],walks=[];
   for(const [ai,bi]of edges){const from=point(...corners[ai]),to=point(...corners[bi]),dx=to[0]-from[0],dz=to[1]-from[1],expected=Math.hypot(dx,dz),yaw=Math.atan2(-dx,-dz);
    hp.input.forward=0;hp.teleport(from[0],from[1],yaw,.3,12);await new Promise(r=>requestAnimationFrame(r));const began=performance.now();hp.input.forward=1;hp.input.right=0;hp.input.run=false;
    let reached=0;try{while(performance.now()-began<expected/3*1000+5000){await new Promise(r=>requestAnimationFrame(r));const p=hp.pState.pos;reached=((p.x-from[0])*dx+(p.z-from[1])*dz)/(expected*expected);if(reached>=1)break;}}finally{hp.input.forward=0;}
    walks.push(Math.round(Math.min(1,reached)*10000)/10000);if(reached<.9)return {ok:false,reasons:['walk_edge_diagonal'],walks};
   }
   return {ok:true,samples,heightRange:Math.round((max-min)*1000000)/1000000,walks};
  },c)});
  const gpu=await g.page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}));
  fs.writeFileSync(path.join(out,'court-gpu.json'),JSON.stringify({gpu,errors:g.errors},null,2)+'\n');
  return {...result,runtime};
 }finally{await g.close();}
}

const readJson=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const jpeg=async(page,file)=>page.screenshot({path:file,type:'jpeg',quality:92});
async function caption(page,title,sub='') {
 await page.evaluate(({title,sub})=>{document.querySelector('[data-b-caption]')?.remove();const box=document.createElement('div');box.dataset.bCaption='true';Object.assign(box.style,{position:'fixed',left:'20px',right:'20px',bottom:'18px',zIndex:'10000',padding:'12px 18px',borderRadius:'14px',background:'#102638ed',color:'#f2f6fa',font:'600 16px "Be Vietnam Pro",sans-serif',pointerEvents:'none'});const h=document.createElement('strong'),p=document.createElement('div');h.textContent=title;p.textContent=sub;p.style.cssText='font-size:13px;color:#b4c9d8;margin-top:4px';box.append(h,p);document.body.append(box);},{title,sub});
}
async function composite(context,file,tiles,{width=1440,height=980,title='DACAU2B',columns=2}={}) {
 const page=await context.newPage();try{await page.setViewportSize({width,height});await page.setContent('<html lang="vi"><body style="margin:0;background:#08121d;color:#f2f6fa;font:16px system-ui"><h1 style="font-size:24px;margin:20px 24px"></h1><main style="display:grid;gap:16px;padding:0 24px 24px"></main></body></html>');
 await page.evaluate(({title,tiles,columns,height})=>{const viewport=document.createElement('meta');viewport.name='viewport';viewport.content='width=device-width,initial-scale=1';document.head.append(viewport);document.querySelector('h1').textContent=title;const main=document.querySelector('main');main.style.gridTemplateColumns=`repeat(${columns},minmax(0,1fr))`;for(const t of tiles){const card=document.createElement('article'),label=document.createElement('p'),img=document.createElement('img');card.style.cssText='margin:0;min-width:0;overflow:hidden;background:#142b3e;border-radius:16px';label.textContent=t.label;label.style.cssText='margin:12px 16px;font-size:15px;font-weight:600';img.src=t.data;img.style.cssText=`display:block;object-fit:contain;width:100%;height:${Math.floor((height-104)/Math.ceil(tiles.length/columns))-52}px`;card.append(label,img);main.append(card);}},{title,tiles:tiles.map(t=>({label:t.label,data:'data:image/jpeg;base64,'+fs.readFileSync(t.file).toString('base64')})),columns,height});await page.waitForFunction(()=>[...document.images].every(i=>i.complete));await jpeg(page,file);
 }finally{await page.close();}
}
async function netFrame(page,out,name) {
 await page.waitForTimeout(800);
 // Exercise the existing location notification while the game is present.
 await page.evaluate(async()=>{const {toast}=await import('/js/ui.js');toast(document.querySelector('.u3-pc-location')?.textContent||'',30000,{icon:'pin'});});
 const layout=await page.evaluate(async()=>{
  const {Vector3}=await import('three'),{getShuttle}=await import('/js/shuttle/index.js');
  const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};},visible=e=>{const s=getComputedStyle(e);return !e.hidden&&s.display!=='none'&&s.visibility!=='hidden'&&e.getBoundingClientRect().width>0;};
  const ui=Object.fromEntries(['meta','score','menu','hint','aim-name','timing'].map(k=>{const e=document.querySelector('.shuttle-net-'+k);return [k,{...rect(e),visible:visible(e)}];}));
  const chip=document.querySelector('.u3-pc-location'),toast=document.getElementById('toast'),c=__hp.camera;
  const group=getShuttle().controller.context.scene.getObjectByName('shuttle_temporary_net');group.updateWorldMatrix(true,false);
  const posts=[-5.1875,5.1875].flatMap(x=>[0,1.65].map(y=>{const v=new Vector3(x,y,0).applyMatrix4(group.matrixWorld).project(c);return {x:(v.x*.5+.5)*innerWidth,y:(-.5*v.y+.5)*innerHeight};}));
  return {viewport:{w:innerWidth,h:innerHeight,dpr:devicePixelRatio},gpu:__hp.gpu,tier:__hp.tier,camera:{position:c.position.toArray(),fov:c.fov,quaternion:c.quaternion.toArray()},posts,ui,locationVisible:visible(chip),locationToastVisible:visible(toast),clock:document.getElementById('clock')?.textContent,outsideHUD:[...document.querySelectorAll('#hud-wallet,#hud-map,#quest')].map(e=>({id:e.id,...rect(e),visible:visible(e)}))};
 });
 if(layout.locationVisible||layout.locationToastVisible)throw Error('Location chip covers net UI: '+name);
 if(layout.posts.some(p=>p.x<8||p.x>layout.viewport.w-8||p.y<0||p.y>layout.viewport.h))throw Error('Net posts clipped: '+name);
 await page.screenshot({path:path.join(out,name+'.png')});await jpeg(page,path.join(out,name+'.jpg'));return {name,...layout};
}
async function artboard(context,{attach,name,out,tab,background}) {
 const source=fs.readFileSync(path.join(attach,'design/dacau2/project/'+name+'.dc.html'),'utf8'),script=/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/.exec(source)?.[1],body=/<x-dc>([\s\S]*?)<\/x-dc>/.exec(source)?.[1];
 if(!script||!body)throw Error('missing attached artboard '+name);
 const page=await context.newPage();try{await page.setViewportSize(name==='Net-Phone'?{width:390,height:844}:{width:1440,height:900});await page.setContent('<html lang="vi"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body></body></html>');
 await page.evaluate(({script,body,tab,background})=>{
  class DCLogic{constructor(p){this.props=p;}setState(next){this.state={...this.state,...next};}}
  const Component=new Function('DCLogic',script+';return Component;')(DCLogic),component=new Component({});if(tab)component.state.tab=tab;const vals=component.renderVals();
  const doc=new DOMParser().parseFromString(body,'text/html'),get=(expr,scope)=>{const path=expr.replace(/\s/g,'').split('.');let value=scope;for(const k of path)value=value?.[k];return value;},replace=(value,scope)=>value.replace(/{{\s*([^{}]+)\s*}}/g,(_,expr)=>{const v=get(expr,scope);return typeof v==='function'||v===undefined?'':String(v);});
  function expand(node,scope){if(node.nodeType===3){node.textContent=replace(node.textContent,scope);return;}if(node.nodeType!==1)return;
   if(node.tagName==='SC-FOR'){const expr=/{{\s*(.*?)\s*}}/.exec(node.getAttribute('list')||'')?.[1],rows=get(expr||'',scope)||[],as=node.getAttribute('as');for(const row of rows){const fragment=document.createElement('div');fragment.innerHTML=node.innerHTML;for(const child of [...fragment.childNodes]){expand(child,{...scope,[as]:row});node.before(child);}}node.remove();return;}
   if(node.tagName==='SC-IF'){const expr=/{{\s*(.*?)\s*}}/.exec(node.getAttribute('value')||'')?.[1];if(!get(expr||'',scope)){node.remove();return;}}
   for(const a of [...node.attributes]){if(/^on/i.test(a.name))node.removeAttribute(a.name);else node.setAttribute(a.name,replace(a.value,scope));}
   if(node.tagName==='IMG'&&node.getAttribute('src')?.startsWith('/_blob/'))node.src=background;
   if(node.tagName==='LINK'||node.tagName==='SCRIPT')node.remove();else for(const child of [...node.childNodes])expand(child,scope);
  }
  for(const child of [...doc.body.childNodes])expand(child,vals);document.body.innerHTML=doc.body.innerHTML;const style=document.createElement('style');style.textContent='body{margin:0}sc-if,helmet{display:contents}';document.head.append(style);
 },{script,body,tab,background:'data:image/jpeg;base64,'+fs.readFileSync(background).toString('base64')});await page.waitForFunction(()=>[...document.images].every(i=>i.complete));await jpeg(page,out);
 }finally{await page.close();}
}
export async function authorityFixture() {
 const {createDb}=await import('../../server/src/db/db.js'),{migrate}=await import('../../server/src/db/migrate.js'),{createShuttle}=await import('../../server/src/game/shuttle2.js'),{extend}=await import('../../server/src/game/shuttle2_ext_b.js'),{createShuttleDuo}=await import('../../server/src/social/shuttle_duo.js'),{SHUTTLE_COURT}=await import('../../js/shared/shuttle_court.js'),{CAPS}=await import('../../js/shared/protocol.js'),{decodeS2C}=await import('../../js/shared/codec.js');
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);let clock=Date.UTC(2026,10,16,12),netId=1;const sessions=new Map(),events=[],pages=new Map();
 for(let i=0;i<2;i++){const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;for(let l=1;l<=9;l++)await db.query('INSERT INTO shuttle_progress(account_id,level,bits) VALUES($1,$2,7)',[id,l]);sessions.set(id,{accountId:id,entity:{...SHUTTLE_COURT,netId:netId++,mode:0},caps:CAPS.SHUTTLE2,conn:{},state:'active',channel:1,ageBand:'18+',trust:{level:2}});}
 const players=[...sessions.values()],shuttle=createShuttle({db,now:()=>clock,position:id=>sessions.get(id).entity});extend(shuttle,{db,nowMs:()=>clock});
 const services=new Map([['shuttle',shuttle],['sessions',{byNetId:n=>players.find(s=>s.entity.netId===n)}],['quest3Authority',{context:async()=>({canPlay:true,dailyLimitReached:false})}]]),app={db,has:k=>services.has(k),get:k=>services.get(k),nowMs:()=>clock},social={sessionOf:id=>sessions.get(id),blocked:()=>false,send:(s,b)=>events.push({id:s.accountId,...decodeS2C(b)}),sessionsNear(){}};
 const duo=createShuttleDuo({app,social,now:()=>clock,seed:()=>177});
 async function syncPlayers(){
  if(pages.size!==2)return;
  const snapshots=await Promise.all(players.map(async s=>{const p=pages.get(s.accountId),body=await p.evaluate(async()=>{const ctx=bApi.controller.context,{pose}=await import('/js/gamehooks.js'),p=pose(ctx)||ctx.pState.pos;return {x:p.x,z:p.z,y:p.y??ctx.pState.pos.y,yaw:p.yaw??ctx.pState.yaw,spd:0,state:0};});Object.assign(s.entity,body);return {netId:s.entity.netId,body};}));
  for(const [id,p]of pages)await p.evaluate(({snapshots,self})=>{for(const s of snapshots)if(s.netId!==self)bQaRemote.enter(s.netId,s.body,undefined,performance.now());},{snapshots,self:sessions.get(id).entity.netId});
 }
 async function drain(){while(events.length){const e=events.shift(),p=pages.get(e.id);if(p)await p.evaluate(e=>{if(e.type===90)window.bQaRemote?.shuttleFlight(e.args[2],e.args[4]&7);window.bApi.duo.receive(e);},{type:e.type,args:Array.from(e.args)});}await syncPlayers();}
 async function bind(page,index){const s=players[index];pages.set(s.accountId,page);await page.exposeFunction('__bCommand',body=>(async()=>{const r=await shuttle.command(s.accountId,{requestId:crypto.randomUUID(),...body});if(r.ok&&body.action==='start'&&[9,10].includes(Number(body.level))){const seed=Number(body.level)===9?16:42;await db.query('UPDATE shuttle_runs SET seed=$2 WHERE run_id=$1',[r.runId,seed]);r.seed=seed;}return r;})().catch(e=>({ok:false,error:e.code||e.message})));
  await page.exposeFunction('__bSend',async(kind,target=0,arg=0)=>{if(kind==='KICK'){const m=duo.byAccount.get(s.accountId);if(m?.flight)clock=m.flight.sentAt+arg;}const fn={INVITE:'invite',ANSWER:'answer',KICK:'kick',QUICK:'quick'}[kind],code=await duo[fn](s,{target,arg});await drain();return {ok:code===0,code};});
  await page.evaluate(async({netId,other,otherId})=>{const {getShuttle}=await import('/js/shuttle/index.js'),{createRemoteAvatars}=await import('/js/net/remote_avatars.js'),{on}=await import('/js/gamehooks.js');window.bApi=getShuttle();bApi.command=window.__bCommand;bApi.getProgress=()=>bApi.command({action:'state'});const ctx=bApi.controller.context;window.bQaRemote=createRemoteAvatars({scene:ctx.scene,world:ctx.world,camera:ctx.camera,tier:ctx.tier});bQaRemote.self(netId);bQaRemote.names([{netId:otherId,name:other}]);on('frame',dt=>bQaRemote.frame(dt,performance.now(),ctx.camera.position));ctx.net={...ctx.net,online:false,ra:()=>bQaRemote,social:{...ctx.net?.social,myNetId:()=>netId,nameOf:id=>id===netId?'Bạn':other,http:{friends:async()=>({friends:[{fno:1,displayName:other,online:true}]})}}};bApi.duo.send=window.__bSend;bApi.duo.rtt=48;},{netId:s.entity.netId,otherId:players[1-index].entity.netId,other:index===0?'An':'Tùng'});
 }
 return {db,players,duo,shuttle,bind,drain,advance:ms=>clock+=ms,get clock(){return clock;},set clock(v){clock=v;}};
}
export async function stagedRun(page,level) {
 return page.evaluate(async level=>{const api=bApi;api.controller.session?.destroy();const {SHUTTLE_COURT}=await import('/js/shared/shuttle_court.js');__hp.aerialOff();__hp.teleport(SHUTTLE_COURT.x,SHUTTLE_COURT.z,0,.3,12);await api.start(level);const s=api.controller.session;__hp.player.group.visible=true;if(!s?.run)throw Error('net session did not start: '+JSON.stringify(await api.command({action:'start',level,requestId:crypto.randomUUID()})));cancelAnimationFrame(s.raf);s.modal?.remove();s.modal=null;let guard=0;
  let visual=0;const advanceVisual=through=>{const f=s.run.next();while(visual<through){visual=Math.min(through,visual+50);s.world?.update(f,s.run.result(),visual,5);}};
  while(s.run.result().score[1]<3&&guard++<20){const f=s.run.next(),through=f.due+f.windows.ok+1;advanceVisual(through);s.run.tick(through);}
  while(s.run.result().score[0]<5&&!s.run.result().ended&&guard++<200){const f=s.run.next(),row=[f.due,5,f.raised?0:1];advanceVisual(f.due);s.inputs.push(row);s.run.press({t:row[0],aim:row[1],flags:row[2]});}
  const f=s.run.next();if(!f)throw Error('staging ended');if(!f.raised){const row=[f.due,5,1];advanceVisual(f.due);s.inputs.push(row);s.run.press({t:row[0],aim:5,flags:1});}
  const next=s.run.next(),t=next.at+Math.round(next.T*.76);advanceVisual(t);s.clock={at:()=>t,remaining:()=>0,pause(){},resume(){},paused:true};s.phase='pause';s.aim=5;s.world?.setAiming?.(true);s.root.querySelector('[data-aim="5"]')?.click();s.frame();return {score:s.run.result().score,flight:s.run.next(),inputs:s.inputs};
 },level);
}
export async function captureOwner({out,attach}) {
 const owner=path.join(out,'owner');fs.mkdirSync(owner,{recursive:true});const evidence={court:readJson(path.join(out,'court-measurement.json')),captures:[],notes:['Phone is a separate mobile context at 390x844 DPR3; PC is 1280x720 DPR1. Day is frozen at 10:00.','Attached Design canvas has no support.js or _blob payload; preview bindings are evaluated locally and only the missing blurred background is substituted with this job\'s game capture.','QA locks the stored L9/L10 seeds to 16/42. Photo staging feeds the real seeded simulator and freezes its visual clock; no production winner or score input exists.']};
 const fixture=await authorityFixture();let g;
 try{
  g=await localGame({out,tier:2});await fixture.bind(g.page,0);
  await g.page.evaluate(async()=>{const {createNetWorld}=await import('/js/act3d/shuttle_net.js'),{SHUTTLE_COURT}=await import('/js/shared/shuttle_court.js');window.bCourtWorld=createNetWorld(bApi.controller.context,{level:10,tier:2});const hp=__hp,T=hp.THREE,root=new T.Group();root.name='b_qa_clearance';hp.scene.add(root);const ground=hp.world.groundHeightNoDeck(SHUTTLE_COURT.x,SHUTTLE_COURT.z)+.02,mat=new T.MeshBasicMaterial({color:0x3dd6c6,transparent:true,opacity:.22,side:T.DoubleSide,depthTest:false,depthWrite:false}),rect=new T.Mesh(new T.PlaneGeometry(12,7).rotateX(-Math.PI/2),mat);rect.position.set(SHUTTLE_COURT.x,ground,SHUTTLE_COURT.z);rect.renderOrder=20;rect.rotation.y=SHUTTLE_COURT.yaw*Math.PI/180;root.add(rect);for(const [x,z,r]of [[-9,102,4],[-23.49,107.5,1.5],[-15,111,1.5]]){const disc=new T.Mesh(new T.CircleGeometry(r,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xef6a70,transparent:true,opacity:.3,depthWrite:false,depthTest:false}));disc.position.set(x,ground+.01,z);disc.renderOrder=20;root.add(disc);}hp.player.group.visible=false;hp.aerial(-9,106,22);document.body.classList.add('shuttle-playing');});
  await caption(g.page,'B1 · Chọn sân trong vườn hoa Nhà hát','(−7; 110,5), xoay 15° · vùng xanh 12×7 m · sân trắng 10×5 m · đỏ: vùng loại trừ');await g.page.waitForTimeout(1200);await jpeg(g.page,path.join(owner,'san_vi_tri_B1.jpg'));
  await g.page.evaluate(()=>{__hp.scene.getObjectByName('b_qa_clearance').visible=false;__hp.aerialOff();__hp.teleport(-7,121,0,.45,14);for(const p of bCourtWorld.people){p.rig.group.visible=false;const T=__hp.THREE,m=new T.Mesh(new T.BoxGeometry(.6,1.7,.5),new T.MeshStandardMaterial({color:p.shirt}));m.position.set(p.x,.85,p.z);bCourtWorld.group.add(m);}bCourtWorld.group.children.find(n=>n.isMesh&&n.material?.map)?.material.color.setHex(0xcddce1);});await caption(g.page,'B2 · Khối sân tạm, không xây mới công trình','10×5 m · lưới cao 1,5 m · người chơi và bạn đôi ở hai phía');await g.page.waitForTimeout(900);await jpeg(g.page,path.join(owner,'san_khoi_B2.jpg'));
  await g.page.evaluate(()=>{bCourtWorld.destroy();__hp.scene.getObjectByName('b_qa_clearance').removeFromParent();document.querySelector('[data-b-caption]')?.remove();});
  const staged=await stagedRun(g.page,10);evidence.captures.push({name:'L10',...staged});await g.page.waitForTimeout(1200);
  await g.page.evaluate(()=>__hp.setTime(10/24));evidence.captures.push(await netFrame(g.page,out,'pc-day'));await jpeg(g.page,path.join(out,'court-final-day.jpg'));
  await g.page.evaluate(()=>__hp.setTime(22/24));evidence.captures.push(await netFrame(g.page,out,'pc-night'));await jpeg(g.page,path.join(out,'court-final-night.jpg'));await jpeg(g.page,path.join(owner,'san_luoi_pc_dem.jpg'));
  await composite(g.context,path.join(owner,'san_chi_tiet_B3.jpg'),[{label:'B3 · 10:00 · sân tạm khi chơi',file:path.join(out,'pc-day.jpg')},{label:'B3 · 22:00 · lưới, vạch sân và vòng bổ',file:path.join(out,'pc-night.jpg')}],{title:'Sân lưới vườn hoa · chi tiết ngày và đêm',height:640});
  await g.page.evaluate(()=>{bApi.controller.session.destroy();bApi.open();});await g.page.waitForTimeout(400);
  for(const tab of ['daily','duo']){await g.page.evaluate(tab=>{const tabs=bApi.registry.tabs(),nav=document.querySelector('.shuttle-tabs');nav.children[tabs.findIndex(t=>t.id===tab)].click();},tab);await g.page.waitForTimeout(500);await jpeg(g.page,path.join(out,'mode-'+tab+'.jpg'));await artboard(g.context,{attach,name:'Modes',tab:tab==='daily'?'today':'duo',out:path.join(out,'design-'+tab+'.jpg'),background:path.join(out,'court-final-night.jpg')});}
  await composite(g.context,path.join(owner,'so_sanh_hom_nay_choi_doi.jpg'),[{label:'Thiết kế · Hôm nay',file:path.join(out,'design-daily.jpg')},{label:'Game · thử thách máy chủ',file:path.join(out,'mode-daily.jpg')},{label:'Thiết kế · Chơi đôi',file:path.join(out,'design-duo.jpg')},{label:'Game · hai chế độ, câu nhanh, chip mạng',file:path.join(out,'mode-duo.jpg')}],{title:'Hôm nay và Chơi đôi · thiết kế và game',height:1100});
  // A second independent browser tab is a real second local client. Its transport
  // is the production Node authority, with no account token or external server.
  const second=await g.context.newPage();second.on('pageerror',e=>{g.errors.push('second client: '+e.message);console.error('SECOND_PAGEERROR',e.message);});await second.goto('http://127.0.0.1:'+g.port+'/index.html?qa=1&qaTier=2&quality=full',{waitUntil:'domcontentloaded',timeout:120000});await second.waitForFunction(()=>window.__hp?.teleport,null,{timeout:90000});await second.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();__hp.pinQuality(true);__hp.setTime(.88);});await second.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:120000});await fixture.bind(second,1);const clients=[g.page,second];const {packKick}=await import('../../js/shared/shuttle_duo.js');
  for(const mode of ['rally','net']){
   for(const s of fixture.players)Object.assign(s.entity,mode==='rally'?{x:-9,z:102}:readJson(path.join(out,'court-measurement.json')).winner);
   for(const page of clients)await page.evaluate(async mode=>{const {closeActivity}=await import('/js/ui3/activity-overlay.js');closeActivity();__hp.aerialOff();__hp.teleport(mode==='rally'?-9:-7,mode==='rally'?102:110.5,0,.3,12);},mode);
   const [a,b]=fixture.players;fixture.advance(3000);await fixture.duo.invite(a,{target:b.entity.netId,arg:mode==='net'?1:0});await fixture.drain();const inv=[...fixture.duo.invites.values()][0];await fixture.duo.answer(b,{target:inv.handle,arg:1});await fixture.drain();const m=fixture.duo.byAccount.get(a.accountId);
   for(let i=0;i<(mode==='rally'?20:8);i++){let f=m.flight;if(mode==='net'&&i<8){const winner=i<5?0:1;if(f.to===winner){fixture.clock=f.sentAt+f.Tdisplay;await fixture.duo.kick(fixture.players[f.to],packKick({seq:f.seq,kind:0,grade:3,aim:5,dtLocal:f.Tdisplay}));await fixture.drain();f=m.flight;}fixture.clock=f.deadline+1;await fixture.duo.tick();}else{fixture.clock=f.sentAt+f.Tdisplay;await fixture.duo.kick(fixture.players[f.to],packKick({seq:f.seq,kind:0,grade:3,aim:5,dtLocal:f.Tdisplay}));}await fixture.drain();}
   fixture.advance(2100);await fixture.duo.quick(a,{target:m.handle,arg:1});await fixture.drain();await Promise.all(clients.map(p=>p.waitForTimeout(700)));await fixture.drain();await Promise.all(clients.map(p=>p.waitForTimeout(150)));for(const [i,p]of clients.entries()){await p.bringToFront();await p.waitForTimeout(250);const state=await p.evaluate(()=>{const s=bApi.duo.session;return {text:s.root.querySelector('.shuttle-net-score')?.textContent,phase:s.phase,score:s.score,match:s.match};});if(mode==='net'&&!/5|3/.test(state.text))throw Error('duo score failed to render: '+JSON.stringify({server:{handle:m.handle,score:m.score,mode:m.mode,ended:m.ended},client:state}));await jpeg(p,path.join(out,'duo-'+mode+'-'+i+'.jpg'));}evidence.captures.push({name:'duo '+mode,acceptedKicks:m.acceptedKicks,score:[...m.score],rally:m.rally});await fixture.duo.answer(a,{target:m.handle,arg:2});await fixture.drain();for(const p of clients)await p.evaluate(()=>bApi.controller.session?.destroy());
  }
  await composite(g.context,path.join(owner,'choi_doi.jpg'),['rally','net'].flatMap(mode=>[0,1].map(i=>({label:(mode==='rally'?'Chuyền đôi · mốc 20':'Đấu lưới · điểm máy chủ')+' · máy '+(i+1)+(i===1?' · nhận “Đẹp lắm!”':''),file:path.join(out,'duo-'+mode+'-'+i+'.jpg')}))),{title:'Hai máy cục bộ · máy chủ xử lý điểm và câu nhanh',height:1100});await second.close();
  evidence.gpu=await g.page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}));const pcErrors=[...g.errors];await g.close();g=null;
  g=await localGame({out,phone:true,tier:1,night:true});await fixture.bind(g.page,0);
  const phoneState=await stagedRun(g.page,9);evidence.captures.push({name:'L9 phone',...phoneState});await g.page.waitForTimeout(1200);
  await g.page.evaluate(()=>__hp.setTime(10/24));evidence.captures.push(await netFrame(g.page,out,'phone-day'));
  await g.page.evaluate(()=>__hp.setTime(22/24));evidence.captures.push(await netFrame(g.page,out,'phone-night'));
  await artboard(g.context,{attach,name:'Net-Phone',out:path.join(out,'phone-design.jpg'),background:path.join(out,'phone-night.jpg')});
  await composite(g.context,path.join(owner,'so_sanh_san_luoi_dt_dem.jpg'),[{label:'Thiết kế được duyệt · AB5 Net-Phone',file:path.join(out,'phone-design.jpg')},{label:'Game · 390×844 DPR3 · Metal · 22:00',file:path.join(out,'phone-night.jpg')}],{title:'Sân lưới điện thoại · thiết kế và game',width:860,height:980});
  await composite(g.context,path.join(owner,'so_sanh_san_luoi_ngay_dem.jpg'),['phone-day','phone-night','pc-day','pc-night'].map(name=>({label:name.includes('phone')?'Điện thoại 390×844 DPR3 · '+(name.endsWith('day')?'10:00':'22:00'):'PC 1280×720 · '+(name.endsWith('day')?'10:00':'22:00'),file:path.join(out,name+'.jpg')})),{title:'Bốn khung kiểm tra chip địa điểm và HUD sân lưới',width:1440,height:1400});
  await composite(g.context,path.join(owner,'so_sanh_san_luoi_pc.jpg'),[{label:'AB5 · vị trí bảng điểm và cảnh sân',file:path.join(out,'phone-design.jpg')},{label:'PC 1280×720 · 10:00 · Metal',file:path.join(out,'pc-day.jpg')},{label:'PC 1280×720 · 22:00 · Metal',file:path.join(out,'pc-night.jpg')}],{title:'Đối chiếu bố cục sân lưới trên PC',width:1800,height:900,columns:3});
  evidence.phoneGpu=await g.page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}));evidence.errors=[...pcErrors,...g.errors];fs.writeFileSync(path.join(out,'owner-evidence.json'),JSON.stringify(evidence,null,2)+'\n');
  fs.writeFileSync(path.join(owner,'tom_tat.txt'),'Sân trong vườn hoa: (−7; 110,5), xoay 15°, đủ vùng trống 12×7 m và không đè vòng phố.\nBậc 9 gặp chị Mỹ tới 7; bậc 10 chơi đôi với anh Tùng tới 11.\nHôm nay: 12 mẫu, 3 lượt, lần đầu đạt nhận 1.500 đ và 10 XP.\nChuyền đôi: 500 đ ở 30 chạm thật, một lần mỗi ngày.\nĐấu lưới: 600/300 đ; ít nhất 11 điểm và 90 giây; 3 ván/ngày, 2 ván/cặp.\nMọi thưởng lặp dùng chung trần 4.000 đ/ngày Việt Nam; không có trò chuyện tự do.\nCần chủ dự án duyệt 3 ảnh sân trước khi phát hành.\n');console.log('OWNER_PACKAGE',owner,JSON.stringify({gpu:evidence.gpu,errors:evidence.errors}));
  if(evidence.errors.length)throw Error('Owner capture has '+evidence.errors.length+' page errors; see owner-evidence.json');
 }finally{try{await g?.close();}finally{await fixture.db.close();}}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
 const argv=process.argv.slice(2),get=(key,fallback)=>argv.includes(key)?argv[argv.indexOf(key)+1]:fallback,out=path.resolve(get('--out','/Users/macstudio/hp-world-work/jobs-out/DACAU2B')),attach=get('--attach',process.env.MAC_ATTACH_DIR);
 if(!attach)throw Error('MAC_ATTACH_DIR or --attach is required');await captureOwner({out,attach});
}
