// One CPU Chromium session, stage + genuine default flag-off boot. Launch/start,
// SW blocking and error/asset checks follow the installed /opt/box/game-shot.mjs
// contract (standalone CLI, no reusable browser export). No second browser/diag.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { createInterface } from 'node:readline/promises';

const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),out=path.resolve(arg('out','/work/evidence/g3d'));
fs.mkdirSync(out,{recursive:true});
const save=(name,value)=>fs.writeFileSync(path.join(out,name),JSON.stringify(value,null,2)+'\n');
const fixtures=JSON.parse(fs.readFileSync(path.join(root,'tests/v2/fixtures/g3d_traces.json'),'utf8')).profiles;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.woff2':'font/woff2','.svg':'image/svg+xml','.ico':'image/x-icon','.jpg':'image/jpeg','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{
  let rel;try{rel=decodeURIComponent(req.url.split('?')[0].split('#')[0]);}catch{res.writeHead(400).end();return;}
  const file=path.resolve(root,'.'+(rel==='/'?'/index.html':rel));
  if(!file.startsWith(root+path.sep)||rel.includes('\0')){res.writeHead(403).end();return;}
  fs.stat(file,(error,st)=>{if(error||!st.isFile()){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Content-Length':st.size,'Cache-Control':'no-store'});fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);});
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--mute-audio','--disk-cache-size=16777216','--disable-features=Translate,MediaRouter,OptimizationHints']});
const dpr=Number(arg('dpr','3'));assert.ok(Number.isFinite(dpr)&&dpr>0&&dpr<=3,'--dpr must be >0 and <=3');
const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:dpr,hasTouch:true,serviceWorkers:'block'});
const requests=[],errors=[],consoleErrors=[],httpErrors=[],denied=[];
let phase='stage',attempt=0;
await context.route('**/*',async route=>{
  const url=route.request().url();if(url.startsWith(origin+'/')||/^(data|blob):/.test(url))return route.continue();
  denied.push({phase,url});await route.abort('blockedbyclient');
});
function observe(page){
  page.on('request',r=>requests.push({phase,url:r.url().replace(origin,'')}));
  page.on('pageerror',e=>errors.push({phase,error:String(e.message)}));
  page.on('console',m=>{if(m.type()==='error')consoleErrors.push({phase,error:m.text()});});
  page.on('response',r=>{if(r.status()>=400)httpErrors.push({phase,status:r.status(),url:r.url().replace(origin,'')});});
  page.on('requestfailed',r=>{const why=r.failure()?.errorText??'failed';if(!/ERR_ABORTED/.test(why))httpErrors.push({phase,status:0,url:r.url().replace(origin,''),error:why});});
}
const page=await context.newPage();observe(page);
const terminal=process.stdin.isTTY?createInterface({input:process.stdin,output:process.stdout}):null;
const summary={chromium:browser.version(),renderer:'CPU SwiftShader; function/counts only, no performance claim',sessions:1,dpr,stage:[],stageLogs:[],lifecycle:[],buoyPixels:null,flagOff:null,diag:null,pass:false};
const fixture=(name,kind)=>fixtures.find(f=>f.name===name&&(!kind||f.context.scenario?.vesselKind===kind));
const stageCall=(method,value)=>page.evaluate(({method,value})=>window.g3dStage[method](value),{method,value});
function audit(snapshot){
  const issues=[],bounds=snapshot.frameBounds,inside=(a,b)=>a.x>=b.x-1&&a.y>=b.y-1&&a.x+a.w<=b.x+b.w+1&&a.y+a.h<=b.y+b.h+1;
  for(const r of snapshot.regions){
    if(!inside(r,bounds))issues.push('HUD outside frame: '+r.id);
    if(r.scrollW>r.clientW+1)issues.push('HUD content overflow: '+r.id);
    if(r.textRects.some(t=>!inside(t,r)))issues.push('HUD text clipped: '+r.id);
    if(snapshot.frame.layout==='port'&&r.h>bounds.h*.28)issues.push('portrait panel taller than 28%: '+r.id);
    const radioChoice=snapshot.frame.layout==='land'&&r.id==='radio';
    if(snapshot.frame.layout!=='pc'&&snapshot.targets.some(t=>t.action===r.id)&&r.lines>(radioChoice?2:1))issues.push('wrapped button: '+r.id);
  }
  for(let i=0;i<snapshot.regions.length;i++)for(let j=i+1;j<snapshot.regions.length;j++){
    const a=snapshot.regions[i],b=snapshot.regions[j];
    if(Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>.5&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>.5)issues.push('HUD overlap: '+a.id+' / '+b.id);
  }
  if(snapshot.frame.layout==='port'){
    for(const p of snapshot.panels)if(p.h>bounds.h*.28)issues.push('portrait panel taller than 28%: '+p.id);
    const readout=snapshot.regions.find(r=>r.id==='pc-pilot-readout'),map=snapshot.regions.find(r=>r.id==='pc-pilot-map');
    if(readout?.lines!==1)issues.push('portrait readout must have one line');
    if(!map||Math.abs(map.w-96)>1||Math.abs(map.h-96)>1||map.x<bounds.x+bounds.w*.65||map.y>bounds.y+bounds.h*.25)issues.push('portrait minimap must be 96px at top-right');
    const sliders=snapshot.ranges.filter(r=>r.id==='rudder'||r.id==='telegraph');
    if(sliders.length===2){
      if(Math.abs(sliders[0].w-sliders[1].w)>.5)issues.push('portrait slider widths differ');
      for(const r of sliders){
        if(Math.abs(r.h-96)>.5)issues.push('portrait slider must be 96px tall: '+r.id);
        if(Math.abs((r.word.y-r.y)-(r.y+r.h-r.input.y-r.input.h))>3)issues.push('portrait slider contents not centred: '+r.id);
      }
    }
  }
  if(snapshot.frame.layout==='land'){
    const radio=snapshot.panels.find(p=>p.id==='pc-pilot-radio'),choices=snapshot.targets.filter(t=>t.action==='radio');
    if(radio&&choices.length>1){
      if(new Set(choices.map(c=>Math.round(c.x))).size!==2)issues.push('landscape radio must have two columns');
      if(radio.h>bounds.h*.3)issues.push('landscape radio taller than 30% of HUD');
    }
  }
  assert.equal(snapshot.buoyMarks.length,snapshot.counts.perProp.filter(p=>p.kind.startsWith('buoy_')).length,'every physical buoy has a batched visual mark');
  for(const b of snapshot.buoyMarks.filter(b=>b.visible)){
    if(b.h<(snapshot.touch?44.9:35.9)||b.w<(snapshot.touch?29.9:23.9))issues.push('buoy mark too small: '+b.id);
  }
  assert.deepEqual(issues,[],'HUD fit: '+JSON.stringify(issues));
  for(const t of snapshot.targets) {
    assert.ok(t.w>=44-.1&&t.h>=44-.1,`small target ${t.action} ${t.w}x${t.h}`);
    assert.ok(t.x>=-.1&&t.y>=-.1&&t.x+t.w<=snapshot.viewport.width+.1&&t.y+t.h<=snapshot.viewport.height+.1,`offscreen target ${t.action}`);
  }
  const overlaps=[];
  for(let i=0;i<snapshot.targets.length;i++)for(let j=i+1;j<snapshot.targets.length;j++) {
    const a=snapshot.targets[i],b=snapshot.targets[j];
    if(Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>.5&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>.5)overlaps.push([a.action,b.action]);
  }
  assert.deepEqual(overlaps,[],'overlapping targets '+JSON.stringify(overlaps));
  const cap={T1:{calls:18,tris:70000,texMiB:6,particles:60,lights:0},T0:{calls:10,tris:25000,texMiB:3,particles:0,lights:0}}[snapshot.profile];
  for(const [k,max]of Object.entries(cap))assert.ok(snapshot.counts[k]<=max,`${snapshot.profile} ${k}: ${snapshot.counts[k]}`);
  assert.ok(snapshot.renderer.calls<=snapshot.counts.calls);assert.ok(snapshot.renderer.tris<=snapshot.counts.tris);
  assert.ok(snapshot.renderer.antialias&&snapshot.renderer.samples>0,'stage shots use MSAA');
  assert.equal(snapshot.renderer.deviceDpr,dpr);assert.equal(snapshot.renderer.pixelRatio,Math.min(dpr,2));
  assert.ok(snapshot.renderer.canvas.w<=960&&snapshot.renderer.canvas.h<=540,'actual framebuffer stays bounded including DPR');
}
function compareBuoyPixels(day,dusk){
  assert.equal(day.gameHour,12);assert.equal(dusk.gameHour,17.5);assert.equal(day.atMs,dusk.atMs);assert.deepEqual(day.canvas,dusk.canvas);
  const samples=day.samples.map(a=>{
    const b=dusk.samples.find(p=>p.id===a.id);assert.ok(b,'same buoy in both views');
    for(const k of ['x','y','w','h'])assert.equal(a[k],b[k],'same framebuffer crop '+a.id);
    let changed=0,brighter=0,absoluteRgbDifference=0;
    for(let i=0;i<a.rgba.length;i+=4){
      const delta=[0,1,2].map(c=>b.rgba[i+c]-a.rgba[i+c]);
      absoluteRgbDifference+=delta.reduce((s,v)=>s+Math.abs(v),0);
      if(Math.max(...delta.map(Math.abs))>=12)changed++;
      if(delta.reduce((s,v)=>s+v,0)>=24)brighter++;
    }
    return {id:a.id,side:a.side,pixels:a.w*a.h,changed,brighter,absoluteRgbDifference};
  });
  const result={hours:[12,17.5],atMs:day.atMs,canvas:day.canvas,samples,pass:['port','stbd'].every(side=>samples.some(s=>s.side===side&&s.changed>=8&&s.brighter>=6))};
  save('buoy-pixel-difference.json',result);assert.ok(result.pass,'both red and green dusk halos must brighten actual framebuffer pixels');return result;
}
async function shot(name,options,untilMs){
  await page.setViewportSize({width:options.w,height:options.h});
  await page.emulateMedia({reducedMotion:options.reduced?'reduce':'no-preference'});
  await stageCall('mount',options);await stageCall('play',{untilMs});
  await page.waitForFunction(()=>[...document.querySelectorAll('link[data-port-css]')].every(n=>n.sheet));
  await stageCall('resize');
  const s=await stageCall('snapshot');s.viewport={width:options.w,height:options.h};
  save('stage-'+name+'.json',s);
  await page.screenshot({path:path.join(out,name+'.png'),scale:'css',timeout:120000});
  audit(s);summary.stage.push({name,viewport:s.viewport,profile:s.profile,phase:s.frame.phase,hull:s.task.hull,radar:s.task.radar,prediction:s.task.prediction,tier:s.tier,gpu:s.gpu,counts:s.counts,renderer:s.renderer});
  console.log('SHOT',name,s.frame.phase,s.profile,s.renderer.calls,s.renderer.tris);return s;
}
async function stageRun(){
  summary.stage=[];summary.stageLogs=[];summary.lifecycle=[];
  await page.goto(origin+'/tools/qa/g3d_stage.html',{waitUntil:'domcontentloaded',timeout:120000});await page.waitForFunction(()=>window.g3dReady,{timeout:120000});
  const disabled=await stageCall('disabled');assert.deepEqual(disabled.before,disabled.after);save('disabled.json',disabled);
  const apprentice=fixture('pilot-hoc_viec-perfect'),small=fixture('pilot-tho-perfect'),large=fixture('pilot-tho_ca-perfect','feeder_120'),tug=fixture('tug-perfect');
  await shot('apprentice-cue',{w:390,h:844,profile:'T1',fixture:apprentice.name},apprentice.events.find(e=>e.payload.c==='buoy').atMs-150);
  await shot('ladder',{w:1280,h:720,profile:'T1',fixture:small.name},small.events[0].atMs-90);
  const channel=await shot('small-channel',{w:844,h:390,profile:'T1',fixture:small.name},small.events[1].atMs+70000);
  // Real keyboard events, command/actual lag, persistent wheel command and centre.
  await page.keyboard.down('a');await stageCall('advance',channel.atMs+1400);await page.keyboard.up('a');await stageCall('advance',channel.atMs+1420);
  const wheel=await stageCall('snapshot');assert.ok(wheel.state.ship.commandRudderDeg<0);assert.notEqual(wheel.state.ship.rudderDeg,wheel.state.ship.commandRudderDeg);assert.equal(wheel.held.length,0);
  await page.keyboard.press('x');await stageCall('advance',channel.atMs+1440);await page.keyboard.press('Tab');
  const changed=await stageCall('snapshot');assert.equal(changed.view,'cam.ship_bridge');
  save('keyboard-wheel-camera.json',{before:channel.state.ship,after:wheel.state.ship,view:changed.view,events:changed.events});
  await shot('large-fog-radar',{w:1280,h:720,profile:'T1',fixture:large.name,vesselKind:'feeder_120'},large.events[1].atMs+60000);
  await shot('berth',{w:390,h:844,profile:'T0',fixture:small.name},small.events.at(-2).atMs+30);
  await shot('tug-point',{w:844,h:390,profile:'T0',fixture:tug.name},tug.events.find(e=>e.payload.c==='force').atMs+2300);
  const reduced=await shot('night-radar-reduced',{w:390,h:844,profile:'T1',reduced:true,fixture:large.name,vesselKind:'feeder_120'},large.events[1].atMs+60000);
  assert.ok(reduced.buoyMarks.every(b=>b.atlasCell>=reduced.buoyMarks.length),'reduced motion uses steady night lights');
  // Fog in landscape and the T0 map fallback remain usable, with the same controls.
  await shot('night-radar-land',{w:844,h:390,profile:'T0',fixture:large.name,vesselKind:'feeder_120'},large.events[1].atMs+60000);
  // Mobile cues and both roles must fit as well as the ordinary channel state.
  await shot('portrait-channel',{w:390,h:844,profile:'T1',fixture:small.name},small.events[1].atMs+70000);
  await shot('land-radio',{w:844,h:390,profile:'T1',fixture:small.name},small.events[2].atMs-100);
  await shot('portrait-radio',{w:390,h:844,profile:'T1',fixture:small.name},small.events[2].atMs-100);
  await shot('land-apprentice',{w:844,h:390,profile:'T0',fixture:apprentice.name},apprentice.events.find(e=>e.payload.c==='buoy').atMs-150);
  await shot('land-ladder',{w:844,h:390,profile:'T1',fixture:small.name},small.events[0].atMs-90);
  await shot('portrait-tug',{w:390,h:844,profile:'T0',fixture:tug.name},tug.events.find(e=>e.payload.c==='force').atMs+2300);
  const dusk=await shot('dusk-buoys',{w:844,h:390,profile:'T1',fixture:small.name,context:{gameHour:17.5}},small.events[1].atMs+70000);
  assert.ok(dusk.buoyMarks.some(b=>b.visible),'dusk marks must actually be in view');
  assert.ok(dusk.buoyMarks.every(b=>b.atlasCell>=dusk.buoyMarks.length),'dusk light atlas must be active');
  // Check the real CSS toggle; compact maps retain their 96px slot while zooming.
  await page.getByRole('button',{name:/Bản đồ/}).click();await stageCall('advance',dusk.atMs+1);
  const expanded=await stageCall('snapshot');expanded.viewport=dusk.viewport;audit(expanded);save('expanded-map.json',expanded);
  const noon=await shot('noon-portrait-buoys',{w:390,h:844,profile:'T1',fixture:small.name,buoyCompare:true,context:{gameHour:12}},small.events[1].atMs+70000);
  const noonPixels=await stageCall('buoyPixels');save('buoy-pixels-12.json',noonPixels);
  const portraitDusk=await shot('dusk-portrait-buoys',{w:390,h:844,profile:'T1',fixture:small.name,buoyCompare:true,context:{gameHour:17.5}},small.events[1].atMs+70000);
  const duskPixels=await stageCall('buoyPixels');save('buoy-pixels-17-5.json',duskPixels);
  assert.deepEqual(noon.state,portraitDusk.state,'same replay and ship pose for pixel comparison');
  assert.deepEqual(noon.counts,portraitDusk.counts,'dusk halo adds no scene allocation');
  assert.deepEqual(noon.renderer,portraitDusk.renderer,'same real renderer counts and resolution');
  summary.buoyPixels=compareBuoyPixels(noonPixels,duskPixels);
  for(const vesselKind of ['cargo_ship_60','cargo_ship_98','feeder_120']){
    const f=vesselKind==='cargo_ship_60'?small:fixture('pilot-tho_ca-perfect',vesselKind);
    await shot('hull-'+vesselKind,{w:640,h:360,profile:'T1',fixture:f.name,vesselKind,preview:true},0);
  }
  for(const f of [apprentice,small,large,tug,fixture('tug-real')]) {
    await stageCall('mount',{fixture:f.name,vesselKind:f.context.scenario?.vesselKind,profile:f.context.role?'T0':'T1'});
    const s=await stageCall('play',{});assert.equal(s.result?.valid,true,JSON.stringify(s.result));
    assert.equal(s.result.quality,1.25);assert.deepEqual(s.events,f.events,'actual mount event stream differs from recorder fixture');
    summary.stageLogs.push({name:f.name,hull:s.task.hull,roleContext:f.context.roleContext?.kind,events:s.events.length,quality:s.result.quality,valid:s.result.valid});
    save('controls-'+f.name+(f.context.scenario?.vesselKind?'-'+f.context.scenario.vesselKind:'')+'.json',{task:s.task,events:s.events,result:s.result,held:s.held,life:s.life});
  }
  for(const reason of ['pointercancel','blur','escape','disconnect','leave']) {
    await stageCall('mount',{fixture:small.name,profile:'T0'});await stageCall('play',{untilMs:small.events[1].atMs+5000});
    await page.keyboard.down('a');
    const s=await stageCall('lifecycle',reason);await page.keyboard.up('a');
    assert.equal(s.held?.length??0,0);if(['escape','disconnect','leave'].includes(reason)){assert.equal(s.frame,null);assert.equal(s.css,0);assert.equal(s.life.inputAcquired,s.life.inputReleased);assert.equal(s.life.cameraAcquired,s.life.cameraReleased);}
    summary.lifecycle.push({reason,frame:s.frame,held:s.held??[],css:s.css,life:s.life});
    await stageCall('dispose');
  }
  await stageCall('mount',{fixture:small.name,profile:'T0',tired:true});await stageCall('play',{});
  const tired=await stageCall('result',1);assert.equal(tired.result.quality,1.25);assert.ok(tired.life.poses.some(p=>p.heavyTaskMul===.9));
  const meter=await page.locator('[role=progressbar]').getAttribute('aria-valuenow');assert.equal(meter,'1');save('needs-and-authoritative.json',{serverQuality:meter,taskScore:tired.result,poses:tired.life.poses});
  await stageCall('dispose');const disposed=await stageCall('snapshot');assert.equal(disposed.css,0);assert.equal(disposed.life.inputAcquired,disposed.life.inputReleased);assert.equal(disposed.life.cameraAcquired,disposed.life.cameraReleased);assert.equal(disposed.life.viewAcquired,disposed.life.viewRestored);
  save('stage-cleanup.json',disposed);save('stage-results.json',{shots:summary.stage,logs:summary.stageLogs,lifecycle:summary.lifecycle});
}
async function flagOff(){
  phase='flag-off';await page.setViewportSize({width:640,height:360});await page.emulateMedia({reducedMotion:'no-preference'});
  await stageCall('shutdown');
  await page.goto(origin+'/index.html?quality=lite&qa=1',{waitUntil:'domcontentloaded',timeout:300000});
  await page.waitForFunction(()=>window.__hp?.teleport,null,{timeout:300000});
  await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return !b||!b.classList.contains('loading');},null,{timeout:300000});
  const entry=await page.evaluate(()=>{
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const visible=e=>e&&!e.disabled&&!e.classList.contains('hidden')&&getComputedStyle(e).display!=='none';
    const solo=document.getElementById('mpSolo');if(visible(solo)){solo.click();return'mpSolo';}
    const start=document.getElementById('startBtn');if(visible(start)){start.click();return'startBtn';}return'none';
  });
  await page.waitForFunction(()=>{const t=document.getElementById('titleScreen');return !t||t.classList.contains('hidden');},null,{timeout:300000});
  await page.screenshot({path:path.join(out,'flag-off.png'),scale:'css',timeout:180000});
  const data=await page.evaluate(()=>{const hp=window.__hp;const last=new Map();for(const e of hp.assetFetchLog?.()??[])if(e?.url)last.set(e.url,e);
    const failed=[...last].filter(([,e])=>e.error).map(([url,e])=>({url,error:e.error}));
    return {tier:hp.tier,gpu:hp.gpu,deviceDpr:devicePixelRatio,pixelRatio:hp.renderer.getPixelRatio(),canvas:{w:hp.renderer.domElement.width,h:hp.renderer.domElement.height},started:document.getElementById('titleScreen')?.classList.contains('hidden'),assets:{urls:last.size,failed},diag:typeof hp.diag==='function'?hp.diag():null,
      boats:(hp.vehicles??[]).map(v=>[v.type,Math.round(v.pos.x),Math.round(v.pos.z),Number(hp.gh(v.pos.x,v.pos.z).toFixed(2)),v.land]),traffic:hp.traffic?.check?.(),stats:hp.traffic?.stats?.(),npc4:hp.npc4?.check?.(),questText:[...document.querySelectorAll('#questList .qprog')].map(e=>e.textContent)};});
  const portRequests=requests.filter(r=>r.phase==='flag-off'&&/\/js\/jobs4\/port\/|\/css\/v2\/port(?:\/|\.css)/.test(r.url));
  assert.deepEqual(portRequests,[]);assert.equal(data.started,true);
  assert.equal(data.deviceDpr,dpr,'real boot retains the emulated DPR');
  const assetHttp=httpErrors.filter(e=>e.phase==='flag-off'&&/\.(?:m?js|glb)(?:[?#]|$)/.test(e.url));
  const flagErrors=errors.filter(e=>e.phase==='flag-off'),flagConsole=consoleErrors.filter(e=>e.phase==='flag-off');
  summary.flagOff={url:'/index.html?quality=lite&qa=1',entry,...data,portRequests,assetHttp,errors:flagErrors,consoleErrors:flagConsole,pass:assetHttp.length===0&&flagErrors.length===0&&flagConsole.length===0&&data.assets.failed.length===0};
  save('flag-off.json',summary.flagOff);
  const problems=[];
  for(const p of data.diag??[])problems.push('diag: '+p);
  for(const [type,x,z,h,land]of data.boats){if(!land&&h>-.6)problems.push(`boat ${type} (${x},${z}) h=${h}`);if(land&&h<.3)problems.push(`land vehicle ${type} (${x},${z}) h=${h}`);}
  const t=data.traffic;if(t){const vehicles=Math.max(1,t.vehicles),walkers=Math.max(1,t.walkers);
    for(const [key,max]of [['wrongSide',.01*vehicles],['offRoad',.01*vehicles],['overlap',.01*vehicles],['wrongWay',0],['walkInBuilding',.01*walkers],['walkOnRoad',.03*walkers],['outside',0]])if(t[key]>max)problems.push(`${key}: ${t[key]} > ${max}`);}
  else problems.push('traffic checks unavailable');
  if(data.npc4&&(data.npc4.invalid.length||data.npc4.overCap))problems.push('NPC4 limits');
  if(!data.stats?.bikes||!data.stats?.cars||!(data.stats?.walkers||data.npc4?.active))problems.push('missing traffic class');
  summary.diag={source:'tools/diag.mjs checks reused in the SAME Chromium session; no second launcher',problems,livePass:problems.length===0,
    limitation:'Standalone diag launcher not run: it opens a second browser. checkHerokit is checked separately; real GPU/anchors belong to H1.'};save('diag-live.json',summary.diag);
  console.log('FLAG_OFF',summary.flagOff.pass,'requests',requests.filter(r=>r.phase==='flag-off').length,'G3',portRequests.length,'DIAG',problems.length);
}
async function checkedStage(){
  for(;;){attempt++;try{
    await stageRun();assert.deepEqual(errors.filter(e=>e.phase==='stage'),[]);assert.deepEqual(consoleErrors.filter(e=>e.phase==='stage'),[]);assert.deepEqual(httpErrors.filter(e=>e.phase==='stage'),[]);return;
  }catch(e){
    save('visual-failed-attempt-'+attempt+'.json',{error:e.stack,errors,consoleErrors,httpErrors,stage:summary.stage});console.error('STAGE FAIL',e.stack);
    if(!terminal)throw e;
    const answer=await terminal.question('Same browser retained. Type retry after repair, or stop: ');if(answer.trim()!=='retry')throw e;
    errors.splice(0);consoleErrors.splice(0);httpErrors.splice(0);
  }}
}
let fatal=null;
try {
  await checkedStage();console.log('STAGE PASS. Images ready for inspection.');
  if(terminal)for(;;){
    const answer=await terminal.question('Type continue for flag-off/diag, or retry to rerun the stage in this browser: ');
    if(answer.trim()!=='retry')break;
    await checkedStage();console.log('STAGE PASS after same-session retry.');
  }
  await flagOff();summary.pass=summary.stage.length===20&&summary.buoyPixels.pass&&summary.flagOff.pass;
}catch(e){fatal=String(e.stack??e);console.error(fatal);}
finally{
  save('browser-network.json',{requests,errors,consoleErrors,httpErrors,denied});save('visual-summary.json',{...summary,attempts:attempt,fatal});
  terminal?.close();await browser.close();await new Promise(resolve=>server.close(resolve));
}
process.exitCode=summary.pass&&!fatal?0:1;
