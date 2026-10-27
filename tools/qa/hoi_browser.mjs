import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
import {createDb} from '../../server/src/db/db.js';
import {createQuest3Store} from '../../server/src/game/quest3_store.js';
import {quest3PublicPoints} from '../../server/src/game/quest3_world.js';
import {CLUB_ITEMS,CLUB_ACTIVITIES} from '../../js/shared/club.js';
import {sleep} from '../../server/test/core_util.mjs';
import {clubDrive,planClubPath} from './hoi_navigation.mjs';
import {navigation as clubWalk} from './content4_navigation.mjs';
import {plannedWalk} from './hoi_walk.mjs';
import {capturePhoneNet} from './ov5_net.mjs';
const f=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),out=f.out;
const result={method:'Four real Chrome contexts (2 desktop, 2 touch), full world + production phone UI/HTTP/PG17; source job/wallet and saved-spawn fixtures. Real keyboard/joystick route inputs; only event closing dates adjusted in disposable DB.',checks:[],screens:[],clients:[],errors:[],consoleErrors:[],commands:[]};
const db=await createDb({driver:'pg',url:'postgres://postgres@127.0.0.1:12142/hp',schema:'game',backgroundOnly:true,poolMax:1});
const {chromium}=await import(PW_URL),pages=[],points=quest3PublicPoints();let browser;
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
async function move(indices,id,{plannedFoot=false}={}){const point=typeof id==='string'?points.find(p=>p.id===id):id;
 let guarding=false,guardWork=Promise.resolve();const guard=setInterval(()=>{if(guarding)return;guarding=true;guardWork=Promise.all(indices.map(dismissFeedback)).catch(e=>console.log('Feedback guard:',e.message)).finally(()=>{guarding=false;});},1000);
 // Drain every controller before the restart/reload checks, including failures.
 try{const settled=await Promise.allSettled(indices.map(async i=>{await dismissFeedback(i);const p=pages[i];await p.evaluate(async()=>(await import('/js/phone/registry.js')).closePhone());if(await p.evaluate(()=>!!__hp.pState.mounted))await clubDrive(p)(point,{touch:i>=2});else if(plannedFoot){const walker=plannedWalk({pg:p},{movementMs:0});for(const waypoint of await planClubPath(p,point))await walker.move({...waypoint,stopAt:2.4},true);}else await clubWalk({pg:p},{movementMs:0}).move({...point,stopAt:point.stopAt??8},true);}));const failure=settled.find(r=>r.status==='rejected');if(failure)throw failure.reason;}finally{clearInterval(guard);await guardWork;}await sleep(1500);}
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
  await p.goto('http://127.0.0.1:12140/?quality=lite&qa=1&lang='+language(i)+'&server='+encodeURIComponent(f.game));
  await p.waitForFunction(()=>!!window.__hp,null,{timeout:120000});
  await p.evaluate(async()=>{(await import('/js/i18n.js')).setLang(new URLSearchParams(location.search).get('lang'));for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender=male]')?.click();document.getElementById('startBtn')?.click();__hp.pinQuality(true);});
  await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:60000});
  const decline=p.getByRole('button',{name:/Không đồng ý \/ Tắt|Decline \/ Disable/});if(await decline.isVisible()){await decline.click();await p.keyboard.press('Escape');}
  const later=p.getByRole('button',{name:/^Nhắc lại sau$|^Remind me later$/});if(await later.isVisible())await later.click();
  await p.evaluate(()=>{document.documentElement.lang=new URLSearchParams(location.search).get('lang');document.querySelector('#rotateDismiss')?.click();});
  await capturePhoneNet(p);await open(i);
  result.clients.push({client:i+1,lang:language(i),touch:i>=2,...await p.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}))});
  await shot(i,'01-create-'+(i+1));
 }
 check('four full-world clients live; PC/touch VI/EN club entry');
 await label(0,'Tên hội','Club name').fill('Hoi Cang QA');await click(0,button(0,'Lập hội','Create club'),'create');const club=(await state(0)).member.club_id;
 await tab(0,'Anh em','Members');await label(0,'Mã tài khoản','Account ID').fill(f.tokens[1].account.id);await click(0,button(0,'Mời vào hội','Invite'),'invite');
 await open(1);await click(1,button(1,'Nhận lời mời','Accept invite'),'accept');
 await open(2);await click(2,root(2).getByRole('article').filter({has:pages[2].getByRole('heading',{name:'Hoi Cang QA',exact:true})}).getByRole('button',{name:'Xin vào hội',exact:true}),'apply');
 await open(0);await tab(0,'Anh em','Members');await click(0,button(0,'Duyệt vào','Approve'),'approve');
 for(const [target,role,vi,en]of [[1,'deputy','Hội phó','Deputy'],[2,'officer','Cán sự','Officer']]){
  const member=root(0).getByRole('article').filter({has:pages[0].getByText('HoiQA'+(target+1),{exact:true})});await click(0,member.getByRole('button',{name:vi,exact:true}),'role');assert.equal((await state(target)).member.role,role);
 }
 await label(0,'Bảng tin hội','Club notice').fill('Hen nhau o Ga');await click(0,button(0,'Đăng bảng tin','Post notice'),'notice');await shot(0,'02-members');
 const officer=root(0).getByRole('article').filter({has:pages[0].getByText('HoiQA3',{exact:true})});await click(0,officer.getByRole('button',{name:'Mời ra hội',exact:true}),'kick');assert.equal((await state(2)).member,null);
 async function reapply(){await open(2);await click(2,root(2).getByRole('article').filter({has:pages[2].getByRole('heading',{name:'Hoi Cang QA',exact:true})}).getByRole('button',{name:'Xin vào hội',exact:true}),'apply');await open(0);await tab(0,'Anh em','Members');}
 await reapply();await click(0,button(0,'Từ chối','Decline'),'reject');await reapply();await click(0,button(0,'Duyệt vào','Approve'),'approve');
 await open(1);await tab(1,'Anh em','Members');await click(1,button(1,'Nhận quyền khi trưởng vắng 14 ngày','Succeed after 14 days of absence'),'succession',409);
 check('remove/reapply/decline/reapply/approve through UI; active leader succession correctly refused');
 await label(3,'Tên hội','Club name').fill('Hoi Song QA');await click(3,button(3,'Lập hội','Create club'),'create');const opponent=(await state(3)).member.club_id;
 check('create/invite/accept/apply/approve/deputy/officer/notice use real production commands');
 // Source fixtures only: real weekly command awards points/merit and wallet ledger earns funds.
 for(let n=0;n<200;n++)await db.query("INSERT INTO job_contracts(account_id,offer_id,job_id,status,finished_at,expires_at) VALUES($1,$2,'shipper','done',now(),now()+interval '1 day')",[f.tokens[0].account.id,randomUUID()]);
 await createQuest3Store(db).walletEntry(f.tokens[0].account.id,{key:'hoi-qa-earned',source:'job_wage',amount:600000});
 await open(0);for(let n=0;n<2;n++)await click(0,button(0,'Ghi công việc đã làm','Count completed work'),'weekly');
 for(let n=0;n<5;n++){
  await label(0,'Tiền trong game','Game money').fill('100000');
  if(n===0){
   let lost;await pages[0].route('**/v1/clubs/command',async route=>{const b=route.request().postDataJSON();if(b.kind==='donate'){lost=b;await route.fetch();await route.abort('failed');}else await route.continue();});
   await button(0,'Góp quỹ','Contribute').click();await button(0,'Gửi lại lượt này','Retry this request').waitFor();await pages[0].unroute('**/v1/clubs/command');
   await open(0);await click(0,button(0,'Gửi lại lượt này','Retry this request'),'donate');assert.equal((await db.one('SELECT count(*)::int n FROM game.club_receipts WHERE account_id=$1 AND request_id=$2',[f.tokens[0].account.id,lost.reqId])).n,1);
  }else await click(0,button(0,'Góp quỹ','Contribute'),'donate');
 }
 assert.equal((await state(0)).clubs.find(c=>c.id===club).fund,500000);
 await shot(0,'03-level-1');for(let level=2;level<=10;level++){await click(0,button(0,'Nâng cấp hội','Upgrade club'),'upgrade');assert.equal((await state(0)).clubs.find(c=>c.id===club).level,level);await shot(0,'03-level-'+level);}
 assert.equal(await button(0,'Nâng cấp hội','Upgrade club').isDisabled(),true);
 assert.equal((await db.one("SELECT sum(amount)::int n FROM game.club_ledger WHERE club_id=$1 AND source='upgrade'",[club])).n,-450000);
 check('levels 1→10 through UI, 200 source jobs, earned-money donations; upgrade ledger exactly -450000, max-level disabled');
 await label(0,'Giới thiệu ngắn','Short description').fill('Hen nhau dao pho');await label(0,'Mảnh huy hiệu','Badge part').selectOption('anchor');await label(0,'Màu mở theo cấp hội','Colour unlocks with club level').selectOption('#e2aa46');await click(0,button(0,'Lưu giới thiệu','Save profile'),'profile');assert.equal((await state(0)).clubs.find(c=>c.id===club).badge.color,'#e2aa46');check('real level-unlocked gold badge and profile saved');
 await click(0,root(0).getByRole('button',{name:/^Thuê mặt tiền/}).first(),'rent');await shot(0,'04-headquarters');
 await button(0,'Chỉ đường tới trụ sở','Directions to headquarters').click();
 const hqTarget=await pages[0].evaluate(async()=>(await import('/js/map2/index.js')).getMapInfo().destination),hqState=await state(0),hq=hqState.headquarters.find(h=>h.id===hqState.clubs.find(c=>c.id===hqState.member.club_id).headquarters);assert.equal(hqTarget.x,hq.x);assert.equal(hqTarget.z,hq.z);await shot(0,'04-headquarters-map');await open(0);
 await tab(0,'Đồ hội','Club shop');for(const item of CLUB_ITEMS){const card=root(0).getByRole('article').filter({has:pages[0].getByRole('heading',{name:item.vi,exact:true})});await click(0,card.getByRole('button',{name:'Đổi đồ',exact:true}),'buy');await click(0,card.getByRole('button',{name:'Dùng đồ này',exact:true}),'equip');}
 assert.equal((await state(0)).items.length,9);assert.equal((await state(0)).merit,2000-CLUB_ITEMS.reduce((n,i)=>n+i.cost,0));
 assert.equal((await db.one("SELECT count(*)::int n FROM game.club_ledger WHERE club_id=$1 AND source='shop'",[club])).n,9);
 await shot(0,'05-shop-vi');await open(1);await tab(1,'Đồ hội','Club shop');await shot(1,'05-shop-en');check('all nine shop items redeemed/equipped with exact merit ledger; frontage lease and furniture loadout saved');
 await pages[0].waitForFunction(()=>{const r=__hp.scene.getObjectByName('club-frontages');return r?.children[0]?.children.some(g=>g.children.some(c=>c.isInstancedMesh));},null,{timeout:40000});
 await move([0],{x:hq.x,z:hq.z,stopAt:12},{plannedFoot:true});await sleep(1500);await shot(0,'05-headquarters-world');check('production world synchronizer renders the leased frontage and equipped bench');await move([0],'station',{plannedFoot:true});
 try{
 await open(0);await tab(0,'Đi chơi cùng','Activities');await button(0,'Đặt lịch','Schedule').click();await root(0).getByRole('status').filter({hasText:'Chọn giờ hẹn'}).waitFor();
 const eventIds={};for(const activity of CLUB_ACTIVITIES){
  await label(0,'Hoạt động','Activity').selectOption(activity.id);assert.equal(await label(0,'Tính xếp hạng (cần liên kết)','Ranked (linked account required)').isDisabled(),!['race','relay','treasure','contest','quiz','reputation'].includes(activity.id));
  if(activity.id==='friendly')await label(0,'Hội giao hữu','Friendly opponent').selectOption(opponent);
  const at=new Date(Date.now()+4000);const local=new Date(at.getTime()-at.getTimezoneOffset()*60000).toISOString().slice(0,19).replace(/:00$/,'');await label(0,'Giờ hẹn (giờ máy của bạn)','Start (your local time)').fill(local);
  const r=await click(0,button(0,'Đặt lịch','Schedule'),'schedule');eventIds[activity.id]=r.eventId;
  await root(0).getByRole('article').filter({has:pages[0].getByRole('heading',{name:activity.vi,exact:true})}).scrollIntoViewIfNeeded();await shot(0,'06-schedule-'+activity.id);
 }
 // The real notification banner used to invoke an object as a function.
 const banner=pages[0].locator('#phoneBanner button');if(await banner.isVisible())await banner.click();await root(0).waitFor();check('all 11 activities scheduled, friendly opponent stored, ranked controls match server; reminder banner click has no JS error');
 await move([0,1,2],'station');await sleep(4500);
 // Both contestants enter while actually at Station. The voter can stay with
 // the group at Quan Hoa later; voting has no travel requirement in the rules.
 for(const i of [0,1]){await open(i);await tab(i,'Đi chơi cùng','Activities');const card=root(i).getByRole('article').filter({has:pages[i].getByRole('heading',{name:i?'Photo contest':'Thi ảnh đẹp',exact:true})});await click(i,card.getByRole('button',{name:i?'Join at Ga Hải Phòng':'Tham gia ở Ga Hải Phòng',exact:true}),'enter');}
 await pages[0].evaluate(async()=>(await import('/js/phone/registry.js')).openPhone('contacts'));await pages[0].getByRole('button',{name:'Gọi xe máy gần đây',exact:true}).click();await pages[0].waitForFunction(()=>!!__hp.pState.mounted);await sleep(1500);
 await open(0);await tab(0,'Đi chơi cùng','Activities');
 const eventCard=kind=>root(0).getByRole('article').filter({has:pages[0].getByRole('heading',{name:CLUB_ACTIVITIES.find(a=>a.id===kind).vi,exact:true})});
 const routeKinds=CLUB_ACTIVITIES.map(a=>a.id).filter(k=>!['music','contest'].includes(k));
 for(const kind of routeKinds)await click(0,eventCard(kind).getByRole('button',{name:'Tham gia ở Ga Hải Phòng',exact:true}),'enter');
 async function step(kind,point){const card=eventCard(kind);if(kind==='quiz')await card.getByLabel('Đáp án',{exact:true}).selectOption(point);await click(0,card.getByRole('button',{name:kind==='quiz'?'Trả lời':'Xác nhận chặng',exact:true}),'step');}
 for(const kind of routeKinds.filter(k=>k!=='relay'))await step(kind,'station');
 // After the first checkpoint, the next destination is distant. Checking the
 // start while already standing there races the map's ordinary arrival clear.
 await eventCard('parade').getByRole('button',{name:'Mở bản đồ',exact:true}).click();const dest=await pages[0].evaluate(async()=>(await import('/js/map2/index.js')).getMapInfo().destination),opera=points.find(p=>p.id==='opera');assert.equal(dest.x,opera.x);assert.equal(dest.z,opera.z);await shot(0,'07-checkpoint-map');await open(0);await tab(0,'Đi chơi cùng','Activities');check('club checkpoint and headquarters buttons set the actual map destination');
 const relayEntry=await db.one('SELECT progress FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[eventIds.relay,f.tokens[0].account.id]);await sleep(Math.max(1000,60500-(Date.now()-relayEntry.progress.start)));await step('relay','station');
 for(const point of ['opera','quanhoa']){
  await move([0,1,2],point);await open(0);await tab(0,'Đi chơi cùng','Activities');
  for(const kind of routeKinds.filter(k=>k!=='relay'))await step(kind,point);
  if(point==='opera'){await click(0,eventCard('music').getByRole('button',{name:'Tham gia ở Nhà hát',exact:true}),'enter');for(let n=0;n<3;n++)await step('music','opera');}
 }
 await move([0],'station');await open(0);await tab(0,'Đi chơi cùng','Activities');await step('race','station');
 for(const kind of [...routeKinds,'music']){assert.equal((await db.one('SELECT finished FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[eventIds[kind],f.tokens[0].account.id])).finished,true);await eventCard(kind).scrollIntoViewIfNeeded();await shot(0,'07-completed-'+kind);check(kind+' completed through UI and real browser route controls, unchanged server position/time/epoch rules');}
 // Real owned renderer capture + contest upload/gallery/vote are exercised below.
 await move([0],'station');
 await pages[0].evaluate(async()=>{const r=await import('/js/phone/registry.js');r.closePhone();r.openPhone('community');});
 await pages[0].getByRole('button',{name:'Nhóm, thư & tin mới',exact:true}).click();await pages[0].locator('dialog[open]').getByRole('button',{name:'Hồ sơ',exact:true}).click();
 const uploaded=pages[0].waitForResponse(r=>r.url().endsWith('/v1/platform/photos')&&r.request().method()==='POST');await pages[0].getByRole('button',{name:'Chụp ảnh trong game',exact:true}).click();const photo=await (await uploaded).json();assert.ok(photo.id);await pages[0].locator('dialog[open]').getByRole('button',{name:'Đóng',exact:true}).click();
 for(const i of [0,1]){await open(i);await tab(i,'Đi chơi cùng','Activities');}
 const contest=root(0).getByRole('article').filter({has:pages[0].getByRole('heading',{name:'Thi ảnh đẹp',exact:true})});await contest.getByRole('button',{name:'Tải ảnh đã chụp',exact:true}).click();await contest.getByLabel('Ảnh đã chụp trong game',{exact:true}).selectOption(photo.id);await click(0,contest.getByRole('button',{name:'Nộp ảnh',exact:true}),'submit');
 const voter=root(1).getByRole('article').filter({has:pages[1].getByRole('heading',{name:'Photo contest',exact:true})});await voter.getByRole('button',{name:'View entries',exact:true}).click();const preview=voter.locator('img[src^="blob:"]');await preview.waitFor();await preview.scrollIntoViewIfNeeded();await shot(1,'08-contest-gallery-en');await click(1,voter.getByRole('button',{name:'Vote',exact:true}),'vote');await shot(1,'08-contest-en');check('real renderer capture, owned photo submission, authenticated gallery and one Google-fixture vote');
 for(const activity of CLUB_ACTIVITIES){await db.query("UPDATE game.club_events SET ends_at=now()-interval '1 second' WHERE id=$1",[eventIds[activity.id]]);await open(0);await tab(0,'Đi chơi cùng','Activities');const card=root(0).getByRole('article').filter({has:pages[0].getByRole('heading',{name:activity.vi,exact:true})}),settle=card.getByRole('button',{name:'Chốt kết quả khi hết giờ',exact:true});if(!await settle.isDisabled())await click(0,settle,'settle');assert.equal(await settle.isDisabled(),true);}
 await shot(0,'09-calendar-settled');await tab(0,'Mùa giải','Season');await shot(0,'10-season');
 }catch(e){result.flowErrors=[{phase:'activities',error:e.stack}];save();console.log('FAIL activities',e.message);await shot(0,'activity-failure');}
 const before=await snapshot();fs.writeFileSync(path.join(out,'before-restart.json'),JSON.stringify(before,null,2));fs.writeFileSync(path.join(f.scratch,'restart.request'),'1');
 for(let n=0;n<180&&!fs.existsSync(path.join(f.scratch,'restart.done'));n++)await sleep(500);assert.equal(fs.readFileSync(path.join(f.scratch,'restart.done'),'utf8'),'ok');
 const after=await snapshot();assert.deepEqual(after,before);fs.writeFileSync(path.join(out,'after-restart.json'),JSON.stringify(after,null,2));check('exact PG club/item/merit/event and both ledgers survive server restart');for(let i=0;i<4;i++){await pages[i].reload();await pages[i].waitForFunction(()=>!!window.__hp,null,{timeout:120000});await pages[i].evaluate(async()=>{(await import('/js/i18n.js')).setLang(new URLSearchParams(location.search).get('lang'));document.getElementById('startBtn')?.click();document.querySelector('#rotateDismiss')?.click();});await pages[i].waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:120000});await capturePhoneNet(pages[i]);await open(i);await shot(i,'11-restart-'+(i+1));}
 for(let i=0;i<4;i++)for(const [vi,en]of [['Hội','Club'],['Anh em','Members'],['Đồ hội','Club shop'],['Đi chơi cùng','Activities'],['Mùa giải','Season'],['Chuyện hội','Club chat']]){await tab(i,vi,en);await shot(i,'11-tab-'+i+'-'+en.replaceAll(' ','-'));}
 check('clubs, merit, all items/loadouts, both ledgers and event state exactly survive server restart and four reloads');
 await tab(0,'Chuyện hội','Club chat');await label(0,'Nhắn anh em','Message your club').fill('Chao anh em');await click(0,button(0,'Gửi','Send'),'chat');
 await open(1);await tab(1,'Chuyện hội','Club chat');await root(1).getByText('Chao anh em',{exact:true}).waitFor();await shot(1,'11-chat-shared');
 await click(0,button(0,'Vào mic hội','Join club voice'),'mic',503);await root(0).getByRole('status').filter({hasText:'chưa hỗ trợ mic'}).waitFor();assert.equal(await button(0,'Gửi lại lượt này','Retry this request').count(),0);
 await label(0,'Nhắn anh em','Message your club').fill('Hen gap lai');await click(0,button(0,'Gửi','Send'),'chat');check('club chat replicates and unavailable voice gives a localized refusal without trapping later actions');
 await tab(0,'Anh em','Members');const member=root(0).getByRole('article').filter({has:pages[0].getByText('HoiQA2',{exact:true})});await click(0,member.getByRole('button',{name:'Trao quyền hội trưởng',exact:true}),'transfer');await click(0,button(0,'Rời hội','Leave club'),'leave');assert.equal((await state(0)).member,null);await shot(0,'12-left');check('leadership transfer and leave; owned shop items retained');
 assert.equal((await state(0)).items.length,9);
 for(const i of [0,1,2,3])assert.equal(await pages[i].evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 result.unexpectedConsoleErrors=result.consoleErrors.filter(e=>!(/\/v1\/clubs\/command$/.test(e.url)&&/(status of (409|503)|net::ERR_FAILED)/.test(e.error)));
 assert.deepEqual(result.errors,[]);assert.deepEqual(result.unexpectedConsoleErrors,[]);assert.deepEqual(result.flowErrors||[],[]);result.status='PASS';
}catch(e){result.status='FAIL';result.error=e.stack;process.exitCode=1;for(const [i,p]of pages.entries())try{await shot(i,'failure-'+(i+1));}catch{}}
finally{await browser?.close();await db.close();save();}
