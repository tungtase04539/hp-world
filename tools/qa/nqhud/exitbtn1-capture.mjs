// EXITBTN1: packaged-only, local-only room exits and touch close-control audit. Run under gpulock.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
const arg=(k,d)=>process.argv.includes('--'+k)?process.argv[process.argv.indexOf('--'+k)+1]:d;
const root=path.resolve(arg('dist','E/dist')),out=path.resolve(arg('out','E/exitbtn1-proof'));
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.bin':'application/octet-stream'};
const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
  if(name==='/favicon.ico'){res.writeHead(204).end();return;}
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  res.setHeader('Content-Type',mime[path.extname(file)]??'application/octet-stream');res.setHeader('Cache-Control','no-store');fs.createReadStream(file).pipe(res);
});
export function inventory(){
  const visible=el=>{if(!el||!el.getClientRects().length)return false;for(let n=el;n&&n!==document;n=n.parentElement){const s=getComputedStyle(n);if(n.hidden||s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)return false;}const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight;};
  const selector=el=>{if(el.id)return '#'+el.id;for(const name of ['data-nq-control','data-nq-exit','data-nq-context','data-nq-info','data-nq-hub-button','data-nq-hub','data-nq-joystick','data-nq-hub-coach'])if(el.hasAttribute(name))return '['+name+(el.getAttribute(name)?'="'+el.getAttribute(name)+'"':'')+']';return el.tagName.toLowerCase()+'.'+[...el.classList].join('.');};
  const owner=el=>el.closest('[data-nq-controls],[data-nq-caption],[data-nq-reader]')?'js/nq/glue/view.js':el.closest('[data-nq-yardact]')?'js/nq/yard/acts.js':el.closest('[data-nq-hub],[data-nq-exit],[data-nq-hub-button],[data-nq-info],[data-nq-context],[data-nq-hub-coach],[data-nq-joystick]')?'js/nq/ui/calm.js':el.closest('#toast,#banner')?'js/ui.js + js/ui/game-hud.js':el.closest('.nqInteriorPanel')?'js/nq/interior/panel.js':el.closest('#touchControls')?'js/ui/touch.js':el.closest('#phoneLauncher,#phone')?'js/phone/registry.js':el.closest('#hud-objective')?'js/ui/game-hud.js':el.closest('#resident-coach,#coach-overlay')?'js/ui/resident-coach.js':el.closest('#hud')?'js/ui/game-hud.js + lean-hud.js':el.closest('[data-nq-clock]')?'js/nq/glue/clock.js':'host / '+selector(el.closest('[id]')??el);
  const rect=el=>{const r=el.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),areaPct:+(r.width*r.height/innerWidth/innerHeight*100).toFixed(2)};};
  const interactive=[...document.querySelectorAll('button,a[href],input,select,textarea,[role="button"],canvas#minimap')].filter(visible).map(el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {selector:selector(el),owner:owner(el),text:(el.innerText||el.getAttribute('aria-label')||el.title||'').trim(),actionable:!el.disabled&&!el.closest('[inert]')&&getComputedStyle(el).pointerEvents!=='none',hit:el===hit||el.contains(hit),...rect(el)};});
  const text=[...document.querySelectorAll('body *')].filter(el=>!['SCRIPT','STYLE','OPTION','SVG','PATH'].includes(el.tagName)&&visible(el)&&[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&!el.closest('button,a,input,select,textarea,[role="button"]')).map(el=>({selector:selector(el),owner:owner(el),text:[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim(),...rect(el)}));
  const surfaces=[...document.querySelectorAll('#hud>.hud-group,#hud-objective,#prompt,#toast,#banner,#resident-coach,#coach-overlay,#experienceHelp,[data-nq-controls],[data-nq-caption],[data-nq-yardact],[data-nq-exit],[data-nq-hub-button],[data-nq-info],[data-nq-context],[data-nq-hub-coach],[data-nq-hub]')].filter(visible).map(el=>({selector:selector(el),owner:owner(el),...rect(el)}));
  const targets=interactive.filter(r=>r.actionable),central={x:innerWidth*.3,y:innerHeight*.25,w:innerWidth*.4,h:innerHeight*.5};
  const centralHits=targets.filter(r=>!r.selector.includes('nq-context')&&r.x<central.x+central.w&&r.x+r.w>central.x&&r.y<central.y+central.h&&r.y+r.h>central.y);
  return {interactive,text,surfaces,targets:interactive.length,actionableTargets:targets.length,textBlocks:text.length,centralHits,smallTargets:targets.filter(r=>r.w<44||r.h<44),body:document.body.className};
}
// CDP in the installed browser predates safeAreaInsets. This explicit CSSOM
// fallback replaces only env(safe-area-inset-*), preserving every other rule.
export function emulateSafeArea(insets){
  const replace=s=>s.replace(/env\(safe-area-inset-(top|bottom|left|right)(?:\s*,[^)]*)?\)/g,(_,edge)=>insets[edge]+'px');
  for(const sheet of document.styleSheets){if(sheet.ownerNode?.dataset.nqSafeArea!==undefined)continue;let rules;try{rules=[...sheet.cssRules];}catch{continue;}
    for(let i=0;i<rules.length;i++){const old=rules[i].cssText,next=replace(old);if(old!==next){try{sheet.deleteRule(i);sheet.insertRule(next,i);}catch{}}}
  }
  for(const el of document.querySelectorAll('[style]')){const old=el.getAttribute('style'),next=replace(old);if(old!==next)el.setAttribute('style',next);}
}
const before=process.argv.includes('--before'),extras=process.argv.includes('--extras'),roomsOnly=process.argv.includes('--rooms-only'),tag=before?'before':extras?'extras':roomsOnly?'doors':'after';
const result={at:new Date().toISOString(),dist:root,tag,runs:[],pageErrors:[],failures:[]};
const save=()=>fs.writeFileSync(path.join(out,'EXITBTN1-'+tag+'.json'),JSON.stringify(result,null,2)+'\n');
const check=(ok,message)=>{if(!ok)throw Error(message);};
let browser;
const deadline=setTimeout(()=>{result.failures.push('capture deadline');save();void browser?.close();server.closeAllConnections();server.close();},18*60000);
try{
  const {chromium}=await import(PW_URL);
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,args:[...gpuChromeArgs(),'--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  for(const variant of arg('variants','portrait,landscape,pc').split(',')){
    const touch=variant!=='pc',viewport=variant==='portrait'?{width:430,height:932}:variant==='landscape'?{width:932,height:430}:{width:1280,height:720};
    const context=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:touch,isMobile:touch,serviceWorkers:'block'}),page=await context.newPage();
    page.setDefaultTimeout(15000);page.on('pageerror',e=>{result.pageErrors.push({variant,message:e.message});save();});
    await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
    const run={variant,viewport,tier:touch?1:3,shots:[],activities:[],entries:[]};result.runs.push(run);save();
    const click=async selector=>{const loc=typeof selector==='string'?page.locator(selector).first():selector;await loc.scrollIntoViewIfNeeded();await(touch?loc.tap():loc.click());};
    const maybe=async selector=>{const n=page.locator(selector).first();if(await n.isVisible().catch(()=>false))await click(n);};
    const insets={top:variant==='portrait'?44:0,bottom:21,left:variant==='landscape'?44:0,right:variant==='landscape'?44:0};
    const safe=async()=>{if(touch)await page.evaluate(emulateSafeArea,insets);};
    const shot=async name=>{await safe();const file=`EXITBTN1-${tag}-${variant}-${name}.jpg`,counts=await page.evaluate(inventory);await page.screenshot({path:path.join(out,file),type:'jpeg',quality:72,timeout:30000});check(fs.statSync(path.join(out,file)).size<=2e6,'JPG exceeds 2 MB');const row={name,file,...counts};run.shots.push(row);save();return row;};
    const exitVisible=()=>page.locator('[data-nq-exit]').isVisible();
    const pose=()=>page.evaluate(()=>({pos:{...window.__hp.pState.pos},yaw:window.__hp.camYaw(),indoor:window.__hp.nq.state().indoor}));
    const hub=async id=>{await click('[data-nq-hub-button]');if(id)await click('[data-nq-hub-action="'+id+'"]');await page.waitForTimeout(250);};
    const closeLabelled=async()=>{for(const b of await page.getByRole('button',{name:/^(Đóng|Close)$/}).all())if(await b.isVisible()){await click(b);return;}throw Error('No visible explicit close button');};
    async function roomCheck(name){
      const counts=await shot(name),exit=counts.interactive.find(n=>n.selector==='[data-nq-exit]');
      if(before){check(!exit,'base unexpectedly has room exit');return;}
      check(exit?.hit,'exit is missing or covered');check(exit.w>=48&&exit.h>=48,'exit target below 48 px');
      check(counts.actionableTargets<=(touch?7:6),'HUD budget exceeded: '+counts.actionableTargets);
      const other=await page.locator('[data-nq-context],[data-nq-hub-button],[data-nq-joystick],#joystick,#toast,#banner').evaluateAll(ns=>ns.filter(n=>!n.hidden&&n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden'&&!n.classList.contains('hidden')).map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));
      check(!other.some(r=>exit.x<r.x+r.w&&exit.x+exit.w>r.x&&exit.y<r.y+r.h&&exit.y+exit.h>r.y),'exit overlaps another HUD control');
      check(exit.x>=(touch?insets.left:0)&&exit.y>=(touch?insets.top:0)&&exit.x+exit.w<=viewport.width-(touch?insets.right:0)&&exit.y+exit.h<=viewport.height-(touch?insets.bottom:0),'exit outside safe area');
    }
    console.log('EXITBTN1 loading '+tag+' '+variant);
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html?qa=1&qaTier=${run.tier}&server=off&nq2011=1&nq2011sync=0&nq2011date=2026-11-20T08:00&time=10:00&timefreeze=1&weather=clear`,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__hp?.nq&&window.__hp?.teleport,null,{timeout:180000});await page.evaluate(()=>window.__hp.nq.ready);
    await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:180000});
    for(const s of ['#rotateDismiss','#appearanceChoice [data-gender="male"]','#mpSolo','#startBtn'])await maybe(s);
    await page.waitForTimeout(1500);await maybe('#rotateDismiss');
    await page.evaluate(async()=>{const {SITE}=await import('/js/nq/site.js');window.__hp.pinQuality(true);window.__hp.teleport(SITE.yard.centre.x,SITE.yard.centre.z,0,.3,8);});
    await page.waitForTimeout(9000);
    Object.assign(run,await page.evaluate(()=>{const h=window.__hp,g=h.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return {actualTier:h.tier,gpu:h.gpu,renderer:g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)};}));
    check(run.actualTier===run.tier,'tier mismatch');check(!/SwiftShader|llvmpipe|software/i.test(run.renderer),'real GPU required');
    run.safeArea=touch?{method:'CSSOM env replacement',insets}:null;
    // QA positions at the real door; entry and leave use real touch/click events.
    const entries=await page.evaluate(async()=>{const {CAMPUS_ENTRIES}=await import('/js/nq/world/interactions.js');return ['P6','D1-3','P32'].map(id=>CAMPUS_ENTRIES.find(e=>e.id===id));});
    for(const entry of (extras?[]:entries)){
      await page.evaluate(async e=>{const h=window.__hp,{surfaceY}=await import('/js/world.js'),a=e.door,r=a.yaw*Math.PI/180,x=a.x+Math.sin(r)*1.05,z=a.z+Math.cos(r)*1.05;h.teleport(x,z,r,.12,2.6);h.pState.pos.y=surfaceY(x,z,a.y);h.pState.vy=0;h.pState.yaw=r+Math.PI;},entry);
      await page.waitForTimeout(650);await safe();
      const original=await pose();await click('[data-nq-context]');
      await page.waitForFunction(id=>window.__hp.nq.state().room?.entryId===id,entry.id);await page.waitForTimeout(300);
      await roomCheck(entry.id+'-inside');await maybe('[data-nq-hub-coach] button');
      if(before)await page.keyboard.press('Escape');else await click('[data-nq-exit]');
      await page.waitForFunction(()=>!window.__hp.nq.state().indoor);await page.waitForTimeout(300);
      const back=await pose();run.entries.push({id:entry.id,original,back});
      check(Math.hypot(back.pos.x-original.pos.x,back.pos.z-original.pos.z)<1&&Math.abs(back.pos.y-original.pos.y)<.2,'wrong return door/floor: '+entry.id);
      check(Math.abs(Math.atan2(Math.sin(back.yaw-original.yaw),Math.cos(back.yaw-original.yaw)))<1e-7,'camera yaw not restored: '+entry.id);
      if(!before)check(!await exitVisible(),'exit remains outside');await shot(entry.id+'-outside');
    }
    if(!before&&!roomsOnly){
      // All school activity surfaces keep a touch-operated labelled close control.
      async function place(kind){
        await page.evaluate(async kind=>{
          const h=window.__hp,{SITE}=await import('/js/nq/site.js');if(h.nq.state().indoor)await h.nq.qa.leave();
          const room={board:'nq_lop_hoc',wall:'nq_hanh_lang',timeline:'nq_truyen_thong',passport:'nq_lop_hoc',identity:'nq_lop_hoc',reader:'nq_truyen_thong'}[kind];
          if(room){await h.nq.qa.enter(room);const act={board:'write_board',wall:'wall',reader:'view_exhibit'}[kind];if(act){const row=h.nq.state().actions.find(a=>a.act===act);if(row)h.nq.qa.walkTo(row.id);}return;}
          let p=SITE.yard.centre,y=2,yaw=1.7;
          if(kind==='drum'){const d=h.nq.qa.drum;p=d.pose.standPoint;y=d.y0+d.pose.floorY;yaw=Math.atan2(d.pose.centre.x-p.x,d.pose.centre.z-p.z);}
          if(kind==='teacher'){const {yardLayout}=await import('/js/nq/yard/decor.js'),a=yardLayout(SITE).stalls[0],r=a.yaw*Math.PI/180;p={x:a.x+Math.sin(r)*2.7,z:a.z+Math.cos(r)*2.7};yaw=r;}
          if(kind==='photo'){const {classPhotoSlots}=await import('/js/nq/classphoto/slots.js');yaw=classPhotoSlots(SITE)[0].yaw;p={x:SITE.photo.x+Math.cos(yaw)*2.8+Math.sin(yaw)*1.8,z:SITE.photo.z-Math.sin(yaw)*2.8+Math.cos(yaw)*1.8};}
          h.teleport(p.x,p.z,yaw+.8,.22,5);h.pState.pos.y=y;h.pState.yaw=yaw;
        },kind);await page.waitForTimeout(800);await safe();
      }
      for(const [kind,selector] of (extras?[]:[['board','.nqBoardOverlay'],['wall','[role="dialog"][aria-modal="true"]:visible'],['timeline','[data-nq-timeline]'],['drum','.nqDrum'],['teacher','[data-nq-teacher-id]'],['photo','.nq-classphoto-panel'],['passport','[data-nq-reader]'],['identity','[aria-labelledby="nq-role-title"]'],['reader','[data-nq-reader]']])){
        await place(kind);if(kind==='reader')await click('[data-nq-context]');else await hub(kind);await page.locator(selector).first().waitFor({state:'visible'});await page.waitForTimeout(200);
        check(!await exitVisible(),'room exit competes with '+kind);await shot('activity-'+kind);
        const states=['open'];
        if(kind==='drum'){
          await click('.nqDrumMenu button');await page.waitForTimeout(3500);if(touch)await click('.nqDrumTouch button:first-child');else await page.keyboard.press('j');
          await shot('activity-drum-playing');check(!await exitVisible(),'exit during drum session');states.push('playing');
          await page.locator('.nqDrum[data-mode="result"]').waitFor({timeout:45000});await shot('activity-drum-result');states.push('result');
        }
        if(kind==='photo'){
          await click('[data-classphoto-control="start"]');await page.waitForTimeout(500);
          const shoot=page.getByRole('button',{name:/Chụp ngay|Take photo now/});if(await shoot.isVisible())await click(shoot);
          await shot('activity-photo-countdown');states.push('countdown');
          await page.locator('.nq-classphoto-preview').waitFor({timeout:45000});await shot('activity-photo-preview');states.push('preview');
          check(!await exitVisible(),'exit during photo preview');await closeLabelled();await page.waitForTimeout(300);
        }
        if(await page.getByRole('button',{name:/^(Đóng|Close)$/}).first().isVisible().catch(()=>false)||await page.locator(selector).first().isVisible())await closeLabelled();
        await page.waitForTimeout(300);const indoor=await page.evaluate(()=>window.__hp.nq.state().indoor);
        check(await exitVisible()===indoor,'exit did not restore after '+kind);if(indoor)await roomCheck('after-'+kind);
        run.activities.push({kind,states,close:'Đóng / Close',input:touch?'touchscreen.tap':'mouse.click',restored:indoor});save();
      }
      await place('passport');
      for(const id of ['schedule','rooms','info']){await hub(id);check(!await exitVisible(),'exit competes with '+id);await shot('activity-'+id);await closeLabelled();await page.waitForTimeout(200);check(await exitVisible(),'exit after '+id);run.activities.push({kind:id,states:['open'],close:'Đóng / Close',input:touch?'touchscreen.tap':'mouse.click',restored:true});}
      if(extras){
        // Eligibility fixture only: this audit checks the earned card's close UI, not visit completion.
        await page.evaluate(()=>{const emit=detail=>window.dispatchEvent(new CustomEvent('hp3d:nq',{detail}));for(const type of ['flag_visit','seat','board_post','show_watched','flower_given','photo_taken'])emit({type});for(let i=0;i<5;i++)emit({type:'exhibit_view',id:'exitbtn1-proof-'+i});});
        await page.locator('[data-nq-keepsake]').waitFor({state:'visible'});await page.waitForTimeout(200);check(!await exitVisible(),'exit competes with keepsake');await shot('activity-keepsake');await closeLabelled();await page.waitForTimeout(250);check(await exitVisible(),'exit after keepsake');
        run.activities.push({kind:'keepsake',states:['earned-card'],precondition:'QA visit event fixture; no gameplay completion claim',close:'Đóng / Close',input:touch?'touchscreen.tap':'mouse.click',restored:true});
        // Short classroom notes also own Escape and an explicit close button.
        await page.evaluate(()=>{const h=window.__hp,a=h.nq.state().actions.find(a=>a.act==='class_door');if(a)h.nq.qa.walkTo(a.id);});await page.waitForTimeout(200);await click('[data-nq-context]');await page.locator('[data-nq-classroom]').waitFor({state:'visible'});await page.waitForTimeout(150);check(!await exitVisible(),'exit competes with classroom note');await shot('activity-classroom-note');await closeLabelled();await page.waitForTimeout(200);check(await exitVisible(),'exit after classroom note');run.activities.push({kind:'classroom-note',states:['open'],close:'Đóng / Close',input:touch?'touchscreen.tap':'mouse.click',restored:true});
      }
      await page.evaluate(async()=>(await import('/js/i18n.js')).setLang('en'));await page.waitForTimeout(250);
      check(await page.locator('[data-nq-exit]').textContent()===(touch?'Leave room':'Esc · Leave room'),'English room label');await roomCheck('english-room');
      await click('[data-nq-exit]');await page.waitForFunction(()=>!window.__hp.nq.state().indoor);await shot('english-outside');
      if(!touch){await page.evaluate(()=>window.__hp.nq.qa.enter('nq_lop_hoc'));await page.waitForTimeout(250);await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__hp.nq.state().indoor);run.escape=true;}
    }
    await context.close();save();console.log('EXITBTN1 '+tag+' '+variant+' PASS');
  }
}catch(e){result.failures.push(e.stack);save();process.exitCode=1;}
finally{clearTimeout(deadline);await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));save();}
console.log('EXITBTN1_GPU '+JSON.stringify({tag,pageErrors:result.pageErrors.length,failures:result.failures.length}));
process.exit(process.exitCode??(result.pageErrors.length||result.failures.length?1:0));
