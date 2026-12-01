import fs from 'node:fs';
import assert from 'node:assert/strict';
import { startServer,FEATURES } from '../../server/src/main.js';
import { testConfig } from '../../server/test/helpers/client.mjs';
import { nullLogger } from '../../server/src/log.js';
import { guest,connectPlayer } from '../../server/test/core_util.mjs';
import { PW_URL } from './pw.mjs';
import { gpuChromeArgs } from './gpulock.mjs';
import { openGame } from './launch.mjs';
const out='phaseD/ld/home_review';fs.mkdirSync(out,{recursive:true});
const functionalOnly=process.env.HPW_FUNCTIONAL_ONLY==='1';
const report={errors:[],checks:[],screens:[]};let app,browser,pulse;
const record=name=>{report.checks.push(name);console.log('PASS',name);};
try{
  if(!process.argv.includes('--solo')) {
  const config=testConfig({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',ALLOWED_ORIGINS:'http://127.0.0.1:10010',PUBLIC_WS_URL:'ws://127.0.0.1:10011/play'});
  app=await startServer({config,log:nullLogger,ports:{game:10011,admin:10012},features:[['qa/staging',{register:a=>a.provide('quest3Staging',true)}],...FEATURES]});
  const s={app,game:'http://127.0.0.1:10011',ws:'ws://127.0.0.1:10011'};
  const authA=await guest(s,'ChuNha'),authB=await guest(s,'BanGhe');
  const A=await connectPlayer(s,'ChuNha',{auth:authA}),B=await connectPlayer(s,'BanGhe',{auth:authB});
  pulse=setInterval(()=>{A.c.ping(1);B.c.ping(1);},1000);
  await app.db.query("INSERT INTO friends(account_id,friend_id,fno,via) VALUES($1,$2,1,'code'),($2,$1,1,'code')",[authA.account.id,authB.account.id]);
  await app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',500000,500000,1)",[authA.account.id,crypto.randomUUID()]);
  const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11',...gpuChromeArgs()]});
  async function page(auth,viewport){const p=await browser.newPage({viewport});p.on('pageerror',e=>report.errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource:'))report.errors.push(m.text());});p.on('response',r=>{if(r.status()>=400&&!(r.url().endsWith('/v1/homes/room')&&[403,409].includes(r.status())))report.errors.push(`HTTP ${r.status()} ${r.url()}`);});await p.addInitScript(f=>window.homeFixture=f,{origin:s.game,id:auth.account.id,token:auth.accessToken});await p.goto('http://127.0.0.1:10010/home-review.html');await p.getByRole('button',{name:'Vào nhà',exact:true}).waitFor();return p;}
  const a=await page(authA,{width:1280,height:850}),b=await page(authB,{width:390,height:844});
  await a.getByRole('button',{name:'Mua đồ nội thất',exact:true}).click();await a.getByRole('button',{name:'Nội thất',exact:true}).click();await a.getByRole('button',{name:'Mua',exact:true}).first().click();await a.getByRole('button',{name:'Đã sở hữu',exact:true}).waitFor();record('D1 paid furniture purchase from phone wallet');
  await a.evaluate(()=>openPhone('home'));await a.getByRole('button',{name:'Đặt / di chuyển đồ',exact:true}).click();await a.getByRole('button',{name:'Cất đồ',exact:true}).waitFor();
  await a.getByRole('button',{name:/Xoay:/}).click();await a.getByRole('button',{name:'Đặt / di chuyển đồ',exact:true}).click();await a.waitForFunction(()=>document.getElementById('phoneScreen').textContent.includes('90°'));record('grid placement and rotation persist');
  await a.evaluate(()=>openPhone('contacts'));await a.getByRole('button',{name:'Mời tới nhà',exact:true}).first().click();
  await a.evaluate(()=>openPhone('home'));await a.getByRole('button',{name:'Vào nhà',exact:true}).click();await a.locator('.homeRoom').waitFor();
  await b.evaluate(()=>openPhone('contacts'));await b.getByRole('button',{name:'Ghé nhà',exact:true}).first().click();await b.locator('.homeRoom').waitFor();
  await a.waitForFunction(()=>game.home.snapshot.people.length===2);record('two real authenticated WS sessions join through Contacts and see each other');
  await b.getByRole('button',{name:'Chào nhanh',exact:true}).click();await a.locator('.homeChat').getByText(/Xin chào!/).waitFor();record('moderated proximity chat between two clients');
  await a.getByRole('button',{name:'→',exact:true}).click();await a.getByRole('button',{name:'→',exact:true}).click();await a.getByRole('button',{name:'↓',exact:true}).click();await a.getByRole('button',{name:'↓',exact:true}).click();await a.waitForFunction(()=>game.home.snapshot.people.some(p=>p.seat==='home_chair'));record('chair seating server-confirmed');
  await b.waitForFunction(()=>game.home.snapshot.people.some(p=>p.seat==='home_chair'));
  if(!functionalOnly) report.render=await a.evaluate(()=>({tier:game.tier,gpu:game.renderer.getContext().getParameter(game.renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),calls:game.renderer.info.render.calls,triangles:game.renderer.info.render.triangles,enterMs:game.home.enterMs}));
  for(const [p,name] of [[a,'online-owner.png'],[b,'online-guest-mobile.png']]){await p.screenshot({path:`${out}/${name}`});report.screens.push(name);}
  await a.getByRole('button',{name:'Chặn',exact:true}).click();await b.waitForFunction(()=>!game.home.active);record('owner block ejects guest and revokes next admission');
  const blocked=await app.get('homes').room(authB.account.id,{action:'join',target:authA.account.id}).then(()=>false,e=>e.message==='home_private');assert.ok(blocked);
  await a.evaluate(()=>{const original=game.net.home;game.net.home=async(path,body,...args)=>{const r=await original(path,body,...args);if(body?.action==='move')await new Promise(resolve=>window.resumeHomeMove=resolve);return r;};});
  await a.getByRole('button',{name:'→',exact:true}).click();await a.waitForFunction(()=>!!window.resumeHomeMove);
  await a.getByRole('button',{name:'Ra phố',exact:true}).click();await a.evaluate(()=>resumeHomeMove());await a.waitForTimeout(100);assert.equal(await a.evaluate(()=>game.home.active),false);record('exit returns immediately and delayed movement cannot reopen the room');
  await browser.close();browser=null;clearInterval(pulse);await app.stop();app=null;
  }
  const g=await openGame({port:10010,quality:'lite',viewport:{width:1000,height:750}});
  try{
    report.errors.push(...g.errors);await g.pg.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();(await import('/js/phone/registry.js')).openPhone('home');});
    await g.pg.evaluate(()=>{const v=__hp.vehicles.find(v=>v.type==='motorbike');__hp.teleport(v.pos.x+1.5,v.pos.z,0);});
    await g.pg.getByRole('button',{name:'Đặt / di chuyển đồ',exact:true}).click();await g.pg.getByRole('button',{name:'Cất đồ',exact:true}).waitFor();
    await g.pg.getByRole('button',{name:'Vào nhà',exact:true}).click();
    report.entryState=await g.pg.evaluate(()=>({active:__hp.home.active,toast:document.getElementById('toast')?.textContent,home:document.querySelector('.homeRoom')?.outerHTML.slice(0,300)}));
    await g.pg.locator('.homeRoom').waitFor();
    await g.pg.keyboard.press('KeyE');assert.equal(await g.pg.evaluate(()=>!!__hp.pState.mounted),false);record('interior E cannot mount a street vehicle parked at the return position');
    await g.pg.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await g.pg.getByLabel('Tin nhắn trong nhà').count(),0);if(!functionalOnly) report.solo=await g.pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,enterMs:__hp.home.enterMs,doors:__hp.home.doors.length,layout:__hp.home.snapshot.layout,calls:__hp.renderer.info.render.calls,triangles:__hp.renderer.info.render.triangles}));
    await g.pg.screenshot({path:out+'/solo-main.png'});report.screens.push('solo-main.png');await g.pg.getByRole('button',{name:'Ra phố',exact:true}).click();
    if(!functionalOnly) { report.maxScene=await g.pg.evaluate(async()=>{
      const {createHomeScene}=await import('/js/home_scene.js'),{FURNITURE}=await import('/js/shared/home.js');
      const stress=createHomeScene(),spots=[[1,1],[3,1],[6,1],[1,4],[4,4],[7,5]];
      try{stress.update({layout:FURNITURE.map((item,i)=>({item:item.id,x:spots[i][0],z:spots[i][1],rotation:0})),people:Array.from({length:9},(_,i)=>({x:i,z:8,seat:null}))});stress.render(__hp.renderer);return {tier:__hp.tier,gpu:__hp.gpu,calls:__hp.renderer.info.render.calls,triangles:__hp.renderer.info.render.triangles};}finally{stress.dispose();}
    });assert.ok(report.maxScene.calls<=128&&report.maxScene.triangles<=10000);record('all six furniture pieces and nine residents stay inside the low-tier room budget'); }
    await g.pg.evaluate(()=>__hp.home.enter());await g.pg.waitForFunction(()=>__hp.home.active);assert.equal(await g.pg.evaluate(()=>__hp.home.snapshot.layout.length),1);record('real game solo saves locally, reopens furniture, hides guest/chat controls');
    await g.pg.evaluate(()=>__hp.home.leave());
    const reopened=await g.ctx.newPage();await reopened.goto('http://127.0.0.1:10010/home-review.html');await reopened.getByRole('button',{name:'Cất đồ',exact:true}).waitFor();await reopened.getByRole('button',{name:'Vào nhà',exact:true}).click();await reopened.waitForFunction(()=>game.home.active);assert.equal(await reopened.evaluate(()=>game.home.snapshot.layout.length),1);await reopened.close();record('solo furniture survives a fresh document on the same origin');
  }catch(e){report.entryFailure=await g.pg.evaluate(()=>({active:__hp.home.active,toast:document.getElementById('toast')?.textContent,body:document.body.textContent.slice(-1500)}));await g.pg.screenshot({path:out+'/failure-solo.png'});throw e;}finally{await g.close();}
  assert.deepEqual(report.errors,[]);if(!functionalOnly)assert.ok(report.solo.enterMs<2000);if(report.render)assert.ok(report.render.enterMs<2000);
}catch(e){report.failure=e.stack;throw e;}finally{clearInterval(pulse);await browser?.close();await app?.stop();fs.writeFileSync(`${out}/results.json`,JSON.stringify(report,null,2));fs.writeFileSync(`${out}/quick_review.html`,'<!doctype html><meta charset="utf-8"><title>Nhà riêng — xem nhanh</title><style>body{background:#092a2e;color:#fff3db;font:16px sans-serif}img{max-width:95vw;max-height:85vh}</style><h1>Nhà riêng và ghé nhà bạn</h1>'+report.screens.map(s=>`<h2>${s}</h2><img src="${s}">`).join(''));}
