import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {prepareCase,assertCraneLayout} from '../../tools/qa/g3c_shots.mjs';
import {sample,switchCamera,assertCab,assertContainerClear,assertTransientClear} from './fixtures/nx09/layout.mjs';
import {restoreStalePlacement} from './fixtures/nx09/stale_placement.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const out=path.join(process.env.NX09_OUT||path.join(os.tmpdir(),'nx09'),process.env.NX09_RUN||'test');fs.mkdirSync(out,{recursive:true});
const write=(name,value)=>fs.writeFileSync(path.join(out,name),JSON.stringify(value,null,2)+'\n');

test('NX09 disabled/default/aborted mounts allocate no DOM, CSS, scene or input',async t=>{
  let mountCrane;
  try{({mountCrane}=await import('../../js/jobs4/port/crane.js'));}
  catch(e){if(e?.code==='ERR_MODULE_NOT_FOUND'&&/'three'/.test(e.message)){t.skip('crane.js needs a bare "three" resolver (node_modules/three)');return;}throw e;}
  const controller=new AbortController();controller.abort();const original=globalThis.document;
  let accesses=0,domAccesses=0;globalThis.document=new Proxy({},{get(){domAccesses++;throw Error('inactive mount allocated DOM/CSS');}});
  try{
    assert.equal(mountCrane().root,null);
    for(const mode of ['default','disabled','aborted']){
      const options=new Proxy({},{get(_t,k){if(k==='enabled')return mode==='aborted';if(k==='signal')return controller.signal;accesses++;throw Error('inactive mount accessed '+String(k));}});
      const m=mountCrane(options);assert.equal(m.root,null);assert.equal(m.snapshot(),null);m.update();m.resize();m.setWeather();m.showSignal();m.setResult();m.dispose();m.dispose();
    }
    assert.equal(accesses,0);assert.equal(domAccesses,0);
  }finally{globalThis.document=original;}
});

test('nx09_crane_portrait production stage: measured brackets, rotation, real cab and replay parity',{timeout:220000},async t=>{
  if(!process.env.G3C_SESSION){t.skip('NX09 needs the shared game-shot CDP owner (G3C_SESSION)');return;}
  const session=JSON.parse(fs.readFileSync(process.env.G3C_SESSION,'utf8'));
  const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
  const browser=await chromium.connectOverCDP(session.cdpURL);
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
  const page=await context.newPage(),errors=[],hashes={},pending=[],cases=[],replays=[];let provider=false;
  const save=()=>write('rects.json',{cases,errors,hashes});
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());if(/\/(?:crane\.(?:js|css)|g3c_stage\.html)(?:\?|$)/.test(r.url())){const url=new URL(r.url()),key=(provider?'project-provider:':'')+url.pathname+url.search;pending.push(r.body().then(b=>{hashes[key]=sha(b);}).catch(e=>errors.push(String(e))));}});
  page.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText??''))errors.push(r.url()+' '+r.failure()?.errorText);});
  try{
    const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
    if(process.env.NX09_RUNTIME_SOURCE){const body=fs.readFileSync(process.env.NX09_RUNTIME_SOURCE);await page.route('**/js/jobs4/port/crane.js',r=>r.fulfill({body,contentType:'text/javascript',headers:{'Cache-Control':'no-store'}}));hashes.mutation=sha(body);}
    await page.goto(session.stageURL+'?nx09='+encodeURIComponent(process.env.NX09_RUN||'test'),{waitUntil:'networkidle',timeout:90000});await page.waitForFunction(()=>!!window.g3cQA);
    const viewports=[['portrait',{width:390,height:844}],['landscape',{width:844,height:390}],['pc',{width:1280,height:720}]];
    const scenarios=[['controls',{profile:'T1',rank:'hoc_viec',hour:12,outside:true}],['mid-lift',{profile:'T1',rank:'hoc_viec',hour:12,outside:true,trace:'perfect',until:18000}],['touchdown',{profile:'T1',rank:'hoc_viec',hour:12,outside:true,trace:'perfect',until:252671}],['night',{profile:'T1',rank:'tho_ca',hour:21,size:'c40',outside:true,trace:'night',until:5100}]];
    // Save ALL raw rectangles and labelled captures before the first geometry
    // assertion, including the original portrait-controls clipped corner.
    for(const [view,viewport] of viewports)for(const [scenario,config] of scenarios){
      const name=view+'-'+scenario;await prepareCase(page,{name,viewport,config});
      cases.push({name,camera:'outside',...await sample(page)});save();
      if(view==='portrait'&&scenario==='touchdown'){
        await page.evaluate(async()=>{const feedback=document.querySelector('[data-port-slot="feedback"]');await Promise.all(feedback.getAnimations().map(a=>a.finished.catch(()=>{})));g3cQA.frame();});
        cases.push({name:name+'-animation-end',camera:'outside',...await sample(page)});save();
      }
      if((scenario==='controls'||(view==='portrait'&&['touchdown','night'].includes(scenario)))&&!process.env.NX09_NO_SHOTS){await page.screenshot({path:path.join(out,name+'.png'),timeout:45000});await page.locator('[data-port-slot="stage"]').screenshot({path:path.join(out,name+'-crop.png'),timeout:45000});}
      cases.push({name:name+'-cab',camera:'cab',...await switchCamera(page,'cab')});save();
      if(view==='portrait'&&scenario==='touchdown'&&!process.env.NX09_NO_SHOTS){await page.screenshot({path:path.join(out,name+'-cab.png'),timeout:45000});await page.locator('[data-port-slot="stage"]').screenshot({path:path.join(out,name+'-cab-crop.png'),timeout:45000});}
      cases.push({name:name+'-return',camera:'outside',...await switchCamera(page,'outside')});save();
    }
    // Frozen simulation time deliberately exercises resize invalidation rather
    // than allowing the 10 Hz simulation-clock cache to repair stale geometry.
    await prepareCase(page,{viewport:viewports[0][1],config:scenarios[1][1]});
    await switchCamera(page,'cab');await switchCamera(page,'outside');
    for(const [view,viewport] of [viewports[1],['landscape-same-layout',{width:896,height:414}],viewports[1],viewports[0],['portrait-same-layout',{width:412,height:900}],viewports[0],viewports[2],['pc-same-layout',{width:1366,height:768}],viewports[2],viewports[0],viewports[1],viewports[0]]){
      await page.setViewportSize(viewport);await page.evaluate(()=>g3cQA.resize());
      cases.push({name:'rotation-'+view+'-'+cases.length,camera:'outside',...await sample(page)});save();
    }
    // Exercise the supplied camera.project contract using the very same camera
    // object/pose as the unchanged stage's Three fallback. Release the old scene
    // before entering this fresh document; keep the one owner throughout.
    await page.evaluate(()=>g3cQA.shutdown());provider=true;
    const adapter=fs.readFileSync(new URL('./fixtures/nx09/project_camera.mjs',import.meta.url));
    await page.route('**/js/jobs4/port/crane.js',r=>r.fulfill({body:adapter,contentType:'text/javascript',headers:{'Cache-Control':'no-store'}}));
    await page.goto(session.stageURL+'?nx09-provider',{waitUntil:'networkidle',timeout:90000});await page.waitForFunction(()=>!!window.g3cQA);
    for(const [view,viewport] of viewports)for(const [scenario,config] of [scenarios[0],scenarios[3]]){
      const name='provider-'+view+'-'+scenario;await prepareCase(page,{viewport,config});
      cases.push({name,camera:'outside',...await sample(page)});save();
      cases.push({name:name+'-cab',camera:'cab',...await switchCamera(page,'cab')});save();
      cases.push({name:name+'-return',camera:'outside',...await switchCamera(page,'outside')});save();
    }
    await prepareCase(page,{viewport:viewports[0][1],config:scenarios[1][1]});
    await page.evaluate(()=>{const app=document.getElementById('app');app.style.transformOrigin='0 0';app.style.transform='translate(3px, 5px) scale(1.125)';g3cQA.resize();});
    cases.push({name:'scaled-host-mid-lift',camera:'outside',...await sample(page)});save();
    await page.evaluate(()=>{document.getElementById('app').style.transform='none';g3cQA.resize();});
    for(const mode of ['perfect','average','sloppy','night']){
      await prepareCase(page,{viewport:viewports[2][1],config:mode==='night'?scenarios[3][1]:scenarios[0][1]});
      const result=await page.evaluate(async mode=>{
        // Re-enter so the fixture is the entire event stream, without QA toggles.
        g3cQA.setup(mode==='night'?{rank:'tho_ca',trace:'night',hour:21}:{rank:'hoc_viec',hour:12});
        g3cQA.feed(mode,mode==='night'?5100:480000);
        const {cranePlugin}=await import('/js/shared/v2/jobs/port/crane.js');
        const {createCraneReplay}=await import('/js/shared/v2/jobs/port/crane_physics.js');
        const events=g3cQA.events(),task=g3cQA.task(),mounted=g3cQA.snapshot(),replay=createCraneReplay(task);replay.enqueue(events);
        let r=replay.drainTo(mode==='night'?5100:480000);while(!r.caughtUp)r=replay.advance(0);
        return {mode,events,state:mounted.state,replayedState:{...r.state,cues:undefined},score:cranePlugin.score(events,task)};
      },mode);replays.push(JSON.parse(JSON.stringify(result)));write('replays.json',replays);
    }
    const disposal=await page.evaluate(()=>{const a=g3cQA.dispose(),b=g3cQA.dispose();return {a,b,roots:document.querySelectorAll('.pc-port').length,css:document.querySelectorAll('link[data-port-css]').length};});write('teardown.json',disposal);
    await Promise.all(pending);save();
    // This is intentionally first: base red must identify actual clipped corner
    // geometry with the shipped checker, never a missing helper/import failure.
    for(const c of cases){
      if(c.camera==='outside')assertCraneLayout(c.layout,c.name);
      else assertCab(c,c.name);
      assertContainerClear(c.layout,c.name);
      assertTransientClear(c.layout,c.name);
      assert.ok(c.snapshot.buttons.every(b=>b.w>=44&&b.h>=44),c.name+' >=44px controls');
      assert.equal(c.layout.predictor.visible,c.name.includes('night')?false:true,c.name+' predictor rank policy');
      if(c.name.includes('touchdown'))assert.equal(c.snapshot.state.landed,true);
      if(c.name.includes('mid-lift'))assert.equal(c.snapshot.state.locked,true);
      c.layout.brackets.forEach((r,i)=>{if(r.visible)assert.equal(r.text,String(i+1),c.name+' numbered world corner');});
    }
    for(const r of replays){assert.deepEqual(r.state,r.replayedState,r.mode+' production mount/replay state');if(r.mode!=='night')assert.equal(r.score.valid,true,r.mode+' valid score');}
    if(process.env.NX09_PARITY_BASE)assert.deepEqual(replays,JSON.parse(fs.readFileSync(process.env.NX09_PARITY_BASE,'utf8')),'base/final event, score and state parity');
    assert.equal(disposal.roots,0);assert.equal(disposal.css,0);assert.equal(disposal.a.life.input,disposal.a.life.released);assert.equal(disposal.a.life.camera,disposal.a.life.restored);assert.deepEqual(disposal.a.life,disposal.b.life);
    assert.deepEqual(errors,[]);
  }finally{
    save();await page.evaluate(()=>g3cQA.shutdown()).catch(()=>{});await context.close();await browser.close();
    assert.ok((await fetch(session.cdpURL+'/json/version')).ok,'test disconnect leaves owner alive');
  }
});

test('NX09 unchanged geometry checker rejects the restored defective placement',{timeout:90000},async t=>{
  if(!process.env.G3C_SESSION){t.skip('NX09 negative variant needs the shared CDP owner (G3C_SESSION)');return;}
  const source=fs.readFileSync(new URL('../../js/jobs4/port/crane.js',import.meta.url),'utf8'),mutated=restoreStalePlacement(source);
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'nx09-stale-')),copy=path.join(temp,'crane.js');fs.writeFileSync(copy,mutated);
  const session=JSON.parse(fs.readFileSync(process.env.G3C_SESSION,'utf8')),{chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
  const browser=await chromium.connectOverCDP(session.cdpURL),context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}}),page=await context.newPage();
  try{
    const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
    await page.route('**/js/jobs4/port/crane.js',r=>r.fulfill({body:fs.readFileSync(copy),contentType:'text/javascript',headers:{'Cache-Control':'no-store'}}));
    await page.goto(session.stageURL+'?nx09-negative',{waitUntil:'networkidle'});await page.waitForFunction(()=>!!window.g3cQA);
    await prepareCase(page,{viewport:{width:390,height:844},config:{profile:'T1',rank:'hoc_viec',hour:12,outside:true}});
    const measured=await sample(page);write('negative.json',{productionHash:sha(source),mutationHash:sha(mutated),...measured});
    fs.writeFileSync(path.join(out,'negative-crane.js'),mutated);
    assert.equal(measured.layout.brackets.filter(r=>r.visible).length,4);
    assert.ok(measured.layout.brackets.every(r=>r.width===24&&r.height===24));
    assert.throws(()=>assertCraneLayout(measured.layout,'portrait-controls'),/portrait-controls corner-1 clipped outside stage/);
  }finally{await page.evaluate(()=>g3cQA.shutdown()).catch(()=>{});await context.close();await browser.close();fs.rmSync(temp,{recursive:true,force:true});assert.ok((await fetch(session.cdpURL+'/json/version')).ok);}
});
