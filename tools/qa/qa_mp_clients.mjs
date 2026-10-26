import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {bootTestServer} from '../../server/test/helpers/client.mjs';
import {guest} from '../../server/test/core_util.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/qa/QA-MP/multiplayer';
fs.mkdirSync(out,{recursive:true});
const report={method:'Four independent real Chrome contexts, local PGlite/HTTP/WS. Returning full-account age/play/position/onboarding/wallet fixture; synthetic microphone. Not a continuous new-player run.',checks:[],failures:[],errors:[],screens:[]};
let s,g;const contexts=[],pages=[];
const save=()=>fs.writeFileSync(out+'/result.json',JSON.stringify(report,null,2));
const shot=async(p,name)=>{await p.screenshot({path:out+'/'+name+'.png'});report.screens.push(name+'.png');save();};
const check=async(name,fn)=>{console.log('START',name);try{await fn();report.checks.push(name);}catch(e){report.failures.push({name,error:e.stack});await shot(pages[0],'failure-'+report.failures.length);}save();};
const phone=(p,id)=>p.evaluate(async id=>(await import('/js/phone/registry.js')).openPhone(id),id);
try{
 s=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',LIFE_ENABLED:'true',HP_VOICE_ENABLED:'true',HP_VOICE_LOCAL_TEST:'true',ALLOWED_ORIGINS:'http://127.0.0.1:10740',PUBLIC_WS_URL:'ws://127.0.0.1:10741/play'},{ports:{game:10741,admin:10742}});
 const accounts=[];
 for(let i=0;i<4;i++){
  const who=await guest(s,'BanPho'+(i+1));accounts.push(who);
  await s.app.db.query("UPDATE accounts SET kind='full',created_at=now()-interval '40 days',trust_since=now()-interval '40 days',play_seconds=10000,last_play_at=now() WHERE id=$1",[who.account.id]);
  await s.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',500000,500000,1)",[who.account.id,crypto.randomUUID()]);
  const spawn=process.env.QA_MP_SPAWN==='mall'?{x:-182.02056648741222+i*.7,z:85.88553822875814}:{x:-24+i*1.2,z:109};
  await s.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0 WHERE account_id=$3',[spawn.x,spawn.z,who.account.id]);
  await s.app.db.query('INSERT INTO onboarding(account_id,step,finished) VALUES($1,13,true)',[who.account.id]);
  const storage={'hp3d.mp.v1':JSON.stringify({[s.game]:{refreshToken:who.refreshToken,account:who.account}})};
  let p;
  if(i===0){g=await openGame({port:10740,quality:'lite',initialStorage:storage,extra:'&server='+encodeURIComponent(s.game),viewport:{width:1280,height:800},chromeArgs:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});p=g.pg;}
  else{
   const ctx=await g.br.newContext({viewport:{width:1280,height:800}});contexts.push(ctx);
   await ctx.addInitScript(entries=>{for(const[k,v]of Object.entries(entries))localStorage.setItem(k,v);},storage);
   p=await ctx.newPage();p.on('pageerror',e=>report.errors.push({client:i+1,message:e.message}));
   await p.goto('http://127.0.0.1:10740/?quality=lite&qa=1&server='+encodeURIComponent(s.game));
   await p.waitForFunction(()=>window.__hp?.teleport,null,{timeout:120000});
   await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();});
  }
  pages.push(p);p.setDefaultTimeout(12000);
  await p.waitForFunction(()=>__hp.net.status().conn==='live',null,{timeout:45000});await p.waitForTimeout(1300);
  await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();[...document.querySelectorAll('#story3-panel button')].find(b=>/^(Đóng|Close)$/.test(b.textContent.trim()))?.click();document.querySelector('[data-coach="resident.later"]')?.click();});
  await p.evaluate(async()=>{const r=await import('/js/phone/registry.js');const remove=r.registerPhoneApp({id:'qa-mp-probe',title:{vi:'QA'},icon:'assets/uikit/icons/quest.svg',solo:false,mount(host,ctx){window.qaMpContext=ctx;}});r.openPhone('qa-mp-probe');r.closePhone();remove();});
  report['client'+(i+1)]=await p.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,status:__hp.net.status(),position:{x:__hp.pState.pos.x,z:__hp.pState.pos.z}}));
  await shot(p,'client-'+(i+1));
 }
 await check('four players visible to each other',async()=>{for(const p of pages)await p.waitForFunction(()=>__hp.net.players().length>=3,null,{timeout:20000});report.peerCounts=await Promise.all(pages.map(p=>p.evaluate(()=>__hp.net.players().length)));});
 await check('record native frame samples with four rendered clients',async()=>{
  report.frames=await Promise.all(pages.map(p=>p.evaluate(async()=>{const rows=[];let previous=performance.now();for(let i=0;i<120;i++)await new Promise(r=>requestAnimationFrame(t=>{rows.push(t-previous);previous=t;r();}));rows.sort((a,b)=>a-b);return {tier:__hp.tier,gpu:__hp.gpu,p50:rows[60],p95:rows[114],max:rows.at(-1),samples:rows.length};})));
 });
 await check('four-way moderated street chat',async()=>{for(const p of pages){await p.evaluate(()=>__hp.net.say('Xin chào!'));await p.waitForTimeout(350);}for(const p of pages)await p.waitForFunction(()=>__hp.net.chatLines().filter(l=>l.text.includes('Xin chào!')).length>=3);await shot(pages[0],'street-chat');});
 await check('friend code redeemed and reciprocal contacts',async()=>{
  const code=await pages[0].evaluate(()=>qaMpContext.net.social.http.makeCode());assert.equal(code.ok,true);report.friendCodeFields=Object.keys(code);
  const r=await pages[1].evaluate(code=>qaMpContext.net.social.http.redeem(code,{confirm:true}),code.code);assert.equal(r.ok,true,JSON.stringify(r));
  for(const p of pages.slice(0,2)){const r=await p.evaluate(()=>qaMpContext.net.social.http.friends());assert.ok(r.friends?.length>0,JSON.stringify(r));await phone(p,'contacts');}
  await shot(pages[1],'contacts');
 });
 await check('club created and three guests join',async()=>{
  await phone(pages[0],'club');await pages[0].getByLabel('Tên hội',{exact:true}).fill('Ban Pho Cang');await pages[0].getByRole('button',{name:'Lập hội',exact:true}).click();
  await pages[0].getByText(/Ban Pho Cang ·/).first().waitFor();
  const state=await pages[0].evaluate(()=>qaMpContext.net.club()),id=state.member.club_id;
  for(let i=1;i<4;i++){assert.equal((await pages[0].evaluate(target=>qaMpContext.net.club({kind:'invite',target,reqId:crypto.randomUUID()}),accounts[i].account.id)).ok,true);assert.equal((await pages[i].evaluate(clubId=>qaMpContext.net.club({kind:'accept',clubId,reqId:crypto.randomUUID()}),id)).ok,true);}
  await phone(pages[0],'club');await shot(pages[0],'club-four');report.clubMembers=(await pages[0].evaluate(()=>qaMpContext.net.club())).members?.length;
 });
 await check('phone applications render',async()=>{for(const id of ['maps','contacts','messages','wallet','quests','club','talents']){await phone(pages[0],id);await pages[0].waitForTimeout(600);await shot(pages[0],'phone-'+id);}});
 await check('two city clients enter and share mall interior (spawn fixture documented)',async()=>{
  const door=await pages[0].evaluate(()=>__hp.interior.places.find(p=>p.kind==='mall'));
  const walk=async p=>{
   await p.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();});
   if(await p.evaluate(t=>Math.hypot(__hp.pState.pos.x-t.x,__hp.pState.pos.z-t.z)<=5,door)){
    await p.evaluate(t=>__hp.interior.enter(t),door);await p.waitForFunction(()=>__hp.interior.active,null,{timeout:15000});return;
   }
   const route=await p.evaluate(async t=>(await import('/js/map2/index.js')).previewRoute(t),door);
   assert.ok(route?.points?.length,'route to mall');
   const until=Date.now()+180000;
   try{for(const target of [...route.points.map(p=>({x:p[0],z:p[1]})),door]){
    while(true){const distance=await p.evaluate(t=>{const h=__hp,dx=t.x-h.pState.pos.x,dz=t.z-h.pState.pos.z,d=Math.hypot(dx,dz),yaw=h.camYaw();h.input.run=false;h.input.forward=d>2.5?(-Math.sin(yaw)*dx-Math.cos(yaw)*dz)/d:0;h.input.right=d>2.5?(Math.cos(yaw)*dx-Math.sin(yaw)*dz)/d:0;return d;},target);if(distance<=2.5)break;if(Date.now()>until)throw Error('walk to mall blocked');await p.waitForTimeout(100);}
   }}finally{await p.evaluate(()=>{__hp.input.forward=__hp.input.right=0;});}
   await p.waitForTimeout(1200);await p.evaluate(t=>__hp.interior.enter(t),door);await p.waitForFunction(()=>__hp.interior.active,null,{timeout:15000});
  };
  await Promise.all(pages.slice(0,2).map(walk));
  for(const p of pages.slice(0,2))await p.waitForFunction(()=>__hp.interior.snapshot?.people?.length>=2);
  const ids=await Promise.all(pages.slice(0,2).map(p=>p.evaluate(()=>__hp.interior.snapshot.roomId)));assert.equal(ids[0],ids[1]);
  await shot(pages[0],'shared-mall-a');await shot(pages[1],'shared-mall-b');
  for(const p of pages.slice(0,2))await p.evaluate(()=>__hp.interior.leave());
 });
 await check('day and night residents render',async()=>{
  const p=pages[2];await p.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();const h=__hp;h.teleport(h.pState.pos.x,h.pState.pos.z,Math.PI,.2,10);h.setTime(12/24);});await p.waitForTimeout(1500);await shot(p,'residents-day');
  await p.evaluate(()=>__hp.setTime(21/24));await p.waitForTimeout(1500);await shot(p,'residents-night');
 });
 await check('group mission entry and authority',async()=>{
  const p=pages[0];await phone(p,'talents');report.groupEntry=await p.evaluate(()=>({text:document.querySelector('[data-coach="app.talents"]')?.innerText,buttons:[...document.querySelectorAll('[data-coach="app.talents"] button')].map(b=>b.textContent)}));
  report.groupCommand=await p.evaluate(async()=>{const state=await qaMpContext.net.talents.state();return qaMpContext.net.talents.command({apiVersion:1,kind:'group_create',missionId:'dinner',ranked:false,expectedRevision:state.revision,reqId:crypto.randomUUID()});});await shot(p,'group-entry');assert.equal(report.groupCommand.ok,true,JSON.stringify(report.groupCommand));
 });
 await check('basic proximity voice with synthetic microphone and RTP',async()=>{
  for(const p of pages.slice(0,2)){await p.evaluate(async()=>{qaMpContext.net.voice.proximity(true);await qaMpContext.net.voice.enable();qaMpContext.net.voice.focus(true);qaMpContext.net.voice.hold(true);});}
  for(const p of pages.slice(0,2))await p.waitForFunction(()=>qaMpContext.net.voice.snapshot().peers.some(p=>p.state==='connected'),null,{timeout:25000});
  await pages[0].waitForTimeout(3000);report.voice=await Promise.all(pages.slice(0,2).map(p=>p.evaluate(async()=>{const v=qaMpContext.net.voice.snapshot();return {snapshot:{microphone:v.microphone,proximity:v.proximity,error:v.error,peers:v.peers,policy:{enabled:v.policy.enabled,provider:v.policy.provider}},rtp:(await qaMpContext.net.voice.stats()).flatMap(r=>r.stats.filter(s=>s.type==='inbound-rtp').map(s=>({packetsReceived:s.packetsReceived,bytesReceived:s.bytesReceived})))};})));
  assert.ok(report.voice.every(v=>v.rtp.some(r=>r.bytesReceived>0)),'received audio RTP in both directions');
 });
 await check('fourth client offline then reconnects with same account',async()=>{
  const p=pages[3],id=await p.evaluate(()=>qaMpContext.net.economyAccountId());await p.context().setOffline(true);await p.evaluate(()=>__hp.net.drop());await p.waitForFunction(()=>__hp.net.status().conn!=='live',null,{timeout:20000});await p.waitForTimeout(6500);report.offline=await p.evaluate(()=>__hp.net.status());await shot(p,'offline');
  await p.context().setOffline(false);await p.waitForFunction(()=>__hp.net.status().conn==='live',null,{timeout:45000});assert.equal(await p.evaluate(()=>qaMpContext.net.economyAccountId()),id);await p.waitForFunction(()=>__hp.net.players().length>=3);await shot(p,'reconnected');
 });
 report.errors.push(...g.errors);report.finished=true;
}catch(e){report.fatal=e.stack;process.exitCode=1;}finally{save();for(const ctx of contexts)await ctx.close();await g?.close();await s?.app.stop();}
if(report.failures.length)process.exitCode=1;
