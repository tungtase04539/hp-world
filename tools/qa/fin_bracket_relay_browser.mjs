import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
import {createDb} from '../../server/src/db/db.js';
import {quest3PublicPoints} from '../../server/src/game/quest3_world.js';
import {sleep} from '../../server/test/core_util.mjs';
import {clubDrive,planClubPath} from './hoi_navigation.mjs';
import {plannedWalk} from './hoi_walk.mjs';
import {capturePhoneNet} from './ov5_net.mjs';
const f=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),out=f.out;
const result={method:'Two real Chrome contexts (desktop VI, touch EN), full world + production phone UI/HTTP/PG17. Local identity, age, onboarding and saved spawn within both court radii are fixtures; only tournament dates are shortened. No result, score, rank, relay progress or reward is injected. The collider-aware joystick controller drives the real simulation/accepted gateway STATE; buttons use click/tap. Relay closing dates alone are shortened after real checkpoints.',checks:[],screens:[],clients:[],errors:[],consoleErrors:[],commands:[]};
const db=await createDb({driver:'pg',url:'postgres://postgres@127.0.0.1:12342/hp',schema:'game',backgroundOnly:true,poolMax:1});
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
async function tab(i,vi,en){await dismissFeedback(i);const b=button(i,vi,en);if(i>=1)await b.tap();else await b.click();}
async function shot(i,name){await pages[i].screenshot({path:path.join(out,name+'.png')});result.screens.push(name+'.png');save();}
async function click(i,locator,kind,expected=200){
 await dismissFeedback(i);
 const [r]=await Promise.all([pages[i].waitForResponse(r=>r.url().endsWith('/v1/clubs/command')&&r.request().postDataJSON()?.kind===kind),i>=1?locator.tap():locator.click()]);
 const body=await r.json();result.commands.push({client:i+1,kind,status:r.status(),code:body.error||body.code});save();assert.equal(r.status(),expected,JSON.stringify(body));await sleep(1700);return body;
}
try{
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding',...gpuChromeArgs()]});
 for(let i=0;i<2;i++){
  const ctx=await browser.newContext({viewport:i<1?{width:1280,height:850}:{width:390,height:844},isMobile:i>=1,hasTouch:i>=1,serviceWorkers:'block'}),auth=f.tokens[i];
  await ctx.addInitScript(({auth,origin,lang})=>{
   if(!localStorage.getItem('hp3d.mp.v1'))localStorage.setItem('hp3d.mp.v1',JSON.stringify({[origin]:{refreshToken:auth.refreshToken,account:auth.account}}));
   localStorage.setItem('hp3d.coach.enabled','false');localStorage.setItem('hp3d.lang',lang);
   localStorage.setItem('hp3d.progress.v1',JSON.stringify({flowers:2,food:true,discovered:['opera']}));
   localStorage.setItem('phocang.identity.v1',JSON.stringify({access_token:auth.fixtureIdentityToken,refresh_token:'fixture-only',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user:{id:auth.account.id,aud:'authenticated',role:'authenticated',is_anonymous:false,app_metadata:{provider:'google',providers:['google']},user_metadata:{}}}));
  },{auth,origin:f.game,lang:language(i)});
  const p=await ctx.newPage();pages.push(p);p.on('pageerror',e=>{result.errors.push({client:i+1,error:e.message,stack:e.stack});save();});
  p.on('console',m=>{if(m.type()==='error'){result.consoleErrors.push({client:i+1,error:m.text(),url:m.location().url});save();}});
  await p.goto('http://127.0.0.1:12340/?quality=lite&qa=1&lang='+language(i)+'&server='+encodeURIComponent(f.game));
  await p.waitForFunction(()=>!!window.__hp,null,{timeout:240000});
  await p.evaluate(async()=>{(await import('/js/i18n.js')).setLang(new URLSearchParams(location.search).get('lang'));for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender=male]')?.click();document.getElementById('startBtn')?.click();__hp.pinQuality(true);});
  await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:60000});
  const decline=p.getByRole('button',{name:/Không đồng ý \/ Tắt|Decline \/ Disable/});if(await decline.isVisible()){await decline.click();await p.keyboard.press('Escape');}
  const later=p.getByRole('button',{name:/^Nhắc lại sau$|^Remind me later$/});if(await later.isVisible())await later.click();
  await p.evaluate(()=>{document.documentElement.lang=new URLSearchParams(location.search).get('lang');document.querySelector('#rotateDismiss')?.click();});
  await capturePhoneNet(p);await open(i);
  result.clients.push({client:i+1,lang:language(i),touch:i>=1,...await p.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}))});
  await shot(i,'01-create-'+(i+1));
 }
 check('two real worlds online: desktop VI and touch EN');
 for(const [i,name]of [[0,'Hoi Relay Neo'],[1,'Hoi Relay Song']]){await label(i,'Tên hội','Club name').fill(name);await click(i,button(i,'Lập hội','Create club'),'create');}
 const clubA=(await state(0)).member.club_id;
 async function tournaments(i){await open(i);await tab(i,'Giải Hội','Tournaments');}
 async function readTournament(tid){return (await state(0)).tournaments.find(t=>t.id===tid);}
 async function tournamentCard(i,name){return root(i).getByRole('article').filter({has:pages[i].getByRole('heading',{name,exact:true})}).first();}
 async function createTournament(name,discipline,format){
  await tournaments(0);await label(0,'Tên giải','Tournament name').fill(name);await label(0,'Môn thi','Discipline').selectOption(discipline);await label(0,'Thể thức','Format').selectOption(format);
  const at=new Date(Date.now()+180000),local=new Date(at.getTime()-at.getTimezoneOffset()*60000).toISOString().slice(0,16);
  await label(0,'Đóng đăng ký','Registration closes').fill(local);const r=await click(0,button(0,'Tạo giải','Create tournament'),'tournament_create');
  for(const i of [0,1]){await tournaments(i);const c=await tournamentCard(i,name);await click(i,c.getByRole('button',{name:i?'Register for my club':'Đăng ký đại diện Hội',exact:true}),'tournament_register');}
  await db.query("UPDATE game.club_tournaments SET starts_at=now()-interval '1 second' WHERE id=$1",[r.tournamentId]);await tournaments(0);const c=await tournamentCard(0,name);await click(0,c.getByRole('button',{name:'Chia bảng và xếp nhánh',exact:true}),'tournament_draw');
  await db.query("UPDATE game.club_tournament_matches SET starts_at=now()-interval '1 second' WHERE tournament_id=$1",[r.tournamentId]);
  for(const i of [0,1])await tournaments(i);
  return r.tournamentId;
 }
 const tid=await createTournament('Cup Tiep Suc Pho Cang','relay','knockout'),tournament=await readTournament(tid),match=tournament.matches[0],eid=match.event_id;
 assert.ok(eid);
 async function walk(i,point){
  await pages[i].evaluate(async()=>(await import('/js/phone/registry.js')).closePhone());
  const timing={movementMs:0},walker=plannedWalk({pg:pages[i]},timing);
  for(const waypoint of await planClubPath(pages[i],point))await walker.move({...waypoint,stopAt:2.4},true);
  result['movementClient'+(i+1)]=(result['movementClient'+(i+1)]||0)+timing.movementMs;save();
 }
 async function eventCard(i){
  const s=await state(i),index=s.events.filter(e=>e.kind==='relay').findIndex(e=>e.id===eid);assert.ok(index>=0);
  return root(i).getByRole('article').filter({has:pages[i].getByRole('heading',{name:i?'Delivery relay':'Tiếp sức giao hàng',exact:true})}).nth(index);
 }
 await Promise.all([0,1].map(i=>walk(i,points.find(p=>p.id==='station'))));
 check('both real actors reach Station through collider-aware simulation controls');
 for(const i of [0,1]){await open(i);await tab(i,'Đi chơi cùng','Activities');await click(i,(await eventCard(i)).getByRole('button',{name:i?'Join at Ga Hải Phòng':'Tham gia ở Ga Hải Phòng',exact:true}),'enter');}
 const joined=await db.one('SELECT max((progress->>\'start\')::bigint) AS at FROM game.club_entries WHERE event_id=$1',[eid]);
 // Preserve the real one-delivery/minute authority: no clock/progress shortening.
 const waitUntil=Number(joined.at)+61000;
 while(Date.now()<waitUntil)await sleep(Math.min(1000,waitUntil-Date.now()));
 for(const i of [0,1]){await open(i);await tab(i,'Đi chơi cùng','Activities');await click(i,(await eventCard(i)).getByRole('button',{name:i?'Confirm checkpoint':'Xác nhận chặng',exact:true}),'step');await shot(i,'relay-first-delivery-'+(i?'touch-en':'pc-vi'));}
 // Use the normal Contacts summon and vehicle controls for the long second leg.
 // The first attempt's pedestrian planner could not find this return route.
 await pages[0].evaluate(async()=>(await import('/js/phone/registry.js')).openPhone('contacts'));
 await pages[0].getByRole('button',{name:'Gọi xe máy gần đây',exact:true}).click();
 await pages[0].waitForFunction(()=>!!__hp.pState.mounted);
 await sleep(1500);
 await clubDrive(pages[0])(points.find(p=>p.id==='opera'));
 await open(0);await tab(0,'Đi chơi cùng','Activities');await click(0,(await eventCard(0)).getByRole('button',{name:'Xác nhận chặng',exact:true}),'step');
 const scores=(await db.query('SELECT account_id,score,finished,progress FROM game.club_entries WHERE event_id=$1 ORDER BY account_id',[eid])).rows;
 assert.equal(scores.find(e=>e.account_id===f.tokens[0].account.id).score,20);assert.equal(scores.find(e=>e.account_id===f.tokens[1].account.id).score,10);assert.ok(scores.every(e=>e.finished));
 await db.query("UPDATE game.club_events SET ends_at=now()-interval '1 second' WHERE id=$1",[eid]);
 await open(0);await tab(0,'Đi chơi cùng','Activities');await click(0,(await eventCard(0)).getByRole('button',{name:'Chốt kết quả khi hết giờ',exact:true}),'settle');
 await tournaments(0);await click(0,root(0).locator('[data-match="'+match.id+'"]').getByRole('button',{name:'Cập nhật kết quả thật / tiến nhánh',exact:true}),'tournament_result');
 assert.equal((await readTournament(tid)).state,'completed');const champion=await tournamentCard(0,'Cup Tiep Suc Pho Cang');await click(0,champion.getByRole('button',{name:'Nhận thưởng vô địch',exact:true}),'tournament_claim');
 for(const i of [0,1]){await tournaments(i);await (await tournamentCard(i,'Cup Tiep Suc Pho Cang')).locator('.club-bracket').first().scrollIntoViewIfNeeded();await shot(i,'relay-verified-bracket-'+(i?'touch-en':'pc-vi'));}
 const reward=(await db.query("SELECT currency,amount,event_key FROM game.club_ledger WHERE account_id=$1 AND source='tournament' ORDER BY currency",[f.tokens[0].account.id])).rows;
 assert.deepEqual(reward.map(r=>r.amount),[20,5]);
 assert.equal((await db.one("SELECT count(*)::int AS n FROM game.club_ledger WHERE source='activity' AND event_key=ANY($1::text[])",[[`activity:${eid}:${f.tokens[0].account.id}`,`activity:${eid}:${f.tokens[1].account.id}`]])).n,0);
 result.outcomes={tournamentId:tid,matchId:match.id,scores,reward};check('real relay 20:10 advances the branch, grants one title and20/5, with no duplicate activity reward');
 assert.deepEqual(result.errors,[]);result.status='PASS';save();
}catch(e){result.status='FAIL';result.error=e.stack;save();console.error(e);process.exitCode=1;}
finally{await browser?.close();await db.close();save();}
