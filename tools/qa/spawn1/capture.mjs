import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';

const phase=process.argv[2]||'after',after=phase.startsWith('after'),group=phase==='after-group';
if(!after){const {register}=await import('node:module');register('./base_loader.mjs',import.meta.url);}
const {bootTestServer}=await import('../../../server/test/helpers/client.mjs');
const {guest,connectPlayer}=await import('../../../server/test/core_util.mjs');
const {inYard}=await import('../../../js/nq/site.js');
const {chromium}=await import(PW_URL);
const root=path.resolve(after?'E/dist':'E/dist-base');
const out='/Users/macstudio/hp-world-work/jobs-out/SPAWN_SHARED';
fs.mkdirSync(out,{recursive:true});
const report={phase,version:JSON.parse(fs.readFileSync(path.join(root,'version.json'))),runs:[],pageErrors:[],complete:false};
const save=()=>fs.writeFileSync(path.join(out,phase+'.json'),JSON.stringify(report,null,2)+'\n');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.glb':'model/gltf-binary','.ogg':'audio/ogg'};
const web=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
  if(rel==='favicon.ico'){res.writeHead(204).end();return;}
  const file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)||rel.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');
  fs.createReadStream(file).on('error',()=>res.writeHead(404).end()).pipe(res);
});
let server,browser,bot,deadline;const contexts=[];
async function open(tier,account,label,offline=false){
  const context=await browser.newContext({viewport:tier===1?{width:390,height:844}:{width:1280,height:800},isMobile:tier===1,hasTouch:tier===1,deviceScaleFactor:1,serviceWorkers:'block'});contexts.push(context);
  const origin='http://127.0.0.1:'+web.address().port;
  await context.route('**/*',route=>{
    const u=new URL(route.request().url());return [origin,server.game].includes(u.origin)?route.continue():route.abort();
  });
  if(account)await context.addInitScript(({origin,refreshToken,account})=>{
    localStorage.setItem('hp3d.mp.v1',JSON.stringify({[origin]:{refreshToken,account}}));
  },{origin:server.game,refreshToken:account.refreshToken,account:account.account});
  const page=await context.newPage();page.setDefaultTimeout(30000);
  const row={label,tier,errors:[],shots:[]};report.runs.push(row);
  page.on('pageerror',e=>{row.errors.push(e.message);report.pageErrors.push(label+': '+e.message);save();});
  console.log('OPEN '+label);
  await page.goto(origin+`/index.html?qa=1&qaTier=${tier}&entry2=0&assetsrc=pages&memtour=0&nq2011sync=0&time=10.5&timefreeze=1&server=`+encodeURIComponent(offline?'off':server.game),{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.__hp?.pState&&__hp.world?.lmProc?.built?.thptnq,null,{timeout:240000});
  await page.evaluate(()=>{
    for(const d of document.querySelectorAll('dialog.demo-dialog[open]'))d.close();
  });
  assert.equal(await page.locator('[aria-labelledby="nq-role-title"]').isVisible(),false,'first arrival must not cover Play');
  const portrait=page.locator('#rotateDismiss');if(await portrait.isVisible()){await portrait.click();row.dismissedRotationPrompt=true;}
  const appearance=page.locator('#appearanceChoice [data-gender="male"]');if(await appearance.isVisible())await appearance.click();
  await page.locator('#startBtn').click();row.startedByPointer=true;
  await page.evaluate(()=>{__hp.pinQuality(true);__hp.setPR(1);});
  if(!offline)await page.waitForFunction(()=>__hp.net?.status().conn==='live'&&__hp.net.status().started,null,{timeout:90000});
  await page.waitForFunction(()=>document.querySelector('#titleScreen')?.classList.contains('hidden'),null,{timeout:90000});
  const dismiss=page.locator('#rotateDismiss');if(await dismiss.isVisible()&&!await page.locator('[aria-labelledby="nq-role-title"]').isVisible())await dismiss.click();
  await page.waitForTimeout(1500);
  row.gpu=await page.evaluate(()=>__hp.gpu);assert.match(row.gpu,/Apple|Metal/i);assert.doesNotMatch(row.gpu,/SwiftShader|llvmpipe|software/i);
  row.actualTier=await page.evaluate(()=>__hp.tier);assert.equal(row.actualTier,tier);
  row.spawn=await page.evaluate(()=>({x:__hp.pState.pos.x,y:__hp.pState.pos.y,z:__hp.pState.pos.z,yaw:__hp.pState.yaw}));
  row.dialog=await page.locator('[aria-labelledby="nq-role-title"]').isVisible();
  const shot=async suffix=>{const file=`${phase}-${label}-${suffix}.jpg`;await page.screenshot({path:path.join(out,file),type:'jpeg',quality:87,timeout:30000});row.shots.push(file);save();};
  await shot('arrival');save();console.log('READY '+label+' '+JSON.stringify({spawn:row.spawn,dialog:row.dialog}));
  return {context,page,row,shot};
}
try{
  server=await bootTestServer({INVITE_REQUIRED:'false',TRANSPORT:'ws',HP_VOICE_ENABLED:'false',QUEST3_ENABLED:'false',DEMO_PUBLIC:'false'});
  await new Promise(resolve=>web.listen(0,'127.0.0.1',resolve));
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,timeout:60000,
    args:[...gpuChromeArgs(),'--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  deadline=setTimeout(()=>{report.error='capture deadline';save();void browser?.close();},15*60000);
  const accounts=await Promise.all(['Lan Anh','Minh An','Hai An','Nguoi Cu'].map(n=>guest(server,n)));
  await server.app.db.query('UPDATE characters SET pos_x=-10.7,pos_z=75.6,yaw=1 WHERE account_id=$1',[accounts[3].account.id]);
  const pc=await open(3,accounts[0],'pc'),phone=await open(1,accounts[1],'phone');
  const third=group?await open(3,accounts[2],'third'):null;
  if(!third){bot=await connectPlayer(server,'Hai An',{auth:accounts[2]});report.third={hint:bot.join.spawnHint,spawn:bot.welcome.spawn};}
  const arrivals=third?[pc,phone,third]:[pc,phone];
  for(const h of arrivals){
    assert.equal(inYard(h.row.spawn.x,h.row.spawn.z),after);
    assert.equal(h.row.dialog,after);
    if(after){
      await h.page.waitForFunction(()=>__hp.net.status().conn==='live'&&__hp.net.players().filter(p=>p.drawn).length>=2&&__hp.net.status().ra.n1>=2,null,{timeout:60000});
      if(group){
        await h.page.locator('[aria-labelledby="nq-role-title"] [data-role="student"]').click();
        await h.shot('identity');
      }
      await h.page.locator('[aria-labelledby="nq-role-title"] [data-action="close"]').click();
      const rotate=h.page.locator('#rotateDismiss');if(await rotate.isVisible())await rotate.click();
      await h.page.waitForTimeout(1200);
      h.row.visible=await h.page.evaluate(()=>__hp.net.players().map(p=>({netId:p.netId,x:p.x,z:p.z,drawn:p.drawn})));
      h.row.net=await h.page.evaluate(()=>{const s=__hp.net.status();return {mode:s.mode,conn:s.conn,visible:s.visible,correct:s.correct,ra:s.ra};});
      assert.equal(h.row.net.conn,'live');assert.ok(h.row.visible.filter(p=>p.drawn).length>=2,'both other fresh players are drawn');
      await h.shot('together');
      if(group){
        // Use the ordinary camera controls; player positions remain server-selected.
        const turn=await h.page.evaluate(()=>{
          const p=__hp.pState.pos,others=__hp.net.players();
          const x=others.reduce((n,q)=>n+q.x,0)/others.length,z=others.reduce((n,q)=>n+q.z,0)/others.length;
          const target=Math.atan2(x-p.x,z-p.z)-Math.PI,d=target-__hp.camYaw();
          return -Math.atan2(Math.sin(d),Math.cos(d))/.0052;
        });
        await h.page.locator('#scene').dispatchEvent('pointerdown',{pointerId:42,clientX:100,clientY:300});
        await h.page.evaluate(dx=>{
          window.dispatchEvent(new PointerEvent('pointermove',{pointerId:42,clientX:100+dx,clientY:340}));
          window.dispatchEvent(new PointerEvent('pointerup',{pointerId:42,clientX:100+dx,clientY:340}));
        },turn);
        await h.page.waitForTimeout(1500);await h.shot('group-view');
        h.row.camera={controls:'pointer drag',positionUnchanged:true};
      }
      const stable=await h.page.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
      assert.ok(Math.hypot(stable.x-h.row.spawn.x,stable.z-h.row.spawn.z)<.25,'real scene collision leaves the spawn stable');
    }
  }
  if(!third)assert.equal(inYard(report.third.spawn.x,report.third.spawn.z),after);
  for(const h of arrivals)await h.context.close();await bot?.c.close();bot=null;
  if(!group){
  const returning=await open(3,accounts[3],'returning');
  assert.ok(Math.hypot(returning.row.spawn.x+10.7,returning.row.spawn.z-75.6)<.2);assert.equal(returning.row.dialog,false);
  await returning.context.close();
  for(const tier of [3,1]){
    const solo=await open(tier,null,'solo-'+tier,true);assert.equal(inYard(solo.row.spawn.x,solo.row.spawn.z),after);assert.equal(solo.row.dialog,after);await solo.context.close();
  }
  }
  assert.deepEqual(report.pageErrors,[]);report.complete=true;save();console.log('SPAWN1_CAPTURE_PASS '+phase);
}catch(e){report.error=e.message;save();throw e;}
finally{
  clearTimeout(deadline);await Promise.allSettled(contexts.map(c=>c.close()));await bot?.c.close();await browser?.close();
  web.closeAllConnections();await new Promise(resolve=>web.close(resolve));await server?.app.stop();
}
