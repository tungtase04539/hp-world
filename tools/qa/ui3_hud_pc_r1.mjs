// Q-HUD-PC-R1: real source game over pinned local assets; no performance sampler.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {leanServer} from './lean_hud_server.mjs';
const lean=process.env.LEAN_PC_PRESHIP==='1';
const out=path.resolve(process.argv[2]||'C:/Users/Admin/hp-world-work/phaseD/ui3/q-hud-pc-r1/final');fs.mkdirSync(out,{recursive:true});
const port=Number(process.env.Q_HUD_PORT||16320),root=process.cwd(),design='C:/Users/Admin/hp-world-work/design',fallback='C:/Users/Admin/hp-world-work/phaseD/ui3/c-tokens/pages';
assert.ok(lean?(port>=17840&&port<=17879)||(port>=17920&&port<=17959):port>=16320&&port<=16339,'Q-HUD allocated port range');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
const blobs={e268b8ebb2c5a4d71e621709130e0a44:'hudDay.jpg',ec0e2f6aff5f7b4d96afe035f23db954:'hudNight.jpg',c2ac607396db0668d8d78b35994998a6:'hudPhone.jpg'};
const server=lean?await leanServer(root,port):http.createServer((req,res)=>{const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';if(name.includes('..'))return res.writeHead(403).end();
 try{if(name.endsWith('support.js'))return res.writeHead(200,{'Content-Type':'text/javascript'}).end('');
  const file=name.startsWith('_blob/')?path.join(design,'v3/img',blobs[name.slice(6)]||'missing'):name.startsWith('__design/')?path.join(design,name.slice(9)):path.join(root,name),backup=path.join(fallback,name);
  const data=fs.existsSync(file)?fs.readFileSync(file):fs.existsSync(backup)?fs.readFileSync(backup):gunzipSync(fs.readFileSync(backup+'.gz'));
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(data);
 }catch{res.writeHead(404).end();}});
if(!lean)await new Promise(r=>server.listen(port,'127.0.0.1',r));
const report={head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),sourceOverlay:true,assetFallback:lean?'exact pinned asset/audio storage revisions':fallback,performance:'Not measured per Q-HUD-PC-R1 assignment',runs:[]};
const save=()=>fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));
let game;
try{
 if(process.argv.includes('--tour')){
  process.env.TOUR_QA_OUT=out;process.env.TOUR_HTTP_PORT=String(port);process.env.TOUR_GAME_PORT='16322';process.env.TOUR_ADMIN_PORT='16323';process.env.HPW_FUNCTIONAL_ONLY='1';process.env.TOUR_CAPTURE_ACTIVITIES='1';
  await (await import('./tour_content_real.mjs')).runRealTour();
 }else{
  for(const mobile of lean?[false]:[false,true]){
   game=await openGame({port,quality:'lite',mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:720},seed:1828,extra:'&qaTier=1&time=12&timefreeze=1&assetsrc=pages&perfstatic=1&weather=clear',captureNetwork:true,blockServiceWorkers:true});
   const p=game.pg,run={mobile,tier:game.tier,gpu:game.gpu,checks:[],shots:[]};report.runs.push(run);save();assert.ok(game.hpReadyMs);
   await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();});
   await p.waitForTimeout(1500);
   const shot=async label=>{const f=`${mobile?'phone':'pc'}-${label}.png`;await p.screenshot({path:path.join(out,f)});run.shots.push(f);save();};
   const audit=async label=>{
    const samples=await p.evaluate(()=>{
     const rgba=s=>(s.match(/[\d.]+/g)||[]).map(Number),over=(a,b)=>a.slice(0,3).map((v,i)=>v*(a[3]??1)+b[i]*(1-(a[3]??1))),lum=a=>a.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
     const probe=document.createElement('span');probe.style.color='var(--bg)';document.body.append(probe);const base=rgba(getComputedStyle(probe).color);probe.remove();
     return [...document.querySelectorAll('.hud-identity strong,.hud-level,.u3-pc-location span,#clock,.u3-pc-weather span,.u3-pc-money span,#hud-objective strong,.hud-objective-open>span,.hud-objective-open small,#dlgName,#dlgText,#dialogue button,#dlgProgress,#infoTitle,#infoText,#infoFact,.u3-notice-copy strong,.u3-notice-copy>span,.u3-notice-reward,.u3-pc-ridebar button,.u3-pc-speed-cap,#resident-coach button')].filter(n=>n.checkVisibility()&&n.textContent.trim()).map(n=>{
      const chain=[];for(let e=n;e;e=e.parentElement)chain.unshift(e);let bg=base;for(const e of chain)bg=over(rgba(getComputedStyle(e).backgroundColor),bg);
      const fg=over(rgba(getComputedStyle(n).color),bg),a=lum(fg),b=lum(bg);return {text:n.textContent.trim().slice(0,70),ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
     });
    });
    run.checks.push({label,contrast:samples});save();assert.ok(samples.length);assert.ok(samples.every(s=>s.ratio>=4.5),JSON.stringify(samples.filter(s=>s.ratio<4.5)));
   };
   for(const [theme,hour] of [['day',12],['night',22]]){
    await p.evaluate(hour=>{__hp.setTime(hour/24);hp3dTheme.setMode('auto');document.dispatchEvent(new Event('hp:hud-wake'));},hour);await p.waitForTimeout(1200);
    const state=await p.evaluate(()=>({theme:document.documentElement.dataset.theme,glass:document.documentElement.dataset.glass,overflow:document.documentElement.scrollWidth>innerWidth,filter:getComputedStyle(document.querySelector('.hud-identity')).backdropFilter,wallet:document.querySelector('.u3-pc-money').textContent}));
    assert.equal(state.theme,theme);assert.equal(state.overflow,false);assert.equal(state.filter,'none');assert.match(state.wallet,/150\.000/);run.checks.push(state);await audit(theme);await shot(theme);
    await p.evaluate(async()=>{const ui=await import('/js/ui.js');const {NPC_DATA}=await import('/js/npcs.js');ui.startDialogue({data:NPC_DATA[0],rig:{group:{position:{y:0}}}});});
    await p.waitForTimeout(350);await audit(theme+'-dialogue');await shot(theme+'-dialogue');
    if(mobile){assert.equal(await p.locator('#dlgHint').evaluate(n=>getComputedStyle(n).display),'none');for(const box of await p.locator('#dialogue button').evaluateAll(ns=>ns.map(n=>({w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height}))))assert.ok(box.w>=44&&box.h>=44);}
    const before=await p.locator('#dlgProgress').textContent();await p.locator('#dlgLeave').focus();await p.keyboard.press('Space');assert.ok(await p.locator('#dialogue').evaluate(n=>n.classList.contains('hidden')));run.checks.push({spaceOnLeave:'cancelled',before});
    await p.evaluate(async()=>{(await import('/js/ui.js')).showInfo({name:{vi:'Nhà hát lớn Hải Phòng'},text:{vi:'Thông tin địa danh'},fact:{vi:'Hải Phòng là thành phố hoa phượng đỏ.'}});});await audit(theme+'-landmark');await shot(theme+'-landmark');assert.equal(await p.locator('#infoClose').evaluate(n=>n===document.activeElement),true);await p.locator('#infoClose').click();
    await p.evaluate(async()=>{(await import('/js/ui.js')).toast('Đã lưu chuyến đi',2600,{icon:'stamp',detail:'Sổ tay đã cập nhật'});});await p.waitForTimeout(100);await audit(theme+'-toast');await shot(theme+'-toast');await p.waitForTimeout(2700);
   }
   if(!mobile){
    // Wardrobe is now a phone app (B); keep the PC menu escape check on the
    // remaining appearance and share panels.
    for(const [button,selector] of [['btnAppearance','.appearance-modal'],['btnShare','#shareDlg']]){await p.evaluate(id=>document.getElementById(id).click(),button);await p.waitForSelector(selector+':not(.hidden)');await p.keyboard.press('Escape');await p.waitForSelector(selector+'.hidden',{state:'attached'});assert.equal(await p.locator('#hud-pc-menu').evaluate(n=>n.open),false);}
    await p.evaluate(()=>__cine.free());await p.keyboard.press('Escape');await p.waitForFunction(()=>!__cine.active);assert.equal(await p.locator('#hud-pc-menu').evaluate(n=>n.open),false);run.escapeOwners='appearance, share, cinematic';
    await p.keyboard.press('Escape');await p.waitForSelector('#hud-pc-menu[open]');run.menu=await p.locator('#hud-pc-menu button:visible').allTextContents();await shot('menu');await p.keyboard.press('Escape');
    await p.evaluate(async()=>{__hp.setTime(22/24);document.getElementById('btnMoto').click();const {setDestination}=await import('/js/map2/index.js');const {LM}=await import('/js/mapdata.js');setDestination({x:LM.market[0],z:LM.market[1],label:'Chợ Sắt'});});await p.waitForTimeout(1200);assert.ok(await p.evaluate(()=>!!__hp.pState.mounted));
    await p.keyboard.down('KeyW');await p.waitForTimeout(1500);await p.keyboard.up('KeyW');await audit('night-driving');await shot('night-driving');
    const coachClear=await p.evaluate(()=>{const c=document.getElementById('resident-coach');if(!c?.checkVisibility())return true;const a=c.getBoundingClientRect();return [...document.querySelectorAll('.u3-pc-vehicle-card,.u3-pc-driving,.u3-pc-ridebar')].every(n=>{const b=n.getBoundingClientRect();return a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom;});});assert.equal(coachClear,true);run.coachClearOfDriving=true;
    run.driving=await p.evaluate(()=>{const dial=document.querySelector('.u3-pc-driving'),r=dial.getBoundingClientRect();return {speed:dial.querySelector('strong').textContent,actual:Math.abs(__hp.pState.mounted.vel)*3.6,walkBar:getComputedStyle(document.querySelector('.u3-pc-quickbar')).display,rideBar:getComputedStyle(document.querySelector('.u3-pc-ridebar')).display,dialDisplay:getComputedStyle(dial).display,dialSize:[Math.round(r.width),Math.round(r.height)]};});assert.equal(run.driving.walkBar,'none');assert.equal(run.driving.rideBar,'none');assert.equal(run.driving.dialDisplay,'grid');assert.deepEqual(run.driving.dialSize,[128,128]);
    await p.keyboard.press('e');await p.waitForFunction(()=>!__hp.pState.mounted);
   }
   await p.emulateMedia({reducedMotion:'reduce'});run.reducedMotion=await p.locator('#hud-map').evaluate(n=>getComputedStyle(n).transitionDuration);assert.equal(run.reducedMotion,'0s');
   run.errors=game.errors;run.failedResponses=game.failedResponses;assert.deepEqual(run.errors,[]);assert.deepEqual(run.failedResponses,[]);save();
   if(!mobile&&!lean){const ref=await game.ctx.newPage();await ref.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));for(const name of ['HUD-PC-Day','HUD-PC-Night','HUD-PC-Dialogue-Day','HUD-PC-Driving-Night','HUD-Mobile-Portrait-Day','HUD-Mobile-Portrait-Night']){await ref.setViewportSize(name.includes('Mobile')?{width:390,height:844}:{width:1280,height:720});await ref.goto(`http://127.0.0.1:${port}/__design/v3/canvas/${name}.dc.html`);await ref.addStyleTag({url:`http://127.0.0.1:${port}/css/ui3/fonts.css`});await ref.evaluate(()=>document.fonts.ready);await ref.screenshot({path:path.join(out,'reference-'+name+'.png')});}await ref.close();}
   await game.close();game=null;
  }
 }
}catch(e){report.failure=e.stack;await game?.pg.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});throw e;}
finally{await game?.close();await new Promise(r=>server.close(r));save();}
