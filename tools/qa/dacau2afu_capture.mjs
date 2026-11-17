// Native GPU proof; no world HUD is hidden by the harness. All HTTP is local.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {acquireGpu,gpuChromeArgs} from './gpulock.mjs';
import {PW_URL} from './pw.mjs';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const args=process.argv.slice(2),opt=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const OUT=path.resolve(opt('--out','/Users/macstudio/hp-world-work/jobs-out/DACAU2AFUF'));
const probe=args.includes('--probe'),owner=OUT;
fs.mkdirSync(owner,{recursive:true});
const temp=path.join(OUT,'tmp');fs.mkdirSync(temp,{recursive:true});process.env.TMPDIR=temp;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 try{const relative=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/,''),file=path.resolve(ROOT,relative||'index.html');
  if(!file.startsWith(ROOT)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
 }catch{res.writeHead(400);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port,metrics={origin,runs:[],errors:[]};
let browser,release;
try{
 release=await acquireGpu('DACAU2AFU HUD owner',20*60*1000);
 const {chromium}=await import(PW_URL);
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding',...gpuChromeArgs()]});
 const scenarios=probe?[{name:'probe',width:1280,height:720,night:true,level:6}]:[
  {name:'play-pc-night-1280',width:1280,height:720,night:true,level:6},
  {name:'play-pc-night-1440',width:1440,height:900,night:true,level:7},
  {name:'play-phone-day',width:390,height:844,phone:true,level:2},
  {name:'play-phone-night',width:390,height:844,phone:true,night:true,level:7}
 ];
 for(const scenario of scenarios){
  console.log('BOOT '+scenario.name);
  const context=await browser.newContext({viewport:{width:scenario.width,height:scenario.height},isMobile:!!scenario.phone,hasTouch:!!scenario.phone,deviceScaleFactor:scenario.phone?3:1,serviceWorkers:'block'});
  await context.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===origin||['data:','blob:'].includes(u.protocol)?route.continue():route.abort('blockedbyclient');});
  await context.addInitScript(({night})=>{
   localStorage.setItem('hp3d.ui3.theme',night?'night':'day');
   localStorage.setItem('hp3d.shuttle.v2',JSON.stringify({version:2,levels:Object.fromEntries([1,2,3,4,5,6].map(level=>[level,{bits:7,best:{}}])),free:{best:0,bestStreak:0},paidBits:{},runs:{}}));
   let seed=20261117;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  },scenario);
  const page=await context.newPage(),run={...scenario,errors:[]};metrics.runs.push(run);
  page.on('pageerror',error=>run.errors.push(error.message));
  page.on('console',message=>{if(message.type()==='warning'&&message.text().includes('[hp hooks]'))run.errors.push(message.text());});
  await page.goto(origin+'/index.html?quality=full&qa=1&qaTier=3',{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__hp?.teleport,null,{timeout:180000});console.log('READY '+scenario.name);
  await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog.demo-dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();__hp.pinQuality(true);});
  await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:120000});
  if(scenario.phone)await page.locator('#rotateDismiss').click({timeout:5000}).catch(()=>{});
  await page.evaluate(async({night})=>{
   window.shuttleOwner=(await import('/js/shuttle/index.js')).getShuttle();
   __hp.weather.force('clear',true);__hp.setTime(night?.88:.4);window.hp3dTheme?.setMode(night?'night':'day');__hp.teleport(-9,102,0,.25,6);
  },scenario);
  await page.waitForTimeout(1000);
  run.before=await page.evaluate(()=>{const worldLabels=[];__hp.scene.traverse(o=>{if(o.userData.worldLabel&&o.position.distanceTo(__hp.player.group.position)<25)worldLabels.push({id:o.uuid,label:o.userData.labelText,visible:o.material.visible});});return {tier:__hp.tier,gpu:__hp.gpu,body:document.body.className,worldLabels,dom:[...document.body.querySelectorAll('[id]')].filter(n=>/hud|route|banner|toast|quest|prompt/i.test(n.id)).map(n=>({id:n.id,text:n.textContent.slice(0,100),display:getComputedStyle(n).display,rect:n.getBoundingClientRect().toJSON()}))};});
  if(!/Metal/i.test(run.before.gpu)||/SwiftShader|llvmpipe|software/i.test(run.before.gpu))throw Error('Native Metal GPU required: '+run.before.gpu);
  await page.evaluate(async level=>{if(!await shuttleOwner.start(level))throw Error('start refused');},scenario.level);
  await page.waitForFunction(()=>{const s=shuttleOwner.controller.session;if(s?.phase==='pause')shuttleOwner.controller.resume();const f=s?.run.next();return s?.phase==='play'&&f&&(s.clock.at()-f.at)/f.T>.86;},null,{timeout:60000});
  await page.evaluate(()=>{const s=shuttleOwner.controller.session;s.clock.pause();});
  await page.waitForTimeout(300);
  run.play=await page.evaluate(()=>{
   const s=shuttleOwner.controller.session,rect=n=>n?.getBoundingClientRect().toJSON(),visible=n=>!!n&&!!n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden'&&getComputedStyle(n).opacity!=='0';
   const sprites=[];__hp.scene.traverse(o=>{if(o.isSprite&&o.position.distanceTo(__hp.player.group.position)<25){const p=o.position.clone().project(__hp.camera);sprites.push({name:o.name,position:o.position.toArray(),scale:o.scale.toArray(),visible:o.visible,materialVisible:o.material.visible,screen:[(p.x*.5+.5)*innerWidth,(-p.y*.5+.5)*innerHeight],label:o.userData.labelText});}});
   const pos=s.world.shuttle.root.getWorldPosition(new __hp.THREE.Vector3()).project(__hp.camera);
   const x=(pos.x*.5+.5)*innerWidth,y=(-pos.y*.5+.5)*innerHeight,shuttleVisible=pos.z>0&&pos.z<1&&x>0&&x<innerWidth&&y>0&&y<innerHeight&&![...document.querySelectorAll('.shuttle-hud-box,.shuttle-hud-right,.shuttle-coach,.shuttle-thumb,.shuttle-world-name')].filter(visible).some(n=>{const b=n.getBoundingClientRect();return x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom;});
   return {phase:s.phase,time:s.clock.at(),shuttleVisible,shuttle:{x,y,z:pos.z,scale:s.world.shuttle.root.scale.toArray(),stats:s.world.stats},sprites,body:document.body.className,
    hud:[...document.querySelectorAll('.shuttle-hud-top,.shuttle-hud-box,.shuttle-coach,.shuttle-thumb,.shuttle-timing,#btnJumpT,#hud-left,#hud-top,#phoneLauncher,#hud-objective,#routeChip,#routeEdge,#map2Turn,#banner,#toast,#prompt,#hud-map,#coach-overlay,#resident-coach')].map(n=>({id:n.id,cls:n.className,text:n.textContent.slice(0,140),visible:visible(n),display:getComputedStyle(n).display,rect:rect(n)})),
    atLeft:document.elementsFromPoint(5,160).map(n=>({id:n.id,cls:n.className,tag:n.tagName})),overflow:document.documentElement.scrollWidth>innerWidth};
  });
  if(!probe&&scenario.name!=='play-pc-night-1440'){await page.screenshot({path:path.join(owner,scenario.name+'.png')});console.log('SHOT '+scenario.name);}
  if(!probe){
   // Layout assertions use the actual game DOM and real solo replay receipts.
   // The 1440px frame shows the failed result after this matrix; four PNGs total.
   run.layouts=[];
   const sizes=scenario.phone?[{width:390,height:844},{width:844,height:390}]:[{width:1280,height:720},{width:1440,height:900},{width:1920,height:1080}];
   for(const size of sizes){
    await page.setViewportSize(size);await page.waitForTimeout(150);
    run.layouts.push(await page.evaluate(()=>{
     const rect=n=>n.getBoundingClientRect(),visible=n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden';
     const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
     const selectors=['.shuttle-hud-top>.shuttle-hud-box:first-child','.shuttle-streak','.shuttle-hud-right','.shuttle-coach','.shuttle-thumb','#btnJumpT','.shuttle-world-name'];
     const nodes=selectors.flatMap(selector=>[...document.querySelectorAll(selector)]).filter(visible),boxes=nodes.map(n=>({name:n.className||n.id,rect:rect(n).toJSON()})),collisions=[];
     for(let a=0;a<nodes.length;a++)for(let b=a+1;b<nodes.length;b++)if(overlaps(rect(nodes[a]),rect(nodes[b])))collisions.push([boxes[a].name,boxes[b].name]);
     const thumb=document.querySelector('.shuttle-thumb'),bounds=rect(thumb),padding=[...thumb.children].map(n=>{const b=rect(n);return Math.min(b.left-bounds.left,bounds.right-b.right,b.top-bounds.top,bounds.bottom-b.bottom);});
     return {width:innerWidth,height:innerHeight,boxes,collisions,thumbPadding:visible(thumb)?padding:null,clipped:boxes.filter(({rect:r})=>r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight),hidden:['hud-left','hud-top','phoneLauncher','hud-objective','routeChip','routeEdge','map2Turn','banner','toast','prompt','hud-map','coach-overlay','resident-coach'].map(id=>({id,hidden:!visible(document.getElementById(id))}))};
    }));
   }
   await page.evaluate(async()=>{await shuttleOwner.controller.leave();(await import('/js/ui3/activity-overlay.js')).closeActivity();});
   await page.waitForTimeout(250);
   run.restore=await page.evaluate(()=>{const labels=[];__hp.scene.traverse(o=>{if(o.userData.worldLabel&&o.position.distanceTo(__hp.player.group.position)<25)labels.push({id:o.uuid,label:o.userData.labelText,visible:o.material.visible});});return {session:!!shuttleOwner.controller.session,classActive:document.body.classList.contains('shuttle-playing'),avatarDisplay:getComputedStyle(document.getElementById('hud-left')).display,mapDisplay:getComputedStyle(document.getElementById('hud-map')).display,topDisplay:getComputedStyle(document.getElementById('hud-top')).display,labels};});
   run.results=[];
   if(scenario.name==='play-pc-night-1440'){
    await page.evaluate(async()=>{
     const {createRun}=await import('/js/shared/shuttle_sim.js'),store=shuttleOwner.soloStore;window.shuttleReceipts=[];
     for(const [level,success]of [[1,true],[3,false],['free',true],['free',false]]){
      const start=await store.command({action:'start',level,requestId:crypto.randomUUID()}),sim=createRun(level,start),inputs=[];
      if(success){do{const f=sim.next(),input=[f.due,f.calledReceiver,f.pigeonBlocks.length?1:0];inputs.push(input);sim.press({t:input[0],aim:input[1],flags:input[2]});}while(level!=='free'&&!sim.result().ended);}
      const receipt=await store.command({action:'finish',runId:start.runId,inputs});if(!receipt.ok)throw Error('replay failed');shuttleReceipts.push(receipt);
     }
    });
    for(const size of [{width:1280,height:720},{width:1440,height:900},{width:1920,height:1080},{width:390,height:844},{width:844,height:390}]){
     await page.setViewportSize(size);
     for(const lang of ['vi','en'])for(let index=0;index<4;index++)run.results.push(await page.evaluate(async({index,lang})=>{
      const {mountResult}=await import('/js/ui3/shuttle-ladder.js'),host=document.createElement('div');host.className='shuttle-session has-result shuttle-kit';document.body.classList.add('shuttle-playing');document.body.append(host);
      const view=mountResult(host,shuttleReceipts[index],{registry:shuttleOwner.registry,lang,retry(){},back(){},how(){},next(){}});await new Promise(r=>requestAnimationFrame(r));
      const buttons=[...view.root.querySelector('.shuttle-result-actions').children],initial=buttons.map(button=>{const b=button.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight;});
      const actions=[];for(const button of buttons){button.scrollIntoView({block:'nearest'});const b=button.getBoundingClientRect(),card=view.root.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);actions.push({label:button.textContent,height:b.height,inCard:b.top>=card.top&&b.bottom<=card.bottom,inViewport:b.top>=0&&b.bottom<=innerHeight,hit:hit===button||button.contains(hit),hitElement:hit?{tag:hit.tagName,id:hit.id,cls:hit.className}:null,rect:b.toJSON(),card:card.toJSON()});}
      const value={width:innerWidth,height:innerHeight,lang,variant:view.root.dataset.variant,initial,actions,scrollHeight:view.root.scrollHeight,clientHeight:view.root.clientHeight};view.destroy();host.remove();document.body.classList.remove('shuttle-playing');return value;
     },{index,lang}));
    }
    await page.setViewportSize({width:1440,height:900});
    await page.evaluate(async()=>{
     const {mountResult}=await import('/js/ui3/shuttle-ladder.js'),host=document.createElement('div');host.className='shuttle-session has-result shuttle-kit';document.body.classList.add('shuttle-playing');document.body.append(host);
     window.shuttleResultFrame=mountResult(host,shuttleReceipts[1],{registry:shuttleOwner.registry,lang:'vi',retry(){},back(){},how(){}});await new Promise(r=>requestAnimationFrame(r));
    });
    await page.screenshot({path:path.join(owner,'result-pc-night-1440.png')});console.log('SHOT result-pc-night-1440');
   }
  }
  await context.close();
 }
 if(!probe){
  metrics.failures=metrics.runs.flatMap(run=>[
   ...run.errors.map(error=>run.name+': '+error),...(!run.play.shuttleVisible?[run.name+': shuttle outside view or covered by HUD']:[]),
   ...run.layouts.flatMap(layout=>[...layout.collisions.map(pair=>run.name+': overlap '+pair.join(' / ')),...layout.clipped.map(box=>run.name+': clipped '+box.name),...layout.hidden.filter(n=>!n.hidden).map(n=>run.name+': world HUD visible '+n.id),...(layout.thumbPadding?.some(value=>value<12)?[run.name+': thumb padding']:[])]),
   ...run.results.flatMap(result=>[...result.actions.filter(a=>!a.inCard||!a.inViewport||!a.hit||a.height<(result.width<=600?52:48)).map(a=>run.name+': result action '+a.label),...(result.width===1440&&result.height===900&&result.initial.some(value=>!value)?[run.name+': initial result clipped '+result.variant]:[])]),
   ...(run.restore.session||run.restore.classActive||run.restore.avatarDisplay!==run.before.dom.find(n=>n.id==='hud-left').display||run.restore.topDisplay==='none'||run.restore.mapDisplay==='none'?[run.name+': HUD not restored']:[]),
   ...run.before.worldLabels.filter(before=>run.restore.labels.find(after=>after.id===before.id)?.visible!==before.visible).map(before=>run.name+': label not restored '+before.label)
  ]);
  if(metrics.failures.length)throw Error(metrics.failures.join('\n'));
 }
}finally{
 await browser?.close();release?.();await new Promise(r=>server.close(r));
 fs.writeFileSync(path.join(OUT,probe?'probe.json':'native-metrics.json'),JSON.stringify(metrics,null,2)+'\n');
}
