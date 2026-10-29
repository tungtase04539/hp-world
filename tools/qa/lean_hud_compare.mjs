// Full archived baseline, real Chrome through openGame/gpulock; no source overlays.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {leanServer} from './lean_hud_server.mjs';
const out=path.resolve(process.env.LEAN_OUT||'C:/Users/Admin/hp-world-work/lean-hud-out/pc-tablet');
fs.mkdirSync(out,{recursive:true});
const base=path.resolve(process.env.LEAN_BASE||'C:/Users/Admin/hp-world-work/lean-hud-out/baseline-a4824d3a');
const port=Number(process.env.LEAN_COMPARE_PORT||17850);
const servers=[await leanServer(base,port),await leanServer(process.cwd(),port+1)];
const retryInvalid=process.argv.includes('--perf-retry-invalid'),perfOnly=process.argv.includes('--perf-only')||retryInvalid,keysOnly=process.argv.includes('--keys-only'),afterOnly=process.argv.includes('--after-only'),laptopOnly=process.argv.includes('--laptop-only'),file=path.join(out,'compare.json');
const report=(perfOnly||keysOnly||afterOnly||laptopOnly)&&fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{baseline:'a4824d3ae53180a0688bb73e2857a1d890eeda48',pc:[],perf:[]};
const perfPairs=retryInvalid?[1,2].filter(pair=>report.perf.filter(row=>row.pair===pair&&row.valid).length!==2):[1,2];
if(retryInvalid){(report.perfAttempts??=[]).push({reason:'CPU gate retry; keep complete valid pairs regardless of FPS',at:new Date().toISOString(),rows:report.perf.filter(row=>perfPairs.includes(row.pair))});report.perf=report.perf.filter(row=>!perfPairs.includes(row.pair));}
else if(perfOnly)report.perf=[];if(perfOnly||keysOnly||afterOnly||laptopOnly){delete report.status;delete report.failure;}
const save=()=>fs.writeFileSync(file,JSON.stringify(report,null,2));
const cpu=()=>os.cpus().reduce((s,c)=>({idle:s.idle+c.times.idle,total:s.total+Object.values(c.times).reduce((a,b)=>a+b,0)}),{idle:0,total:0});
async function quiet(row){
  row.cpuGate={threshold:20,requiredSeconds:10,samples:[],passed:false};
  let consecutive=0,previous=cpu();
  for(let i=0;i<60;i++){
    await new Promise(r=>setTimeout(r,1000));const next=cpu(),usage=100*(1-(next.idle-previous.idle)/(next.total-previous.total));previous=next;
    row.cpuGate.samples.push(usage);consecutive=usage<20?consecutive+1:0;
    if(consecutive>=10){row.cpuGate.passed=true;break;}
  }
  save();console.log('CPU gate',row.variant,row.pair,row.cpuGate.passed?'PASS':'BUSY; exploratory sample only');
}
let g;
async function open(variant,viewport,perf=false,row=null,laptop=false){
  const game=await openGame({port:variant==='before'?port:port+1,mobile:false,viewport,quality:perf?null:'lite',seed:314159,extra:`&qaTier=${perf?2:1}&time=12&timefreeze=1&weather=clear`,blockServiceWorkers:true,
    chromeArgs:perf?['--disable-gpu-vsync','--disable-frame-rate-limit']:[],beforeLaunch:perf?()=>quiet(row):null,
    beforeNavigate:laptop?async p=>p.addInitScript(()=>Object.defineProperty(navigator,'maxTouchPoints',{value:5})):null});
  assert.ok(game.hpReadyMs,game.errors.join('\n'));
  await game.pg.evaluate(()=>document.fonts.ready);
  await game.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.later"]')?.click();});
  await game.pg.waitForTimeout(1600);return game;
}
async function layout(p){return p.evaluate(()=>{
  const selectors=['#hud-left','#hud-top','#hud-map','#hud-right','#hud-bottom','#hud-objective','.hud-identity','.u3-pc-location','#clock','.u3-pc-weather','.u3-pc-money','.u3-pc-quickbar','#phoneLauncher','#minimap','.u3-pc-driving','#hud-bottom > .hud-toggle'];
  const result={};for(const selector of selectors){const n=document.querySelector(selector);if(!n)continue;const r=n.getBoundingClientRect(),s=getComputedStyle(n);result[selector]={x:r.x,y:r.y,w:r.width,h:r.height,display:s.display,opacity:s.opacity,borderRadius:s.borderRadius,visible:n.checkVisibility({checkVisibilityCSS:true})};}return result;
});}
const rect=(snapshot,key,expected)=>{for(const [field,value] of Object.entries(expected))assert.ok(Math.abs(snapshot[key][field]-value)<.6,key+'.'+field+' '+snapshot[key][field]+' != '+value);};
async function count(p,lean){return p.evaluate(lean=>{
  const visible=n=>n?.checkVisibility({checkVisibilityCSS:true,checkOpacity:true})&&!n.closest('[hidden],.hidden,[inert]');
  if(lean){const permanent=['#hud-top','#hud-objective','#hud-map','#hud-bottom > .hud-toggle','.u3-pc-driving'].filter(s=>visible(document.querySelector(s)));return {count:permanent.length,ids:permanent};}
  const nodes=[...new Set(document.querySelectorAll('#hud button,#hud canvas,#phoneLauncher'))].filter(visible);
  return {count:nodes.length,ids:nodes.map(n=>n.id||n.className),method:'individual interactive controls; clustered baseline unavailable'};
},lean);}
async function theme(p,value){await p.evaluate(value=>{__hp.setTime(value==='day'?.5:22/24);hp3dTheme.setMode('auto');document.dispatchEvent(new Event('hp:hud-wake'));},value);await p.waitForFunction(value=>document.documentElement.dataset.theme===value,value);await p.evaluate(async()=>{getComputedStyle(document.querySelector('#phoneLauncher')).opacity;await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});}
async function mounted(p,on){if(await p.evaluate(()=>!!__hp.pState.mounted)!==on){await p.evaluate(()=>document.getElementById('btnMoto').click());await p.waitForFunction(on=>!!__hp.pState.mounted===on,on);}}
async function dialogue(p){await p.evaluate(async()=>{const ui=await import('/js/ui.js'),{NPC_DATA}=await import('/js/npcs.js');ui.startDialogue({data:NPC_DATA[0],rig:{group:{position:{y:0}}}});});await p.waitForSelector('#dialogue:not(.hidden)');}
async function outsideDialogue(p){return p.locator('#hud *,#touchControls *,#phoneLauncher,#prompt,#toast,#banner,#resident-coach,#coach-overlay,#experienceSigns,#experienceHelp,#infoPanel,.tour-fact').evaluateAll(ns=>ns.filter(n=>n.checkVisibility({checkVisibilityCSS:true,checkOpacity:true})).map(n=>n.id||n.className));}
async function keyboardFlow(p,viewport,snapshot){
      snapshot.keys=[];
      for(const [key,selector] of [['p','#phone:not([hidden])'],['m','#phone:not([hidden])'],['g','#wheel:not(.hidden)']]){
        await p.locator('body').click({position:{x:viewport.width/2,y:viewport.height/2}});await p.keyboard.press(key);await p.waitForSelector(selector);snapshot.keys.push({key,passed:true});await p.keyboard.press('Escape');if(await p.locator('#phone:not([hidden])').isVisible())await p.locator('#phoneClose').click();
      }
      await p.keyboard.down('v');await p.waitForTimeout(500);assert.equal(await p.locator('#wheel').evaluate(n=>n.classList.contains('hidden')),true);await p.keyboard.up('v');snapshot.keys.push({key:'V',wheelStayedClosed:true});
      const social=p.locator('#hud-bottom > .hud-toggle'),b=await social.boundingBox();await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.down();await p.waitForTimeout(650);await p.mouse.up();await p.waitForSelector('#wheel:not(.hidden)');await p.keyboard.press('Escape');snapshot.keys.push({holdChat:'wheel'});
      snapshot.wardrobeApp=await p.evaluate(async()=>(await import('/js/phone/registry.js')).visiblePhoneApps().some(a=>a.id==='wardrobe'));
      if(!snapshot.wardrobeApp)await p.evaluate(async()=>{const r=await import('/js/phone/registry.js');window.removeWardrobeFixture=r.registerPhoneApp({id:'wardrobe',title:{vi:'QA wardrobe',en:'QA wardrobe'},icon:'wardrobe',solo:true,mount(host){host.dataset.wardrobeProbe='true';}});});
      await p.keyboard.press('b');await p.waitForSelector('#phone:not([hidden])');if(!snapshot.wardrobeApp)await p.waitForSelector('[data-wardrobe-probe="true"]');snapshot.keys.push({key:'B',phoneOpened:true,wardrobeApp:snapshot.wardrobeApp,fixture:!snapshot.wardrobeApp});await p.locator('#phoneClose').click();await p.evaluate(()=>window.removeWardrobeFixture?.());
      for(const key of ['e','Enter']){await mounted(p,true);await p.locator('#scene').click({position:{x:viewport.width/2,y:viewport.height/2}});await p.keyboard.press(key);await p.waitForFunction(()=>!__hp.pState.mounted);snapshot.keys.push({key,dismounted:true});}
      await p.locator('#hud-map > button').click();assert.equal(await p.locator('#hud-map').evaluate(n=>n.getBoundingClientRect().width),44);await p.locator('#hud-map > button').click();
      await p.keyboard.press('p');await p.locator('#phoneDock [data-app="settings"]').click();await p.locator('[data-lean-hud="noFade"]').check();await p.locator('#phoneClose').click();
      await p.mouse.move(600,400);await p.keyboard.down('w');await p.waitForTimeout(4700);snapshot.noFade=await layout(p);assert.equal(snapshot.noFade['#phoneLauncher'].opacity,'1');assert.equal(snapshot.noFade['#hud-map'].opacity,'1');await p.keyboard.up('w');
      await p.keyboard.press('p');await p.locator('#phoneDock [data-app="settings"]').click();await p.locator('[data-lean-hud="noFade"]').uncheck();await p.locator('#phoneClose').click();await p.mouse.move(600,400);await p.keyboard.down('w');await p.waitForTimeout(4700);
      await p.evaluate(()=>document.dispatchEvent(new CustomEvent('hp:hud-mic',{detail:true})));assert.equal(await social.evaluate(n=>getComputedStyle(n).opacity),'1');snapshot.micLive=true;await p.keyboard.up('w');await p.evaluate(()=>document.dispatchEvent(new CustomEvent('hp:hud-mic',{detail:false})));
}
try{
 if(!perfOnly){
  if(!keysOnly&&!laptopOnly)for(const viewport of [{width:1280,height:720},{width:1920,height:1080},{width:1366,height:768}]){
   let pair=afterOnly?report.pc.find(pair=>pair.viewport.width===viewport.width):null;if(!pair){pair={viewport};report.pc.push(pair);}
   for(const variant of afterOnly?['after']:['before','after']){
    console.log(viewport.width,variant);g=await open(variant,viewport);const p=g.pg,snapshot=pair[variant]={states:[]};
    for(const mode of ['day','night']){
     await theme(p,mode);snapshot[mode]=await layout(p);
     if(variant==='after'){
      rect(snapshot[mode],'#phoneLauncher',{x:24,y:24,w:44,h:44});rect(snapshot[mode],'#hud-map',{x:viewport.width-168,y:24,w:144,h:144});
      rect(snapshot[mode],'#hud-objective',{x:24,y:76,h:44});rect(snapshot[mode],'#hud-bottom > .hud-toggle',{x:24,y:viewport.height-72,w:48,h:48});
      for(const key of ['#hud-left','#hud-right','.u3-pc-location','.u3-pc-weather','.u3-pc-quickbar'])assert.equal(snapshot[mode][key].display,'none',key);
     }
     let state=await count(p,variant==='after');if(variant==='after')assert.equal(state.count,4);snapshot.states.push({theme:mode,state:'walking',...state});
     await p.screenshot({path:path.join(out,`pc-${viewport.width}-${variant}-${mode}-walking.png`)});
     await mounted(p,true);await p.waitForTimeout(3300);
     state=await count(p,variant==='after');if(variant==='after'){assert.equal(state.count,5);const l=await layout(p);rect(l,'.u3-pc-driving',{x:viewport.width-152,y:viewport.height-152,w:128,h:128});assert.equal(l['.u3-pc-driving'].opacity,'1');assert.equal(await p.locator('#prompt').evaluate(n=>n.checkVisibility({checkVisibilityCSS:true})),true,'stopped riding prompt coexists with the tutorial');}
     snapshot.states.push({theme:mode,state:'driving',...state});await p.screenshot({path:path.join(out,`pc-${viewport.width}-${variant}-${mode}-driving.png`)});
     if(variant==='after'){
      await p.mouse.move(viewport.width/2,viewport.height/2);await p.keyboard.down('KeyW');await p.waitForTimeout(4700);
      const fade=await layout(p);snapshot.states.push({theme:mode,state:'moving-fade',layout:fade});
      assert.equal(fade['#phoneLauncher'].opacity,'.4'.replace(/^\./,'0.'));assert.equal(fade['.u3-pc-driving'].opacity,'1');
      await p.keyboard.up('KeyW');await p.keyboard.down('KeyS');await p.waitForFunction(()=>Math.abs(__hp.pState.mounted.vel)<.2);await p.keyboard.up('KeyS');await p.waitForTimeout(1800);
      assert.equal(await p.locator('#hud').evaluate(n=>n.classList.contains('lean-idle')),false);assert.equal(await p.locator('#prompt').evaluate(n=>n.checkVisibility({checkVisibilityCSS:true})),true);
     }
     await mounted(p,false);await dialogue(p);await p.waitForTimeout(250);
     if(variant==='after'){assert.equal((await count(p,true)).count,0);const exposed=await outsideDialogue(p);assert.deepEqual(exposed,[]);snapshot.states.push({theme:mode,state:'dialogue',count:1,ids:['#dialogue'],exposed});}
     await p.screenshot({path:path.join(out,`pc-${viewport.width}-${variant}-${mode}-dialogue.png`)});await p.locator('#dlgLeave').click();
    }
    if(variant==='after'&&viewport.width===1366){
      await p.evaluate(async()=>{const m=await import('/js/map2/index.js'),{LM}=await import('/js/mapdata.js');m.setDestination({x:LM.market[0],z:LM.market[1],label:'Chợ Sắt'});});await p.waitForTimeout(900);
      snapshot.waypoint=await p.evaluate(async()=>{const m=await import('/js/map2/index.js'),n=document.querySelector('.trackedWaypoint');return {target:m.getMapInfo().destination,marker:[+n.dataset.targetX,+n.dataset.targetZ]};});
      assert.deepEqual(snapshot.waypoint.marker,[snapshot.waypoint.target.x,snapshot.waypoint.target.z]);
      await p.screenshot({path:path.join(out,'pc-tracked-route.png')});await p.evaluate(async()=>(await import('/js/map2/index.js')).clearDestination());
      await keyboardFlow(p,viewport,snapshot);
    }
    snapshot.errors=g.errors;snapshot.failedResponses=g.failedResponses;assert.deepEqual(g.errors,[]);assert.deepEqual(g.failedResponses,[]);save();await g.close();g=null;
   }
  }
  if(keysOnly){
    console.log('PC keyboard recheck');const viewport={width:1366,height:768},snapshot=report.pc.find(pair=>pair.viewport.width===1366).after;
    g=await open('after',viewport);await keyboardFlow(g.pg,viewport,snapshot);snapshot.errors=g.errors;snapshot.failedResponses=g.failedResponses;assert.deepEqual(g.errors,[]);assert.deepEqual(g.failedResponses,[]);await g.close();g=null;save();
  }
  g=await open('after',{width:1366,height:768},false,null,true);const p=g.pg;
  report.touchLaptop=await p.evaluate(()=>({kind:document.body.dataset.hudLayout,fine:matchMedia('(pointer:fine)').matches,touch:navigator.maxTouchPoints,controls:document.getElementById('touchControls').checkVisibility()}));assert.equal(report.touchLaptop.kind,'pc');assert.equal(report.touchLaptop.fine,true);
  const cdp=await g.ctx.newCDPSession(p);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:200,y:500}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(200);report.touchLaptop.afterTouch=await p.locator('#touchControls').evaluate(n=>n.checkVisibility());assert.equal(report.touchLaptop.afterTouch,true);
  await p.keyboard.press('w');report.touchLaptop.afterKeyboard=await p.locator('#touchControls').evaluate(n=>n.checkVisibility());assert.equal(report.touchLaptop.afterKeyboard,false);assert.equal(await p.locator('body').getAttribute('data-hud-layout'),'pc');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:200,y:500}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(150);
  report.touchLaptop.secondTouch=await p.locator('#touchControls').evaluate(n=>n.checkVisibility());assert.equal(report.touchLaptop.secondTouch,true);
  await p.keyboard.press('p');report.touchLaptop.afterPhoneKey=await p.locator('#touchControls').evaluate(n=>n.checkVisibility());assert.equal(report.touchLaptop.afterPhoneKey,false);await p.locator('#phoneClose').click();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:200,y:500}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(150);await p.mouse.move(500,500);
  report.touchLaptop.afterMouse=await p.locator('#touchControls').evaluate(n=>n.checkVisibility());assert.equal(report.touchLaptop.afterMouse,false);
  report.touchLaptop.touchInputAfterMouse=await p.evaluate(async()=>(await import('/js/input.js')).input.isTouch);assert.equal(report.touchLaptop.touchInputAfterMouse,false);
  await p.screenshot({path:path.join(out,'pc-touch-laptop.png')});report.touchLaptop.errors=g.errors;assert.deepEqual(g.errors,[]);await cdp.detach();await g.close();g=null;save();
 }
 if(!process.argv.includes('--pc-only')&&!keysOnly&&!laptopOnly){
  for(const pair of perfPairs)for(const variant of ['before','after']){
    const row={pair,variant};report.perf.push(row);save();g=await open(variant,{width:1280,height:720},true,row);row.tier=g.tier;row.gpu=g.gpu;assert.equal(row.tier,2);
    await g.pg.waitForTimeout(5000);const cpuBefore=cpu();row.sample=await g.pg.evaluate(async()=>{
      const {on}=await import('/js/gamehooks.js');return new Promise((resolve,reject)=>{const frames=[];let last=null;const timeout=setTimeout(()=>{off();reject(Error('180 game frames timed out'));},30000);const off=on('frame',()=>{const now=performance.now();if(last!==null)frames.push(now-last);last=now;if(frames.length<180)return;off();clearTimeout(timeout);const sorted=[...frames].sort((a,b)=>a-b),mean=frames.reduce((a,b)=>a+b,0)/frames.length;resolve({method:'180 actual game frames after scheduler',frames:frames.length,fps:1000/mean,p95:sorted[Math.ceil(sorted.length*.95)-1],meanMs:mean});});});
    });const cpuAfter=cpu();row.hostCpuDuringSample=100*(1-(cpuAfter.idle-cpuBefore.idle)/(cpuAfter.total-cpuBefore.total));row.errors=g.errors;row.valid=row.cpuGate.passed&&g.errors.length===0;assert.deepEqual(g.errors,[]);await g.close();g=null;save();console.log(JSON.stringify(row));
  }
  report.perf.sort((a,b)=>a.pair-b.pair||(['before','after'].indexOf(a.variant)-['before','after'].indexOf(b.variant)));
  report.performanceStatus=report.perf.length===4&&report.perf.every(row=>row.valid)?'passed':'exploratory-busy-host';
 }
 report.status='passed';
}catch(e){report.failure=e.stack;if(g)await g.pg.screenshot({path:path.join(out,'compare-failure.png')}).catch(()=>{});throw e;}
finally{save();await g?.close();for(const s of servers)await new Promise(r=>s.close(r));}
