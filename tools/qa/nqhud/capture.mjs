// NQHUD1: packaged-only, local-only Metal inventory. Run under gpulock.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
const arg=(k,d)=>process.argv.includes('--'+k)?process.argv[process.argv.indexOf('--'+k)+1]:d;
const root=path.resolve(arg('dist','E/dist-before')),out=path.resolve(arg('out','E/nqhud-before'));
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
  const selector=el=>{if(el.id)return '#'+el.id;for(const name of ['data-nq-control','data-nq-context','data-nq-info','data-nq-hub-button','data-nq-hub','data-nq-joystick','data-nq-hub-coach'])if(el.hasAttribute(name))return '['+name+(el.getAttribute(name)?'="'+el.getAttribute(name)+'"':'')+']';return el.tagName.toLowerCase()+'.'+[...el.classList].join('.');};
  const owner=el=>el.closest('[data-nq-controls],[data-nq-caption],[data-nq-reader]')?'js/nq/glue/view.js':el.closest('[data-nq-yardact]')?'js/nq/yard/acts.js':el.closest('[data-nq-hub],[data-nq-hub-button],[data-nq-info],[data-nq-context],[data-nq-hub-coach],[data-nq-joystick]')?'js/nq/ui/calm.js':el.closest('#toast,#banner')?'js/ui.js + js/ui/game-hud.js':el.closest('.nqInteriorPanel')?'js/nq/interior/panel.js':el.closest('#touchControls')?'js/ui/touch.js':el.closest('#phoneLauncher,#phone')?'js/phone/registry.js':el.closest('#hud-objective')?'js/ui/game-hud.js':el.closest('#resident-coach,#coach-overlay')?'js/ui/resident-coach.js':el.closest('#hud')?'js/ui/game-hud.js + lean-hud.js':el.closest('[data-nq-clock]')?'js/nq/glue/clock.js':'host / '+selector(el.closest('[id]')??el);
  const rect=el=>{const r=el.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),areaPct:+(r.width*r.height/innerWidth/innerHeight*100).toFixed(2)};};
  const interactive=[...document.querySelectorAll('button,a[href],input,select,textarea,[role="button"],canvas#minimap')].filter(visible).map(el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {selector:selector(el),owner:owner(el),text:(el.innerText||el.getAttribute('aria-label')||el.title||'').trim(),actionable:!el.disabled&&!el.closest('[inert]')&&getComputedStyle(el).pointerEvents!=='none',hit:el===hit||el.contains(hit),...rect(el)};});
  const text=[...document.querySelectorAll('body *')].filter(el=>!['SCRIPT','STYLE','OPTION','SVG','PATH'].includes(el.tagName)&&visible(el)&&[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&!el.closest('button,a,input,select,textarea,[role="button"]')).map(el=>({selector:selector(el),owner:owner(el),text:[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim(),...rect(el)}));
  const surfaces=[...document.querySelectorAll('#hud>.hud-group,#hud-objective,#prompt,#toast,#banner,#resident-coach,#coach-overlay,#experienceHelp,[data-nq-controls],[data-nq-caption],[data-nq-yardact],[data-nq-hub-button],[data-nq-info],[data-nq-context],[data-nq-hub-coach],[data-nq-hub]')].filter(visible).map(el=>({selector:selector(el),owner:owner(el),...rect(el)}));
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
const result={at:new Date().toISOString(),dist:root,runs:[],errors:[]};
const save=()=>fs.writeFileSync(path.join(out,'inventory.json'),JSON.stringify(result,null,2)+'\n');
let browser;
const deadline=setTimeout(()=>{result.errors.push('capture deadline');save();void browser?.close();server.closeAllConnections();server.close();},18*60000);
try{
  const {chromium}=await import(PW_URL);
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,args:[...gpuChromeArgs(),'--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  for(const variant of arg('variants','portrait,landscape,pc').split(',')){
    const touch=variant!=='pc',viewport=variant==='portrait'?{width:430,height:932}:variant==='landscape'?{width:932,height:430}:{width:1920,height:1080};
    const context=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:touch,isMobile:touch,serviceWorkers:'block'}),page=await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror',e=>{result.errors.push(variant+': '+e.message);save();});
    await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
    const run={variant,viewport,tier:touch?1:3,shots:[]};result.runs.push(run);save();
    console.log('NQHUD1 loading '+variant);
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html?qa=1&qaTier=${run.tier}&server=off&nq2011=1&nq2011sync=0&nq2011date=2026-11-20T08:00&time=${arg('time','10:00')}&timefreeze=1&weather=clear${arg('phase','')?'&nq2011ceremony='+arg('phase',''):''}`,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__hp?.nq&&window.__hp?.teleport,null,{timeout:180000});
    await page.evaluate(()=>window.__hp.nq.ready);
    await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:180000});
    const click=async sel=>{const l=page.locator(sel).first();if(await l.isVisible().catch(()=>false))await (touch?l.tap():l.click());};
    await click('#rotateDismiss');await click('#appearanceChoice [data-gender="male"]');await click('#mpSolo');await click('#startBtn');
    await page.waitForTimeout(1000);await click('#rotateDismiss');
    if(arg('theme',''))await page.evaluate(theme=>window.hp3dTheme?.setMode(theme),arg('theme',''));
    Object.assign(run,await page.evaluate(()=>{const h=window.__hp;h.pinQuality?.(true);const g=h.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return {actualTier:h.tier,gpu:h.gpu,renderer:g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)};}));
    if(run.actualTier!==run.tier)throw Error('Requested tier '+run.tier+' but observed '+run.actualTier);
    if(/SwiftShader|llvmpipe|software/i.test(run.renderer))throw Error('Hardware renderer required');
    // Viewport-safe-area emulation is explicit and shared by before/after.
    if(touch){const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setSafeAreaInsets',{insets:{top:variant==='portrait'?44:0,bottom:21,left:variant==='landscape'?44:0,right:variant==='landscape'?44:0}}).catch(e=>run.safeAreaUnsupported=e.message);}
    for(const situation of arg('situations','gate,yard,corridor,drum,teacher,room').split(',')){
      if(await page.locator('dialog[open],[aria-modal="true"]').first().isVisible().catch(()=>false))await page.keyboard.press('Escape');
      await page.evaluate(async situation=>{
        const h=window.__hp,{SITE}=await import('/js/nq/site.js');
        if(h.nq.state().indoor)await h.nq.qa.leave();
        if(situation==='corridor'||situation==='room'){await h.nq.qa.enter(situation==='room'?'nq_lop_hoc':'nq_hanh_lang');return;}
        let p=situation==='gate'?SITE.gateWalkways[0].inner:SITE.yard.centre,y=2,yaw=1.7;
        if(situation==='teacher'){const {yardLayout}=await import('/js/nq/yard/decor.js');const a=yardLayout(SITE).stalls[0],r=a.yaw*Math.PI/180;p={x:a.x+Math.sin(r)*2,z:a.z+Math.cos(r)*2};yaw=r+Math.PI;}
        if(situation==='drum'){const {drumPose}=await import('/js/lm/thptnq_r1_pose.js'),{NQ_PLAN}=await import('/js/lm/thptnq_plan.js'),d=drumPose(NQ_PLAN);p=d.standPoint;y=NQ_PLAN.Y0+d.floorY;yaw=Math.atan2(d.centre.x-p.x,d.centre.z-p.z);}
        h.teleport(p.x,p.z,yaw+.8,.22,5);h.pState.pos.y=y;h.pState.yaw=yaw;
      },situation);
      await page.waitForTimeout(situation==='gate'?3000:1300);
      if(await page.locator('dialog[open],[aria-modal="true"]').first().isVisible().catch(()=>false))await page.keyboard.press('Escape');
      if(touch)await page.touchscreen.tap(viewport.width*.55,viewport.height*.2);else await page.mouse.move(viewport.width*.55,viewport.height*.2);
      await page.waitForTimeout(300);
      if(touch&&arg('safe','0')==='1'){const insets={top:variant==='portrait'?44:0,bottom:21,left:variant==='landscape'?44:0,right:variant==='landscape'?44:0};await page.evaluate(emulateSafeArea,insets);run.safeArea={method:'CSSOM env replacement',insets};}
      const counts=await page.evaluate(inventory),file=variant+'-'+situation+'.jpg';
      run.shots.push({situation,file,...counts});save();
      await page.screenshot({path:path.join(out,file),type:'jpeg',quality:75,timeout:30000});
      console.log('NQHUD1 '+variant+' '+situation+' targets='+counts.targets+' text='+counts.textBlocks);
    }
    if(arg('flows','')){const {flows}=await import(arg('flows','').startsWith('hud2-')?'./hud2-flows.mjs':'./flows.mjs');run.flows=await flows(page,{touch,variant,out,inventory,mode:arg('flows','core'),safe:async()=>{if(touch&&arg('safe','0')==='1')await page.evaluate(emulateSafeArea,{top:variant==='portrait'?44:0,bottom:21,left:variant==='landscape'?44:0,right:variant==='landscape'?44:0});}});save();} // NQHUD2
    if(run.flows?.some(row=>row.ok===false))process.exitCode=1;
    await context.close();
  }
}catch(e){result.errors.push(e.stack);save();throw e;}
finally{clearTimeout(deadline);await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));save();if(result.errors.length)process.exitCode=1;}
// This standalone QA child owns no service after cleanup. Some host touch/CDP
// adapters retain timers after browser.close(); do not hold the shared GPU lease.
process.exit(process.exitCode??0);
