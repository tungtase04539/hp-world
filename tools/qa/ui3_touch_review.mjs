// Actual WebGL HUD, original reference HTML and real pointer/keyboard regressions.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {openGame} from './launch.mjs';

const port=Number(process.env.HPW_TOUCH_PORT||16420);
const out=path.resolve(process.env.HPW_TOUCH_OUT||'C:/Users/Admin/hp-world-work/phaseD/ui3/q-hud-touch-r1/initial');
const design=path.resolve(process.env.UI3_DESIGN_DIR||'C:/Users/Admin/hp-world-work/design/v3');
fs.mkdirSync(out,{recursive:true});
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg','.woff2':'font/woff2'};
const source=path.resolve('.');
const assetSha=fs.readFileSync('js/assets.js','utf8').match(/ASSETS_SHA = '([^']+)'/)[1];
const audioSha=JSON.parse(fs.readFileSync('content/audio/manifest.json','utf8')).storageSha;
const assetCache=new Map();
export const server=http.createServer((req,res)=>{
  let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1),file=path.resolve(source,name);
  if(name.startsWith('reference/')){
    const key=name.slice(10).replace('.html','');
    if(!/^HUD-[a-zA-Z-]+$/.test(key)){res.writeHead(400).end();return;}
    let body=fs.readFileSync(`${design}/canvas/${key}.dc.html`,'utf8');
    body=body.replace(/<script[\s\S]*?<\/script>/g,'').replace(/<link[^>]+fonts.googleapis[^>]*>/g,'').replace(/<\/?(?:x-dc|helmet)>/g,'');
    for(const [id,img] of Object.entries({c2ac607396db0668d8d78b35994998a6:'hudPhone.jpg',e268b8ebb2c5a4d71e621709130e0a44:'hudDay.jpg',ec0e2f6aff5f7b4d96afe035f23db954:'hudNight.jpg'}))body=body.replaceAll('/_blob/'+id,'/reference-img/'+img);
    body=body.replace('</head>','<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/ui3/fonts.css"></head>');
    res.writeHead(200,{'Content-Type':types['.html']}).end(body);return;
  }
  if(name.startsWith('reference-img/')) file=path.resolve(design,'img',path.basename(name));
  else if(!file.startsWith(source+path.sep)){res.writeHead(403).end();return;}
  try {
    let body;
    if(fs.existsSync(file))body=fs.readFileSync(file);
    else if(/^(assets|assets_lite)\//.test(name)){
      if(!assetCache.has(name))assetCache.set(name,execFileSync('git',['show',`${name.includes('/audio/')?audioSha:assetSha}:${name}`],{maxBuffer:256*1024*1024,stdio:['ignore','pipe','pipe']}));
      body=assetCache.get(name);
    }else throw new Error('Missing file');
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(body);
  }
  catch {res.writeHead(404).end();}
});
await new Promise(r=>server.listen(port,'127.0.0.1',r));
const report={shots:[],checks:[],runs:[]};let g,fixture;
const save=()=>fs.writeFileSync(`${out}/browser.json`,JSON.stringify(report,null,2));
async function contrast(page,selectors) {
  const results=await page.locator(selectors).evaluateAll(list=>{
    const rgb=value=>value.startsWith('#')?[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)):value.match(/[\d.]+/g).slice(0,3).map(Number);
    const luminance=colour=>rgb(colour).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((v,n,i)=>v+n*[.2126,.7152,.0722][i],0);
    const rows=[];
    for(const el of list){
      const style=getComputedStyle(el),rect=el.getBoundingClientRect();if(!rect.width||!rect.height||style.visibility==='hidden')continue;
      let bg=style.backgroundColor,parent=el;
      if(el.classList.contains('wheelQuickItem'))bg=style.getPropertyValue(el.matches('.on,:hover')?'--accent':'--glass-solid').trim();
      else while(bg==='rgba(0, 0, 0, 0)'&&parent.parentElement){parent=parent.parentElement;bg=getComputedStyle(parent).backgroundColor;}
      if(bg==='rgba(0, 0, 0, 0)')continue;
      const a=luminance(style.color),b=luminance(bg);rows.push({id:el.id||el.className,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)});
      if(el.classList.contains('u3-touch-action')){const pseudo=getComputedStyle(el,'::after'),a=luminance(pseudo.color),b=luminance(pseudo.backgroundColor);rows.push({id:el.id+' label',ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)});}
    }
    return rows;
  });
  assert.ok(results.length);for(const row of results)assert.ok(row.ratio>=4.5,JSON.stringify(row));return results;
}
if(process.env.HPW_TOUCH_SERVE_ONLY!=='1')try {
 for(const {mobile,online} of [{mobile:true},{mobile:false},{mobile:true,online:true}].filter(c=>process.env.HPW_TOUCH_ONLINE_ONLY!=='1'||c.online)){
  let initialStorage=null,extra='';
  if(online){
    const {bootTestServer}=await import('../../server/test/helpers/client.mjs');const {guest}=await import('../../server/test/core_util.mjs');
    fixture=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',LIFE_ENABLED:'true'},{ports:{game:16422,admin:16423}});
    const auth=await guest(fixture,'TouchReview');initialStorage={'hp3d.mp.v1':JSON.stringify({[fixture.game]:{refreshToken:auth.refreshToken,account:auth.account}})};extra='&server='+encodeURIComponent(fixture.game);
  }
  g=await openGame({port,mobile,quality:'lite',seed:314159,initialStorage,extra:'&qaTier=1&time=12&timefreeze=1'+extra,blockServiceWorkers:true,viewport:mobile?{width:390,height:844}:{width:1280,height:720}});
  const sourceSha256=Object.fromEntries(['js/ui/touch.js','css/touch.css','js/ui/wheel.js','css/wheel.css'].map(file=>[file,createHash('sha256').update(fs.readFileSync(file)).digest('hex')]));
  const p=g.pg, run={mobile,online:!!online,tier:g.tier,gpu:g.gpu,errors:g.errors,failedResponses:g.failedResponses,sourceSha256};report.runs.push(run);save();
  assert.ok(g.hpReadyMs&&g.startReadyMs,'game starts');
  if(online)await p.waitForFunction(()=>__hp.net?.status().mode==='online',null,{timeout:45000});
  await p.evaluate(async()=>{
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    document.getElementById('rotateDismiss')?.click();
    // Explicit onboarding dismissal through real controls; no progression writes.
    document.querySelector('[data-coach="resident.skip"]')?.click();
    [...document.querySelectorAll('#resident-coach button')].find(b=>/Làm sau|Later/.test(b.textContent))?.click();
  });
  await p.waitForTimeout(3000);
  if(await p.locator('[data-coach="resident.later"]').isVisible())await p.locator('[data-coach="resident.later"]').click();
  const capture=async(name,reference)=>{
    await p.waitForTimeout(700);await p.screenshot({path:`${out}/${name}.png`});
    report.shots.push({actual:`${name}.png`,reference:`${reference}.png`});save();
  };
  for(const [width,height] of mobile?[[390,844],[844,390]]:[[1280,720]]){
    await p.setViewportSize({width,height});
    for(const theme of ['day','night']){
      await p.evaluate(theme=>{__hp.setTime(theme==='day'?.5:22/24);hp3dTheme.setMode('auto');},theme);
      await p.waitForFunction(theme=>document.documentElement.dataset.theme===theme,theme);
      const name=`${online?'online-':''}${width}x${height}-${theme}`;
      const ref=mobile?(height>width?`HUD-Mobile-Portrait-${theme==='day'?'Day':'Night'}`:'HUD-Mobile-Landscape-Day'):`HUD-PC-${theme==='day'?'Day':'Night'}`;
      await capture(name,ref);
      if(mobile){
        const targets=await p.locator('#touchControls button:visible').evaluateAll(list=>list.map(b=>{const r=b.getBoundingClientRect();return {id:b.id,x:r.x,y:r.y,w:r.width,h:r.height,label:b.getAttribute('aria-label')};}));
        for(const b of targets){assert.ok(b.w>=44&&b.h>=44,JSON.stringify(b));assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=width&&b.y+b.h<=height,JSON.stringify(b));assert.ok(b.label);}
        assert.equal(await p.locator('#touchChatT').evaluate(b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),true,'chat must not be covered by a prompt');
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow');
        for(const selector of ['.u3-pc-location','.u3-pc-money','.u3-pc-weather'])assert.equal(await p.locator(selector).isVisible(),true,selector);
        report.checks.push({name,targets,contrast:await contrast(p,'#touchControls button:visible,.hud-objective-open:visible,.u3-pc-money:visible,.u3-pc-location:visible')});save();
      }
      await p.evaluate(async()=>{(await import('/js/ui/wheel.js')).openWheel();});
      await capture(name+'-wheel','HUD-Mobile-Wheel-Day');
      report.checks.push({name:name+'-wheel',contrast:await contrast(p,'#wheel .wheelQuickItem:visible,#wheel .wheelCentre:visible,#wheel .wheelClose:visible,#wheel .wheelNote:visible')});save();
      assert.equal(await p.locator('#wheel .wheelBtn:visible').count(),online?8:3);
      await p.keyboard.press('Escape');
      assert.equal(await p.locator('#wheel').isVisible(),false);
      assert.equal(await p.locator('#hud-pc-menu').isVisible(),false,'Esc closes wheel before city menu');
    }
  }
  if(mobile){
    await p.setViewportSize({width:390,height:844});
    await p.locator('#touchQuickT').tap();await p.locator('#wheel .wheelQuickItem').first().waitFor({state:'visible'});assert.equal(await p.locator('#wheel .wheelQuickItem:visible').count(),online?8:3);
    assert.equal(await p.locator('#touchQuickT').getAttribute('aria-expanded'),'true');
    await p.evaluate(async()=>{const input=await import('/js/input.js');input.consumeJump();input.consumeInteract();});
    await p.locator('#wheelAll').focus();await p.keyboard.press('Space');
    assert.equal(await p.locator('#wheel .wheelSec:visible').count(),online?8:2,'native centre activation preserves all categories');
    assert.equal(await p.evaluate(async()=>(await import('/js/input.js')).consumeJump()),false,'wheel Space must not leak to world jump');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('#touchQuickT').getAttribute('aria-expanded'),'false');
    // Native keyboard activation must toggle run once, without world Space/Enter.
    await p.evaluate(async()=>{const input=await import('/js/input.js');input.consumeJump();input.consumeInteract();});
    await p.locator('#btnRunT').focus();await p.keyboard.press('Space');
    assert.equal(await p.evaluate(()=>__hp.input.run),true);await p.keyboard.press('Space');
    assert.equal(await p.evaluate(()=>__hp.input.run),false);
    assert.equal(await p.evaluate(async()=>(await import('/js/input.js')).consumeJump()),false,'native Space must not leak to world jump');
    await p.locator('#btnRunT').tap();assert.equal(await p.evaluate(()=>__hp.input.run),true);
    await p.locator('#btnRunT').tap();assert.equal(await p.evaluate(()=>__hp.input.run),false);
    // Real CDP touch pointer produces movement; no pose or input fixture.
    const cdp=await g.ctx.newCDPSession(p),start=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:88,y:708,id:1}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:88,y:648,id:1}]});
    await p.waitForTimeout(450);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const end=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
    assert.ok(Math.hypot(end.x-start.x,end.z-start.z)>.1,JSON.stringify({start,end}));
    report.checks.push({realJoystick:{start,end}});save();
    const fallback=await p.locator('#btnJumpT').evaluate(b=>({glass:document.documentElement.dataset.glass,blur:getComputedStyle(b).backdropFilter}));
    assert.equal(fallback.glass,'solid');assert.equal(fallback.blur,'none');report.checks.push({solidFallback:fallback});
    await p.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await p.locator('#btnJumpT').evaluate(b=>getComputedStyle(b).transitionDuration),'0s');
    await p.emulateMedia({reducedMotion:'no-preference'});
    if(!online){
      await p.locator('#btnRideT').tap();await p.waitForFunction(()=>!!__hp.pState.mounted);
      assert.equal(await p.locator('#throttle').isVisible(),true);assert.equal(await p.locator('#btnHorn').isVisible(),true);
      await p.locator('#throttle').focus();await p.keyboard.down('ArrowUp');
      assert.equal(await p.locator('#throttle').getAttribute('aria-valuenow'),'1');await p.keyboard.up('ArrowUp');
      assert.equal(await p.locator('#throttle').getAttribute('aria-valuenow'),'0');
      await p.locator('#ctxBtn').tap();await p.waitForFunction(()=>!__hp.pState.mounted);
      report.checks.push({vehicle:'real call/mount, keyboard throttle release, contextual dismount passed'});
    }else{
      await p.keyboard.press('v');assert.equal(await p.locator('#wheel .wheelBtn:visible').count(),8);
      await p.locator('#wheel .wheelBtn').nth(0).tap();assert.equal(await p.locator('#wheel').isVisible(),false);
      await p.keyboard.press('v');await p.locator('#wheelAll').tap();
      assert.equal(await p.locator('#wheel .wheelSec:visible').count(),8);
      await p.locator('#wheel .wheelSec').first().tap();
      const phrases=await p.locator('#wheel .wheelItem:visible').evaluateAll(list=>list.map(b=>{const r=b.getBoundingClientRect();return {width:r.width,height:r.height};}));
      assert.equal(phrases.length,8);assert.ok(phrases.every(r=>r.width>=44&&r.height>=44),'legacy phrases have real visible CSS boxes');
      await p.screenshot({path:`${out}/online-legacy-phrases.png`});await p.keyboard.press('Escape');
      await p.locator('#touchChatT').tap();assert.equal(await p.locator('#chatBox.open').isVisible(),true);await p.locator('#touchChatT').tap();
      const q=await p.locator('#touchQuickT').boundingBox(),cdp=await g.ctx.newCDPSession(p);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:q.x+q.width/2,y:q.y+q.height/2,id:9}]});
      await p.waitForTimeout(450);assert.equal(await p.locator('#wheel').isVisible(),true);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:195,y:312,id:9}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
      await p.waitForTimeout(450);assert.equal(await p.locator('#wheel').isVisible(),false,'hold-release sends once and does not reopen');
      report.checks.push({online:'real quick phrase action and all eight legacy categories reachable'});
    }
    save();
  }
  // Original reference HTML renders in the same locked Chrome; never used as game background.
  const refPage=await g.ctx.newPage();
  for(const ref of new Set(report.shots.map(s=>s.reference.slice(0,-4)))){
    const portrait=ref.includes('Portrait')||ref.includes('Wheel'),landscape=ref.includes('Landscape');
    await refPage.setViewportSize(portrait?{width:390,height:844}:landscape?{width:844,height:390}:{width:1280,height:720});
    await refPage.goto(`http://127.0.0.1:${port}/reference/${ref}.html`);await refPage.evaluate(()=>document.fonts.ready);
    await refPage.screenshot({path:`${out}/${ref}.png`});
  }
  await refPage.close();assert.deepEqual(g.errors,[]);await g.close();g=null;await fixture?.app.stop();fixture=null;
 }
 report.status='passed';
}catch(e){report.failure=e.stack;if(g)await g.pg.screenshot({path:`${out}/failure.png`}).catch(()=>{});throw e;}
finally{await g?.close();await fixture?.app.stop();await new Promise(r=>server.close(r));save();
 fs.writeFileSync(`${out}/index.html`,`<!doctype html><meta charset="utf-8"><title>H-TOUCH · actual / approved canvas</title><style>body{font:16px sans-serif;background:#eee;color:#222}article>div{display:flex;align-items:start;gap:16px}img{width:min(46vw,640px);height:auto}article{margin:24px}</style>${report.shots.map(s=>`<article><h2>${s.actual}</h2><div><img src="${s.reference}" alt="Approved canvas"><img src="${s.actual}" alt="Actual WebGL game"></div></article>`).join('')}`);
}
