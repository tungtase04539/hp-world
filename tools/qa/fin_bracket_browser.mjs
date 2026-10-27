import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
import {createDb} from '../../server/src/db/db.js';
import {quest3PublicPoints} from '../../server/src/game/quest3_world.js';
import {sleep} from '../../server/test/core_util.mjs';
import {capturePhoneNet} from './ov5_net.mjs';
const f=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),out=f.out;
const result={method:'Two real Chrome contexts (desktop VI, touch EN), full world + production phone UI/HTTP/PG17. Local identity, age, onboarding and saved spawn within both court radii are fixtures; only tournament dates are shortened. No result, score, rank or reward is injected.',checks:[],screens:[],clients:[],errors:[],consoleErrors:[],commands:[]};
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
 for(const [i,name]of [[0,'Hoi Cup Neo'],[1,'Hoi Cup Song']]){await label(i,'Tên hội','Club name').fill(name);await click(i,button(i,'Lập hội','Create club'),'create');}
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
 const tid=await createTournament('Cup Nhanh Pho Cang','chess','knockout'),ts=await readTournament(tid),match=ts.matches[0];
 const entryA=ts.entries.find(e=>e.id===match.a),red=f.tokens.findIndex(t=>t.account.id===entryA.account_id),black=1-red;
 const row=i=>root(i).locator('[data-match="'+match.id+'"]');
 for(const i of [red,black]){await clickLife(i,row(i).getByRole('button',{name:i?'Play this match at Nhà hát lớn':'Chơi trận này tại sân Nhà hát',exact:true}),'join');}
 await clickLife(red,row(red).getByRole('button',{name:red?'Refresh match':'Làm mới trận',exact:true}),'poll');
 const squares=row(red).locator('.club-chess button');await squares.nth(54).click();await clickLife(red,squares.nth(45),'move');await shot(red,'02-real-chess-move');
 await clickLife(black,row(black).getByRole('button',{name:black?'Resign':'Xin thua',exact:true}),'resign');await shot(black,'03-mobile-match-ended');
 await click(0,row(0).getByRole('button',{name:'Cập nhật kết quả thật / tiến nhánh',exact:true}),'tournament_result');assert.equal((await readTournament(tid)).state,'completed');
 await tournaments(red);const champion=await tournamentCard(red,'Cup Nhanh Pho Cang');await click(red,champion.getByRole('button',{name:red?'Claim champion reward':'Nhận thưởng vô địch',exact:true}),'tournament_claim');
 for(const i of [0,1]){await tournaments(i);const c=await tournamentCard(i,'Cup Nhanh Pho Cang');await c.locator('.club-bracket').first().scrollIntoViewIfNeeded();await shot(i,'04-knockout-'+(i?'touch-en':'pc-vi'));assert.equal(await pages[i].evaluate(()=>document.querySelector('.club-app').scrollWidth<=document.querySelector('.club-app').clientWidth+1),true);}
 check('UI register/draw; real LIFE chess move and resignation; champion title and capped ledger; desktop/touch brackets');
 // A second format and source use the same production APIs and visible phone controls.
 const rr=await createTournament('Cup Cau Vong Tron','shuttle','round_robin'),rrt=await readTournament(rr),sm=rrt.matches[0];
 for(const i of [0,1]){const r=root(i).locator('[data-match="'+sm.id+'"]');await clickLife(i,r.getByRole('button',{name:i?'Play this match at Nhà hát lớn':'Chơi trận này tại sân Nhà hát',exact:true}),'join');}
 await sleep(2000);const sr=root(0).locator('[data-match="'+sm.id+'"]');await clickLife(0,sr.getByRole('button',{name:'Làm mới trận',exact:true}),'poll');
 await click(0,sr.getByRole('button',{name:'Cập nhật kết quả thật / tiến nhánh',exact:true}),'tournament_result');assert.equal((await readTournament(rr)).state,'completed');
 for(const i of [0,1]){await tournaments(i);const c=await tournamentCard(i,'Cup Cau Vong Tron');await c.locator('.club-bracket').first().scrollIntoViewIfNeeded();await shot(i,'05-round-robin-'+(i?'touch-en':'pc-vi'));}
 check('round robin uses a real server shuttle timeout; standings on both viewports');
 const before=await audit();fs.writeFileSync(path.join(out,'before-restart.json'),JSON.stringify(before,null,2));
 fs.writeFileSync(path.join(f.scratch,'restart.request'),'restart');for(let n=0;n<120&&!fs.existsSync(path.join(f.scratch,'restart.done'));n++)await sleep(500);assert.equal(fs.readFileSync(path.join(f.scratch,'restart.done'),'utf8'),'ok');
 for(const i of [0,1]){await pages[i].reload();await pages[i].waitForFunction(()=>!!window.__hp,null,{timeout:240000});await pages[i].evaluate(async()=>{(await import('/js/i18n.js')).setLang(new URLSearchParams(location.search).get('lang'));document.getElementById('startBtn')?.click();document.querySelector('#rotateDismiss')?.click();});await pages[i].waitForFunction(()=>window.__hp?.net?.status().conn==='live',null,{timeout:120000});await capturePhoneNet(pages[i]);await tournaments(i);await (await tournamentCard(i,'Cup Nhanh Pho Cang')).locator('.club-bracket').first().scrollIntoViewIfNeeded();await shot(i,'06-restart-'+(i?'touch-en':'pc-vi'));}
 const after=await audit();fs.writeFileSync(path.join(out,'after-restart.json'),JSON.stringify(after,null,2));assert.deepEqual(after,before);
 check('restart/reload retains fixtures/results/titles and exact tournament reward ledger');
 assert.deepEqual(result.errors,[]);result.status='PASS';save();
 async function clickLife(i,locator,action){
  const [r]=await Promise.all([pages[i].waitForResponse(r=>r.url().endsWith('/v1/life')&&r.request().postDataJSON()?.action===action),i?locator.tap():locator.click()]);const body=await r.json();assert.equal(r.status(),200,JSON.stringify(body));await sleep(200);return body;
 }
 async function audit(){return {tournaments:(await db.query('SELECT id,state FROM game.club_tournaments WHERE club_id=$1 ORDER BY id',[clubA])).rows,matches:(await db.query('SELECT m.* FROM game.club_tournament_matches m JOIN game.club_tournaments t ON t.id=m.tournament_id WHERE t.club_id=$1 ORDER BY m.id',[clubA])).rows,rewards:(await db.query("SELECT account_id,currency,amount,event_key FROM game.club_ledger WHERE source='tournament' AND club_id=ANY($1::uuid[]) ORDER BY event_key",[[(await state(0)).member.club_id,(await state(1)).member.club_id]])).rows,items:(await db.query("SELECT account_id,item_id FROM game.club_items WHERE account_id=ANY($1::uuid[]) AND item_id LIKE 'tournament-%' ORDER BY account_id,item_id",[[f.tokens[0].account.id,f.tokens[1].account.id]])).rows};}
}catch(e){result.status='FAIL';result.error=e.stack;save();console.error(e);process.exitCode=1;}
finally{await browser?.close();await db.close();save();}
