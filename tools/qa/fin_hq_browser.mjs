// Four real clients against the disposable production image; no API mocks.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
import {capturePhoneNet} from './ov5_net.mjs';
import {createDb} from '../../server/src/db/db.js';
import {createQuest3Store} from '../../server/src/game/quest3_store.js';
import {HQ_ITEMS} from '../../js/shared/club_headquarters.js';
import {QUICK_PHRASES} from '../../js/shared/quickchat.js';
import {sleep} from '../../server/test/core_util.mjs';
const f=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),out=f.out;
const result={method:'Production Compose/PG17/CAPACITY=100; four real Chrome worlds (2 PC,2 touch), VI/EN; signed local identities, source job/earned-wallet and saved-door-position fixtures. No Club level/fund/layout/receipt injection. Tests use actual UI and HTTP.',phase:'flow',checks:[],screens:[],clients:[],errors:[],consoleErrors:[],commands:[]};
const db=await createDb({driver:'pg',url:'postgres://postgres@127.0.0.1:12322/hp',schema:'game',backgroundOnly:true,poolMax:1});
const {chromium}=await import(PW_URL),pages=[];let browser;
const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(result,null,2));
const check=s=>{result.checks.push(s);save();console.log('PASS',s);};
const en=i=>i%2===1,tr=(i,vi,eng)=>en(i)?eng:vi;
const root=i=>pages[i].locator('.club-app'),room=i=>pages[i].locator('.interiorRoom');
const btn=(i,vi,eng,host=root(i))=>host.getByRole('button',{name:tr(i,vi,eng),exact:true});
const field=(i,vi,eng,host=root(i))=>host.getByLabel(tr(i,vi,eng),{exact:true});
const state=i=>pages[i].evaluate(()=>ov5FeatureNet.club());
const snap=i=>pages[i].evaluate(()=>__hp.interior.snapshot);
async function shot(i,name){await pages[i].screenshot({path:path.join(out,name+'.png')});result.screens.push(name+'.png');save();}
async function dismiss(i){await pages[i].evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))if(d.id==='demoFeedbackDialog'||d.classList.contains('demo-dialog'))d.close();});}
async function tap(i,loc){await dismiss(i);if(i>=2)await loc.tap();else await loc.click();}
async function open(i){await dismiss(i);await pages[i].evaluate(async()=>{const r=await import('/js/phone/registry.js');r.closePhone();r.openPhone('club');});await root(i).waitFor();await sleep(400);}
async function command(i,loc,kind,path='/v1/clubs/command',expected=200){const [r]=await Promise.all([pages[i].waitForResponse(r=>r.url().endsWith(path)&&(r.request().postDataJSON()?.kind||r.request().postDataJSON()?.action)===kind),tap(i,loc)]);const b=await r.json();result.commands.push({client:i+1,kind,status:r.status(),error:b.error||b.code});save();assert.equal(r.status(),expected,JSON.stringify(b));await sleep(1700);return b;}
async function enter(i,guest=false,expected=200){await open(i);await command(i,btn(i,guest?'Ghé trụ sở':'Vào trụ sở',guest?'Visit headquarters':'Enter headquarters'),'join','/v1/interiors',expected);if(expected===200){await room(i).waitFor();await pages[i].waitForFunction(()=>__hp.interior.active);}}
async function leave(i){await tap(i,room(i).getByRole('button',{name:tr(i,'Ra phố','Back to the street'),exact:true}));await room(i).waitFor({state:'detached'});}
async function controls(i){const d=room(i).locator('details');if(!await d.evaluate(n=>n.open))await tap(i,d.locator('summary'));}
async function boot(i,reload=false){const p=pages[i];if(reload)await p.reload();else await p.goto('http://127.0.0.1:12320/?quality=lite&qa=1&lang='+tr(i,'vi','en')+'&server='+encodeURIComponent(f.game));await p.waitForFunction(()=>!!window.__hp,null,{timeout:120000});await p.evaluate(async()=>{(await import('/js/i18n.js')).setLang(new URLSearchParams(location.search).get('lang'));for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender=male]')?.click();document.getElementById('startBtn')?.click();__hp.pinQuality(true);document.querySelector('#rotateDismiss')?.click();});await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:90000});await capturePhoneNet(p);await open(i);}
async function persistent(){return {club:await db.one('SELECT name,level,notice,headquarters,lease_until FROM game.clubs'),layout:(await db.query('SELECT * FROM game.club_hq_layout ORDER BY club_id')).rows,guests:(await db.query('SELECT * FROM game.club_hq_guests ORDER BY account_id')).rows};}
try{
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding',...gpuChromeArgs()]});
 for(let i=0;i<4;i++){
  const ctx=await browser.newContext({viewport:i<2?{width:1280,height:850}:{width:390,height:844},isMobile:i>=2,hasTouch:i>=2,serviceWorkers:'block'}),auth=f.tokens[i];
  await ctx.addInitScript(({auth,origin,lang})=>{if(!localStorage.getItem('hp3d.mp.v1'))localStorage.setItem('hp3d.mp.v1',JSON.stringify({[origin]:{refreshToken:auth.refreshToken,account:auth.account}}));localStorage.setItem('hp3d.coach.enabled','false');localStorage.setItem('hp3d.lang',lang);localStorage.setItem('hp3d.progress.v1',JSON.stringify({flowers:2,food:true,discovered:['opera']}));localStorage.setItem('phocang.identity.v1',JSON.stringify({access_token:auth.fixtureIdentityToken,refresh_token:'fixture-only',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+7200,expires_in:7200,user:{id:auth.account.id,aud:'authenticated',role:'authenticated',is_anonymous:false,app_metadata:{provider:'google',providers:['google']},user_metadata:{}}}));},{auth,origin:f.game,lang:tr(i,'vi','en')});
  const p=await ctx.newPage();pages.push(p);p.on('pageerror',e=>{result.errors.push({client:i+1,error:e.message,stack:e.stack});save();});p.on('console',m=>{if(m.type()==='error'){result.consoleErrors.push({client:i+1,error:m.text(),url:m.location().url,phase:result.phase,time:new Date().toISOString()});save();}});await boot(i);result.clients.push({client:i+1,lang:tr(i,'vi','en'),touch:i>=2,...await p.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}))});
 }
 check('four full-world Chrome clients live, PC/touch VI/EN');
 await field(0,'Tên hội','Club name').fill('Hoi Ben Cang');await command(0,btn(0,'Lập hội','Create club'),'create');
 await tap(0,btn(0,'Anh em','Members'));await field(0,'Mã tài khoản','Account ID').fill(f.tokens[1].account.id);await command(0,btn(0,'Mời vào hội','Invite'),'invite');await open(1);await command(1,btn(1,'Nhận lời mời','Accept invite'),'accept');
 await field(0,'Bảng tin hội','Club notice').fill('Hen anh em tai tru so luc 19 gio');await command(0,btn(0,'Đăng bảng tin','Post notice'),'notice');
 for(let n=0;n<200;n++)await db.query("INSERT INTO job_contracts(account_id,offer_id,job_id,status,finished_at,expires_at) VALUES($1,$2,'shipper','done',now(),now()+interval '1 day')",[f.tokens[0].account.id,randomUUID()]);
 await createQuest3Store(db).walletEntry(f.tokens[0].account.id,{key:'fin-hq-source-earned',source:'job_wage',amount:600000});
 await open(0);for(let n=0;n<2;n++)await command(0,btn(0,'Ghi công việc đã làm','Count completed work'),'weekly');for(let n=0;n<5;n++){await field(0,'Tiền trong game','Game money').fill('100000');await command(0,btn(0,'Góp quỹ','Contribute'),'donate');}
 await command(0,root(0).getByRole('button',{name:/^Thuê mặt tiền/}).first(),'rent');
 for(let level=1;level<=10;level++){
  if(level>1){await open(0);await command(0,btn(0,'Nâng cấp hội','Upgrade club'),'upgrade');}
  await enter(0);await controls(0);const s=await snap(0);assert.equal(s.club.level,level);assert.equal(await field(0,'Đồ đã mở','Unlocked furniture',room(0)).locator('option').count(),level);
  await field(0,'Đồ đã mở','Unlocked furniture',room(0)).selectOption(HQ_ITEMS[level-1].id);await field(0,'Vị trí X','Position X',room(0)).fill(String(4+((level-1)%5)*4));await field(0,'Vị trí Z','Position Z',room(0)).fill(level<=5?'4':'11');await tap(0,btn(0,'Thêm vào bố trí','Add to layout',room(0)));await command(0,btn(0,'Lưu bố trí','Save layout',room(0)),'hq_layout','/v1/interiors');assert.equal((await snap(0)).club.layout.items.length,level);await shot(0,'level-'+String(level).padStart(2,'0'));if(level<10)await leave(0);
 }
 check('levels 1–10 upgraded through real Club UI; every unlocked item saved and rendered, revision persisted');
 await controls(0);for(const [x,z]of [[6,4],[10,4],[14,4],[18,4],[22,4],[4,14],[8,14],[12,14],[16,14],[20,14]]){await field(0,'Đồ đã mở','Unlocked furniture',room(0)).selectOption('bench');await field(0,'Vị trí X','Position X',room(0)).fill(String(x));await field(0,'Vị trí Z','Position Z',room(0)).fill(String(z));await tap(0,btn(0,'Thêm vào bố trí','Add to layout',room(0)));}await command(0,btn(0,'Lưu bố trí','Save layout',room(0)),'hq_layout','/v1/interiors');assert.equal((await snap(0)).club.layout.items.length,20);check('full 20-item layout accepted through production HTTP body limit');
 await enter(1);assert.equal((await snap(0)).roomId,(await snap(1)).roomId);assert.equal(await room(1).locator('details').count(),0);for(let n=0;n<2;n++)await command(1,room(1).getByRole('button',{name:'→',exact:true}),'move','/v1/interiors');await sleep(2000);assert.equal((await snap(0)).people.length,2);assert.equal((await snap(0)).people.find(p=>p.account_id===f.tokens[1].account.id).x,4);check('two real members share one room and see authoritative movement; member cannot decorate');
 await controls(0);await field(0,'Mã tài khoản khách','Guest account code',room(0)).fill(f.tokens[2].account.id);await command(0,btn(0,'Mời khách 24 giờ','Invite guest for 24 hours',room(0)),'hq_invite','/v1/interiors');await enter(2,true);for(let n=0;n<2;n++)await command(2,room(2).getByRole('button',{name:'↓',exact:true}),'move','/v1/interiors');await sleep(2000);for(const i of [0,1,2]){const s=await snap(i);assert.equal(s.people.length,3);assert.equal(s.club.notice,'Hen anh em tai tru so luc 19 gio');assert.equal(s.people.find(p=>p.account_id===f.tokens[2].account.id).z,9);}assert.equal(await room(2).locator('details').count(),0);await shot(1,'shared-room-en-desktop');await shot(2,'shared-room-vi-touch');
 await enter(3,true,403);assert.equal(await pages[3].evaluate(()=>__hp.interior.active),false);await shot(3,'outsider-denied-en-touch');check('24-hour invited touch guest joins same room; all three see people and bulletin; outsider refused 403');
 await field(2,'Tin nhắn trong phòng','Room message',room(2)).fill(QUICK_PHRASES[0].vi);const chatResponse=pages[2].waitForResponse(r=>r.url().endsWith('/v1/interiors/chat'));await tap(2,btn(2,'Gửi','Send',room(2)));assert.equal((await chatResponse).status(),200);await room(1).locator('.interiorChat').getByText(QUICK_PHRASES[0].vi,{exact:false}).waitFor();check('touch guest sends room chat; desktop member receives it through production chat authority');
 // Ambiguous transport: actual server commits, response is dropped, same UUID retried.
 await controls(0);await field(0,'Màu phòng','Room colour',room(0)).selectOption('#e2aa46');const rev=(await snap(0)).club.layout.revision;let lost;
 await pages[0].route('**/v1/interiors',async route=>{if(route.request().postDataJSON()?.action==='hq_layout'){lost=route.request().postDataJSON();await route.fetch();await route.abort('failed');}else await route.continue();});await tap(0,btn(0,'Lưu bố trí','Save layout',room(0)));await sleep(500);await pages[0].unroute('**/v1/interiors');
 // Poll can refresh the panel; the pending request must survive that refresh.
 const retry=btn(0,'Thử lại lượt trụ sở','Retry headquarters request',room(0));await retry.waitFor();await command(0,retry,'hq_layout','/v1/interiors');assert.equal((await snap(0)).club.layout.revision,rev+1);assert.equal((await db.one('SELECT count(*)::int n FROM game.interior_receipts WHERE account_id=$1 AND request_id=$2',[f.tokens[0].account.id,lost.requestId])).n,1);check('dropped save response retried from real UI with same receipt; revision increments exactly once');
 result.phase='restarting';const before=await persistent();fs.writeFileSync(path.join(out,'before-restart.json'),JSON.stringify(before,null,2));fs.writeFileSync(path.join(f.scratch,'restart.request'),'1');for(let n=0;n<180&&!fs.existsSync(path.join(f.scratch,'restart.done'));n++)await sleep(500);assert.equal(fs.readFileSync(path.join(f.scratch,'restart.done'),'utf8'),'ok');assert.deepEqual(await persistent(),before);fs.writeFileSync(path.join(out,'after-restart.json'),JSON.stringify(await persistent(),null,2));
 for(const i of [0,1,2]){await boot(i,true);await enter(i,i===2);assert.deepEqual((await snap(i)).club.layout,before.layout[0]&&{revision:before.layout[0].revision,theme:before.layout[0].theme,items:before.layout[0].items});}
 result.phase='flow';await shot(0,'persisted-desktop');await shot(2,'persisted-touch');check('actual production server restarted; exact layout/notice/lease/guest PG records persist and three browsers reenter');
 await controls(0);await command(0,btn(0,'Thu hồi lời mời','Revoke invitation',room(0)),'hq_revoke','/v1/interiors');await room(2).waitFor({state:'detached',timeout:10000});await sleep(1800);assert.equal((await snap(1)).people.length,2);await enter(2,true,403);await shot(2,'guest-revoked-touch');check('revoking invitation expels current guest on poll, removes from peer roster, and denies reentry');
 for(let i=0;i<4;i++)assert.equal(await pages[i].evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 result.expectedRestartTransport=result.consoleErrors.filter(e=>e.phase==='restarting'&&/\/v1\/(auth\/refresh|clubs)$/.test(e.url)&&(/net::ERR_(EMPTY_RESPONSE|CONNECTION_RESET|CONNECTION_REFUSED|FAILED)/.test(e.error)||(/\/auth\/refresh$/.test(e.url)&&/status of 409/.test(e.error))));
 result.unexpectedConsoleErrors=result.consoleErrors.filter(e=>!result.expectedRestartTransport.includes(e)&&!(/\/v1\/interiors$/.test(e.url)&&/(status of (403|409)|net::ERR_FAILED)/.test(e.error)));
 assert.deepEqual(result.errors,[]);assert.deepEqual(result.unexpectedConsoleErrors,[]);result.status='PASS';
}catch(e){result.status='FAIL';result.error=e.stack;process.exitCode=1;for(const [i]of pages.entries())try{await shot(i,'failure-'+(i+1));}catch{};console.error(e);}
finally{await browser?.close();await db.close();save();}
