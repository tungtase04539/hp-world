import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
import {createDb} from '../../server/src/db/db.js';
import {createQuest3Store} from '../../server/src/game/quest3_store.js';
import {sleep} from '../../server/test/core_util.mjs';
import {capturePhoneNet} from './ov5_net.mjs';
const f=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),out=f.out;
const result={method:'Four real Chrome contexts (2 desktop, 2 touch), full world + production phone UI/HTTP/PG17. Local identity, saved spawn, earned-wallet/completed-job and one opponent-entry persistence fixtures; all lifecycle commands use real UI/HTTP. Touch is viewport emulation, not a physical phone.',checks:[],screens:[],clients:[],errors:[],consoleErrors:[],commands:[]};
const db=await createDb({driver:'pg',url:'postgres://postgres@127.0.0.1:12362/hp',schema:'game',backgroundOnly:true,poolMax:1});
const {chromium}=await import(PW_URL),pages=[];let browser;
const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(result,null,2));
const check=s=>{result.checks.push(s);save();console.log('PASS',s);};
const language=i=>i%2?'en':'vi';
const root=i=>pages[i].locator('.club-app');
const button=(i,vi,en)=>root(i).getByRole('button',{name:language(i)==='en'?en:vi,exact:true});
const label=(i,vi,en)=>root(i).getByLabel(language(i)==='en'?en:vi,{exact:true});
const state=i=>pages[i].evaluate(()=>ov5FeatureNet.club());
const dismissing=new Set();
async function dismissFeedback(i){if(dismissing.has(i))return;dismissing.add(i);try{for(const selector of ['#demoFeedbackDialog[open]','dialog.demo-dialog[open]']){const d=pages[i].locator(selector);if(await d.isVisible()){await d.getByRole('button',{name:/^(Đóng|Close)$/,exact:true}).click();result.dismissedFeedback=(result.dismissedFeedback||0)+1;save();}}}finally{dismissing.delete(i);}}
async function open(i){await dismissFeedback(i);await pages[i].evaluate(async() =>{const r=await import('/js/phone/registry.js');r.closePhone();r.openPhone('club');});await root(i).waitFor();await sleep(250);}
async function tab(i,vi,en){await dismissFeedback(i);const b=button(i,vi,en);if(i>=2)await b.tap();else await b.click();}
async function shot(i,name){await pages[i].screenshot({path:path.join(out,name+'.png')});result.screens.push(name+'.png');save();}
async function click(i,locator,kind,expected=200){
 await dismissFeedback(i);
 const [r]=await Promise.all([pages[i].waitForResponse(r=>r.url().endsWith('/v1/clubs/command')&&r.request().postDataJSON()?.kind===kind),i>=2?locator.tap():locator.click()]);
 const body=await r.json();result.commands.push({client:i+1,kind,status:r.status(),code:body.error||body.code});save();assert.equal(r.status(),expected,JSON.stringify(body));await sleep(1700);return body;
}
async function snapshot(){return {clubs:(await db.query('SELECT * FROM game.clubs ORDER BY id')).rows,merit:(await db.query('SELECT * FROM game.club_merit ORDER BY account_id')).rows,items:(await db.query('SELECT * FROM game.club_items ORDER BY account_id,item_id')).rows,loadout:(await db.query('SELECT * FROM game.club_loadout ORDER BY account_id,slot')).rows,ledger:(await db.query('SELECT * FROM game.club_ledger ORDER BY id')).rows,wallet:(await db.query('SELECT * FROM game.wallet_ledger ORDER BY id')).rows,events:(await db.query('SELECT * FROM game.club_events ORDER BY id')).rows};}
try{
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding',...gpuChromeArgs()]});
 for(let i=0;i<4;i++){
  const ctx=await browser.newContext({viewport:i<2?{width:1280,height:850}:{width:390,height:844},isMobile:i>=2,hasTouch:i>=2,serviceWorkers:'block'}),auth=f.tokens[i];
  await ctx.addInitScript(({auth,origin,lang})=>{
   if(!localStorage.getItem('hp3d.mp.v1'))localStorage.setItem('hp3d.mp.v1',JSON.stringify({[origin]:{refreshToken:auth.refreshToken,account:auth.account}}));
   localStorage.setItem('hp3d.coach.enabled','false');localStorage.setItem('hp3d.lang',lang);
   localStorage.setItem('hp3d.progress.v1',JSON.stringify({flowers:2,food:true,discovered:['opera']}));
   localStorage.setItem('phocang.identity.v1',JSON.stringify({access_token:auth.fixtureIdentityToken,refresh_token:'fixture-only',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user:{id:auth.account.id,aud:'authenticated',role:'authenticated',is_anonymous:false,app_metadata:{provider:'google',providers:['google']},user_metadata:{}}}));
  },{auth,origin:f.game,lang:language(i)});
  const p=await ctx.newPage();pages.push(p);p.on('pageerror',e=>{result.errors.push({client:i+1,error:e.message,stack:e.stack});save();});
  p.on('console',m=>{if(m.type()==='error'){result.consoleErrors.push({client:i+1,error:m.text(),url:m.location().url});save();}});
  await p.goto('http://127.0.0.1:12360/?quality=lite&qa=1&lang='+language(i)+'&server='+encodeURIComponent(f.game));
  await p.waitForFunction(()=>!!window.__hp,null,{timeout:240000});
  await p.evaluate(async()=>{(await import('/js/i18n.js')).setLang(new URLSearchParams(location.search).get('lang'));for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender=male]')?.click();document.getElementById('startBtn')?.click();__hp.pinQuality(true);});
  await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:60000});
  const decline=p.getByRole('button',{name:/Không đồng ý \/ Tắt|Decline \/ Disable/});if(await decline.isVisible()){await decline.click();await p.keyboard.press('Escape');}
  const later=p.getByRole('button',{name:/^Nhắc lại sau$|^Remind me later$/});if(await later.isVisible())await later.click();
  await p.evaluate(()=>{document.documentElement.lang=new URLSearchParams(location.search).get('lang');document.querySelector('#rotateDismiss')?.click();});
  await capturePhoneNet(p);await open(i);
  result.clients.push({client:i+1,lang:language(i),touch:i>=2,...await p.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}))});
  await shot(i,'01-create-'+(i+1));
 }
 check('four online Chrome clients: desktop/touch, VI/EN');
 const press=async(i,b)=>i>=2?b.tap():b.click();
 const confirmed=async(i,b,kind)=>{await press(i,b);return click(i,root(i).getByRole('dialog').getByRole('button',{name:language(i)==='en'?'Continue':'Tiếp tục',exact:true}),kind);};
 const members=async i=>{await open(i);await tab(i,'Anh em','Members');};
 const row=(i,n)=>root(i).getByRole('article').filter({has:pages[i].getByText('HoiQA'+n,{exact:true})});
 await label(0,'Tên hội','Club name').fill('Hoi Cang QA');await click(0,button(0,'Lập hội','Create club'),'create');
 const cid=(await state(0)).member.club_id;
 for(const i of [1,2]){await members(0);await label(0,'Mã tài khoản','Account ID').fill(f.tokens[i].account.id);await click(0,button(0,'Mời vào hội','Invite'),'invite');await open(i);await click(i,button(i,'Nhận lời mời','Accept invite'),'accept');}
 await label(3,'Tên hội','Club name').fill('Hoi Song QA');await click(3,button(3,'Lập hội','Create club'),'create');const opponent=(await state(3)).member.club_id;
 await members(2);assert.equal(await button(2,'Giải tán Hội','Dissolve club').count(),0);
 const forbidden=await pages[2].evaluate(()=>ov5FeatureNet.club({kind:'disband_prepare',reqId:crypto.randomUUID()}));assert.equal(forbidden.error||forbidden.code,'role_required');
 await members(0);await confirmed(0,row(0,2).getByRole('button',{name:'Trao quyền hội trưởng',exact:true}),'transfer');
 assert.equal((await state(1)).member.role,'leader');await shot(0,'02-transfer');
 await confirmed(0,button(0,'Rời hội','Leave club'),'leave');assert.equal((await state(0)).member,null);
 await members(1);await label(1,'Mã tài khoản','Account ID').fill(f.tokens[0].account.id);await click(1,button(1,'Mời vào hội','Invite'),'invite');await open(0);await click(0,button(0,'Nhận lời mời','Accept invite'),'accept');
 await members(1);await confirmed(1,row(1,1).getByRole('button',{name:'Transfer leadership',exact:true}),'transfer');
 check('leader-only dissolution; transfer both directions and confirmed leave');
 // Fixtures create completed source work and earned wages, not club balances/items.
 for(let n=0;n<4;n++)await db.query("INSERT INTO job_contracts(account_id,offer_id,job_id,status,finished_at,expires_at) VALUES($1,$2,'shipper','done',now(),now()+interval '1 day')",[f.tokens[2].account.id,randomUUID()]);
 await createQuest3Store(db).walletEntry(f.tokens[0].account.id,{key:'fin-disband-earned',source:'job_wage',amount:100000});
 await open(2);await click(2,button(2,'Ghi công việc đã làm','Count completed work'),'weekly');await tab(2,'Đồ hội','Club shop');
 const uniform=root(2).getByRole('article').first();await click(2,uniform.getByRole('button',{name:'Đổi đồ',exact:true}),'buy');await click(2,root(2).getByRole('article').first().getByRole('button',{name:'Dùng đồ này',exact:true}),'equip');
 const beforeKick=await state(2);await members(0);await confirmed(0,row(0,3).getByRole('button',{name:'Mời ra hội',exact:true}),'kick');
 const kicked=await state(2);assert.equal(kicked.member,null);assert.deepEqual(kicked.items,beforeKick.items);assert.deepEqual(kicked.loadout,beforeKick.loadout);assert.equal(kicked.merit,beforeKick.merit);
 await pages[2].waitForTimeout(16000);await shot(2,'03-online-kicked');assert.equal(await button(2,'Lập hội','Create club').count(),1);
 await members(0);await label(0,'Mã tài khoản','Account ID').fill(f.tokens[2].account.id);await click(0,button(0,'Mời vào hội','Invite'),'invite');await open(2);await click(2,button(2,'Nhận lời mời','Accept invite'),'accept');
 await open(0);await label(0,'Tiền trong game','Game money').fill('30000');await click(0,button(0,'Góp quỹ','Contribute'),'donate');
 await click(0,root(0).getByRole('button',{name:/^Thuê mặt tiền/}).first(),'rent');
 const hq=(await state(0)).clubs.find(c=>c.id===cid).headquarters;assert.ok(hq);
 await tab(0,'Đi chơi cùng','Activities');await label(0,'Hoạt động','Activity').selectOption('friendly');await label(0,'Hội giao hữu','Friendly opponent').selectOption(opponent);
 const future=new Date(Date.now()+10000);await label(0,'Giờ hẹn (giờ máy của bạn)','Start (your local time)').fill(new Date(+future-future.getTimezoneOffset()*60000).toISOString().slice(0,19));
 const scheduled=await click(0,button(0,'Đặt lịch','Schedule'),'schedule');
 await db.query('INSERT INTO game.club_entries(event_id,account_id,club_id,finished,score) VALUES($1,$2,$3,true,7)',[scheduled.eventId,f.tokens[3].account.id,opponent]);
 check('online kick updates phone; earned merit/shop/loadout persist; funded HQ and friendly event');
 await members(0);await confirmed(0,button(0,'Giải tán Hội','Dissolve club'),'disband_prepare');
 const challenge=(await state(0)).dissolution;assert.ok(challenge);await label(0,'Nhập đúng tên Hội','Enter the exact club name').fill('wrong');assert.ok(await button(0,'Giải tán vĩnh viễn','Dissolve permanently').isDisabled());
 await label(0,'Nhập đúng tên Hội','Enter the exact club name').fill('Hoi Cang QA');assert.ok(await button(0,'Giải tán vĩnh viễn','Dissolve permanently').isDisabled());await shot(0,'04-countdown-desktop');
 const early=await pages[0].evaluate(({token})=>ov5FeatureNet.club({kind:'disband',reqId:crypto.randomUUID(),token,name:'Hoi Cang QA'}),challenge);assert.equal(early.error||early.code,'confirmation_wait');
 await click(0,button(0,'Hủy giải tán','Cancel dissolution'),'disband_cancel');
 await confirmed(0,row(0,3).getByRole('button',{name:'Trao quyền hội trưởng',exact:true}),'transfer');
 await members(2);await confirmed(2,button(2,'Giải tán Hội','Dissolve club'),'disband_prepare');
 await label(2,'Nhập đúng tên Hội','Enter the exact club name').fill('Hoi Cang QA');await shot(2,'05-countdown-touch');
 const before=await snapshot();const stable=()=>({items:before.items,merit:before.merit,loadout:before.loadout,ledger:before.ledger,wallet:before.wallet});
 await button(2,'Giải tán vĩnh viễn','Dissolve permanently').waitFor({state:'visible'});await pages[2].waitForFunction(()=>[...document.querySelectorAll('.club-app button')].some(b=>b.textContent==='Giải tán vĩnh viễn'&&!b.disabled),null,{timeout:20000});
 // Deliberately lose a committed response, reload, then replay the stored UUID.
 let lost;await pages[2].route('**/v1/clubs/command',async route=>{const body=route.request().postDataJSON();if(body.kind==='disband'){lost=body;await route.fetch();await route.abort('failed');}else await route.continue();});
 await press(2,button(2,'Giải tán vĩnh viễn','Dissolve permanently'));await button(2,'Gửi lại lượt này','Retry this request').waitFor();await pages[2].unroute('**/v1/clubs/command');
 await pages[2].reload();await pages[2].waitForFunction(()=>!!window.__hp,null,{timeout:240000});await pages[2].evaluate(()=>{document.getElementById('startBtn')?.click();document.querySelector('#rotateDismiss')?.click();});await pages[2].waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:120000});await capturePhoneNet(pages[2]);await open(2);
 await click(2,button(2,'Gửi lại lượt này','Retry this request'),'disband');
 assert.ok(lost);const after=await snapshot();assert.deepEqual({items:after.items,merit:after.merit,loadout:after.loadout,ledger:after.ledger,wallet:after.wallet},stable());
 for(const i of [0,1,2]){assert.equal((await state(i)).member,null);await open(i);await shot(i,'06-dissolved-'+(i+1));}
 const archived=after.clubs.find(c=>c.id===cid);assert.ok(archived.dissolved_at);assert.equal(archived.headquarters,null);assert.equal(archived.fund,before.clubs.find(c=>c.id===cid).fund);
 assert.ok(after.events.find(e=>e.id===scheduled.eventId).cancelled_at);await members(3);await tab(3,'Đi chơi cùng','Activities');await shot(3,'07-opponent-cancelled');
 assert.equal((await db.one("SELECT count(*)::int n FROM game.club_log WHERE club_id=$1 AND action='disband'",[cid])).n,1);
 assert.equal((await db.one('SELECT count(*)::int n FROM game.club_receipts WHERE account_id=$1 AND request_id=$2',[f.tokens[2].account.id,lost.reqId])).n,1);
 check('PC cancellation and server countdown; touch dissolution, lost response/reload/retry, personal data/opponent retained');
 fs.writeFileSync(path.join(out,'before-restart.json'),JSON.stringify(after,null,2));fs.writeFileSync(path.join(f.scratch,'restart.request'),'1');
 for(let n=0;n<180&&!fs.existsSync(path.join(f.scratch,'restart.done'));n++)await sleep(500);assert.equal(fs.readFileSync(path.join(f.scratch,'restart.done'),'utf8'),'ok');
 assert.deepEqual(await snapshot(),after);await pages[2].waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:120000});await open(2);assert.equal((await state(2)).member,null);await shot(2,'08-restart-archive');check('exact archive, personal inventories, ledgers and events survive production server restart');
 result.unexpectedConsoleErrors=result.consoleErrors.filter(e=>!(/\/v1\/clubs\/command$/.test(e.url)&&/(status of (403|409)|net::ERR_FAILED)/.test(e.error)));
 assert.deepEqual(result.errors,[]);assert.deepEqual(result.unexpectedConsoleErrors,[]);result.status='PASS';
}catch(e){result.status='FAIL';result.error=e.stack;process.exitCode=1;for(const [i,p]of pages.entries())try{await shot(i,'failure-'+(i+1));}catch{}}
finally{await browser?.close();await db.close();save();}
