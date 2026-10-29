import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PW_URL} from './pw.mjs';
import {acquireGpu,gpuChromeArgs} from './gpulock.mjs';
import {createDb} from '../../server/src/db/db.js';
import {connectPlayer,post,sleep} from '../../server/test/core_util.mjs';
import {interiorPlaces,ROOM_CAPACITY} from '../../js/shared/interior.js';
import {MARKET,FISHING_SPOTS} from '../../js/shared/life2.js';
const f=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const out='C:/Users/Admin/hp-world-work/phaseD/c2/g2-places';
const result={method:'Production Compose PG17, fixture signed identity and continuously held source positions only; real HTTP/WS, UI clicks, unmodified authority/RNG/receipts. Functional coverage, not public Auth, travel, mobile hardware or performance acceptance.',checks:[],flows:[],clients:[],errors:[]};
const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(result,null,2));
const check=s=>{result.checks.push(s);save();console.log('PASS',s);};
const db=await createDb({driver:'pg',url:'postgres://postgres@127.0.0.1:11642/hp',schema:'game',backgroundOnly:true,poolMax:1});
const positions={},pages=[],clients=[];let browser;const release=await acquireGpu('G2 four public interior clients');
const mall=interiorPlaces().find(p=>p.kind==='mall'),shop=interiorPlaces().find(p=>p.id==='rb-20832');
const put=()=>fs.writeFileSync(path.join(f.scratch,'positions.json'),JSON.stringify(positions));
async function relocate(indices,point){for(const i of indices)positions[f.tokens[i].account.id]={x:point.x,z:point.z};put();for(const i of indices)if(pages[i])await pages[i].evaluate(p=>__hp.teleport(p.x,p.z,0),point);await sleep(2000);}
async function phone(p,id,args){await p.evaluate(async({id,args})=>(await import('/js/phone/registry.js')).openPhone(id,args),{id,args});await sleep(300);}
async function close(p){await p.evaluate(async()=>(await import('/js/phone/registry.js')).closePhone());}
async function dismiss(p){
 const decline=p.getByRole('button',{name:'Không đồng ý / Tắt',exact:true});
 if(await decline.isVisible()){await decline.click();await p.keyboard.press('Escape');}
 const later=p.getByRole('button',{name:'Nhắc lại sau',exact:true});
 if(await later.isVisible())await later.click();
}
async function enter(p,place){await dismiss(p);await close(p);await p.evaluate(p=>__hp.interior.enter(p),place);await p.waitForFunction(()=>__hp.interior.active);}
async function shot(p,name){await p.screenshot({path:path.join(out,name+'.png')});}
async function transaction(p,locator,action){
 const [response]=await Promise.all([
  p.waitForResponse(r=>{if(!r.url().endsWith('/v1/life2')||r.request().method()!=='POST')return false;return r.request().postDataJSON()?.action===action;}),
  locator.click(),
 ]);
 const body=await response.json();assert.equal(response.status(),200,JSON.stringify(body));return body;
}
async function holdTransaction(p,locator,action){
 const responsePromise=p.waitForResponse(r=>r.url().endsWith('/v1/life2')&&r.request().method()==='POST'&&r.request().postDataJSON()?.action===action,{timeout:20000});
 const bounds=await locator.boundingBox();assert.ok(bounds,'hold target must be rendered');
 await p.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);await p.mouse.down();
 try{const response=await responsePromise;const body=await response.json();assert.equal(response.status(),200,JSON.stringify(body));return body;}
 finally{await p.mouse.up();}
}
try{
 for(const auth of f.tokens){await db.query('INSERT INTO game.onboarding(account_id,step,finished) VALUES($1,13,true) ON CONFLICT(account_id) DO UPDATE SET step=13,finished=true',[auth.account.id]);await db.query("INSERT INTO game.wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[auth.account.id,'g2-funds:'+auth.account.id]);}
 await relocate([0,1,2,3],mall);
 const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding',...gpuChromeArgs()]});
 for(let i=0;i<4;i++){
  const auth=f.tokens[i],ctx=await browser.newContext({viewport:{width:1280,height:850},serviceWorkers:'block'});
  await ctx.addInitScript(({auth,origin})=>{
   localStorage.setItem('hp3d.mp.v1',JSON.stringify({[origin]:{refreshToken:auth.refreshToken,account:auth.account}}));
   localStorage.setItem('hp3d.progress.v1',JSON.stringify({flowers:2,food:true,discovered:['opera']}));
   localStorage.setItem('hp3d.coach.enabled','false');
   localStorage.setItem('phocang.identity.v1',JSON.stringify({access_token:auth.fixtureIdentityToken,refresh_token:'fixture-only',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user:{id:auth.account.id,aud:'authenticated',role:'authenticated',is_anonymous:true,app_metadata:{provider:'anonymous',providers:['anonymous']},user_metadata:{}}}));
  },{auth,origin:f.game});
  const p=await ctx.newPage();pages.push(p);const row={client:i+1};result.clients.push(row);
  p.on('pageerror',e=>result.errors.push(e.message));
  await p.goto('http://127.0.0.1:11640/?quality=lite&qa=1&server='+encodeURIComponent(f.game));
  await p.waitForFunction(()=>!!window.__hp,null,{timeout:120000});
  await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender=male]')?.click();document.getElementById('startBtn')?.click();__hp.pinQuality(true);});
  await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:45000});
  Object.assign(row,await p.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu})));
  await relocate([i],mall);await enter(p,mall);
 }
 for(const p of pages)await dismiss(p);
 await pages[0].getByRole('button',{name:'\u2190',exact:true}).click();
 for(let step=1;step<=3;step++)for(const [i,arrow,z]of [[2,'\u2191',7-step],[3,'\u2193',7+step]]){
  await pages[i].getByRole('button',{name:arrow,exact:true}).click();
  await pages[i].waitForFunction(({id,z})=>__hp.interior.snapshot.people.find(p=>p.account_id===id)?.z===z,{id:f.tokens[i].account.id,z});
 }
 for(const [i,p]of pages.entries()){
  await p.waitForFunction(ids=>__hp.interior.snapshot.people.length===4&&ids.every(([id,x,z])=>__hp.interior.snapshot.people.some(p=>p.account_id===id&&p.x===x&&p.z===z)),f.tokens.slice(0,4).map((a,i)=>[a.account.id,i===0?1:2,i===2?4:i===3?10:7]));
  const snapshot=await p.evaluate(()=>__hp.interior.snapshot);assert.equal(snapshot.capacity,ROOM_CAPACITY);assert.equal(new Set(snapshot.people.map(x=>x.account_id)).size,4);result.clients[i].roomId=snapshot.roomId;
  await shot(p,'interior-four-'+(i+1));
 }
 assert.equal(new Set(result.clients.map(c=>c.roomId)).size,1);check('four rendered clients see all four names and shared room');
 // Movement must replicate, and different zones must hide peers.
 await pages[1].getByRole('button',{name:'→',exact:true}).click();
 await pages[0].waitForFunction(id=>__hp.interior.snapshot.people.find(p=>p.account_id===id)?.x===3,f.tokens[1].account.id);
 await pages[1].getByRole('textbox',{name:'Tin nhắn trong phòng'}).fill('Xin chào!');await pages[1].getByRole('button',{name:'Gửi',exact:true}).click();await pages[0].locator('.interiorChat').getByText(/Xin chào!/).waitFor();check('movement and moderated nearby room chat replicate');
 // Fill the first room and prove overflow isolation on the actual PG authority.
 const s={game:f.game,ws:f.game.replace('http:','ws:')};
 for(let i=4;i<17;i++){
  positions[f.tokens[i].account.id]={x:mall.x,z:mall.z,protocol:true};put();const c=await connectPlayer(s,'Nguoi'+(i+1),{auth:f.tokens[i]});clients.push(c);await sleep(250);
  const r=await post(s,'/v1/interiors',{action:'join',location:mall.id},{authorization:'Bearer '+f.tokens[i].accessToken});assert.equal(r.status,200,JSON.stringify(r.body));
  if(i===15){assert.equal(r.body.people.length,16);assert.equal(r.body.roomId,result.clients[0].roomId);}
  if(i===16){assert.equal(r.body.people.length,1);assert.notEqual(r.body.roomId,result.clients[0].roomId);result.overflow={capacity:r.body.capacity,shard:r.body.shard,roomId:r.body.roomId};}
 }
 check('capacity 16: seventeenth live client receives isolated shard');
 for(let i=4;i<17;i++)await post(s,'/v1/interiors',{action:'leave'},{authorization:'Bearer '+f.tokens[i].accessToken});
 for(const c of clients)c.c.ws?.terminate?.();
 const a=pages[0];
 // Regression: choose far-away zone directly; clients must traverse legal adjacent zones.
 await a.getByRole('button',{name:/ĐIỆN THOẠI/}).first().click();await a.waitForFunction(()=>__hp.interior.snapshot.cell===5);
 await a.getByRole('button',{name:/Ốp điện thoại ·/}).click();await a.getByRole('button',{name:'Dùng Ốp điện thoại',exact:true}).waitFor();
 await a.getByRole('button',{name:'Dùng Ốp điện thoại',exact:true}).click();await a.waitForFunction(()=>__hp.interior.snapshot.phone?.phone_case);
 await a.getByRole('button',{name:/KHU VUI CHƠI/}).first().click();await a.waitForFunction(()=>__hp.interior.snapshot.cell===3);
 await a.getByRole('button',{name:/Ném bóng rổ ·/}).click();await a.locator('canvas[aria-label="Ném bóng vào rổ"]').click();await a.locator('.interiorArcade').waitFor({state:'detached'});
 await a.waitForTimeout(1000);await shot(a,'mall-complete');
 const id=f.tokens[0].account.id;
 const mallReceipts=(await db.query('SELECT request_id,intent,result FROM game.interior_receipts WHERE account_id=$1',[id])).rows;
 assert.ok(mallReceipts.some(r=>r.intent.action==='play'&&r.result.price===1000));assert.ok(mallReceipts.some(r=>r.intent.item==='phone_case'&&r.result.won));
 result.flows.push({kind:'mall',receipts:mallReceipts});check('mall: direct zone selection, phone purchase/use and playable arcade receipts');
 for(const p of pages)await p.evaluate(()=>__hp.interior.leave());
 await relocate([0],shop);await enter(a,shop);await a.getByRole('button',{name:/BÚN ·/}).click();
 await a.waitForTimeout(700);const food=await db.one("SELECT request_id,intent,result FROM game.interior_receipts WHERE account_id=$1 AND intent->>'item'='meal_2'",[id]);assert.ok(food);assert.equal(food.result.won,true);assert.equal((await db.one("SELECT quantity FROM game.interior_items WHERE account_id=$1 AND item='meal_2'",[id])).quantity,1);
 result.flows.push({kind:'shop',receipt:food});await shot(a,'shop-receipt');await a.evaluate(()=>__hp.interior.leave());check('shop: food bought from UI, receipt and inventory agree');
 await relocate([0,1],{x:-23.49,z:107.5});
 for(const [i,p]of pages.slice(0,2).entries()){
  await p.evaluate(()=>__hp.life.open('chess-opera'));
  if(i===1)await p.waitForFunction(()=>!!__hp.life.states.get('chess-opera')?.game);
  const join=p.getByRole('button',{name:'Ngồi chơi / ván mới',exact:true});assert.equal(await join.isVisible(),true,'opponent must be able to join without expanding settings');await join.click();
  await p.waitForFunction(()=>__hp.life.states.get('chess-opera')?.you>=0);
 }
 const move=async(p,from,to)=>{await p.locator(`.xq-piece:not([data-dying])[data-square="${from}"]`).click();await p.locator(`.xq-piece:not([data-dying])[data-square="${to}"]:visible,.xq-spot:not([hidden])[data-square="${to}"]:visible`).click();};
 await move(a,54,45);
 await pages[1].waitForFunction(()=>__hp.life.states.get('chess-opera')?.game?.ply===1);
 await move(pages[1],27,36);
 await a.waitForFunction(()=>__hp.life.states.get('chess-opera')?.game?.ply===2);
 await pages[1].getByRole('button',{name:'Xin thua',exact:true}).click();await a.waitForFunction(()=>__hp.life.states.get('chess-opera')?.game?.winner==='red');
 const achievement=await db.one("SELECT achievement,value FROM game.life_achievements WHERE account_id=$1 AND achievement='garden_chess'",[id]);assert.equal(achievement.value,1);
 result.flows.push({kind:'chess',achievement,receipts:(await db.query('SELECT request_id,intent FROM game.life_receipts WHERE account_id=$1',[id])).rows});await shot(a,'chess-award');check('chess: two players make legal moves, resign, server grants achievement');
 await close(a);await relocate([0],{x:40,z:45});await phone(a,'activities',{activity:'thu-vui'});await a.locator('[data-coach="life.view.opera"]').click();await a.locator('#activityOverlay[open]').waitFor();await a.locator('.hobby-stamp .hobby-primary').first().click();
 await a.waitForTimeout(800);const stamp=await db.one("SELECT stamp_id FROM game.life2_stamps WHERE account_id=$1 AND stamp_id='opera'",[id]);assert.equal(stamp.stamp_id,'opera');
 const receipt=await db.one("SELECT request_id,intent,result FROM game.life2_receipts WHERE account_id=$1 AND intent->>'action'='stamp'",[id]);assert.ok(receipt);
 result.flows.push({kind:'checkin',stamp,receipt});await shot(a,'checkin-award');check('check-in: UI collects persistent stamp and receipt');
 // A full fishing loop: buy gear, wait for the real bite, hook/reel and sell.
 await close(a);await relocate([0],MARKET);await phone(a,'activities',{activity:'thu-vui'});await a.locator('[data-coach="life.view.tam_bac_ke_3"]').click();
 const rodPurchase=await transaction(a,a.getByRole('button',{name:/^Mua cần ·/}),'buy');assert.equal(rodPurchase.item,'life2_rod');
 await a.getByRole('button',{name:/^Mua cần ·/}).waitFor({state:'detached'});
 const baitPurchase=await transaction(a,a.getByRole('button',{name:/^Mua 5 mồi ·/}),'buy');assert.equal(baitPurchase.item,'life2_bait');
 await a.locator('.hobby-gear').getByText('Đã có',{exact:true}).waitFor();await a.locator('.hobby-gear').getByText('5/5',{exact:true}).waitFor();
 await close(a);await relocate([0],FISHING_SPOTS[0]);await phone(a,'activities',{activity:'thu-vui'});await a.locator('[data-coach="life.view.tam_bac_ke_1"]').click();
 const cast=await transaction(a,a.locator('[data-coach="life.fish.cast"]'),'cast');
 await a.locator('#activityOverlay .hobby-status[data-hot="true"]').waitFor();
 await a.getByRole('button',{name:'Giật ngay!',exact:true}).click();
 const catchResult=await holdTransaction(a,a.locator('[data-coach="life.fish.cast"]'),'reel');assert.equal(catchResult.caught,true);
 assert.equal((await db.one('SELECT quantity FROM game.life2_items WHERE account_id=$1 AND item_id=$2',[id,catchResult.fishId])).quantity,1);
 await close(a);await relocate([0],MARKET);await phone(a,'activities',{activity:'thu-vui'});await a.locator('[data-coach="life.view.tam_bac_ke_3"]').click();
 const sold=await transaction(a,a.getByRole('button',{name:'Bán',exact:true}),'sell');assert.ok(sold.earned>0);
 assert.equal((await db.one('SELECT quantity FROM game.life2_items WHERE account_id=$1 AND item_id=$2',[id,catchResult.fishId])).quantity,0);
 const fishReceipts=(await db.query('SELECT request_id,intent,result FROM game.life2_receipts WHERE account_id=$1 AND intent->>\'action\' IN (\'buy\',\'cast\',\'reel\',\'sell\') ORDER BY created_at',[id])).rows;
 assert.equal(fishReceipts.length,5);assert.equal(fishReceipts.filter(r=>r.intent.action==='buy').length,2);assert.ok(fishReceipts.some(r=>r.intent.action==='reel'&&r.result.caught===true));
 const walletMoves=(await db.query("SELECT amount,source FROM game.wallet_ledger WHERE account_id=$1 AND source IN ('life2_buy','life2_sell') ORDER BY id",[id])).rows;
 assert.deepEqual(walletMoves.map(r=>Number(r.amount)),[-12000,-500,sold.earned]);
 result.flows.push({kind:'fish',rodPurchase,baitPurchase,catchResult,sold,receipts:fishReceipts,walletMoves});await shot(a,'fish-sale');check('fishing: real buy debits, timed hook/reel receipt, inventory fish and paid sale receipt');
 // Retry committed receipts through real API; neither reward nor debit can repeat.
 for(const r of [...mallReceipts,food]){const before=await db.one('SELECT balance FROM game.wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]);const response=await post(s,'/v1/interiors',{action:r.intent.action,...(r.intent.game?{game:r.intent.game}:{item:r.intent.item}),requestId:r.request_id},{authorization:'Bearer '+f.tokens[0].accessToken});assert.equal(response.status,200,JSON.stringify(response.body));assert.deepEqual(response.body,r.result);assert.deepEqual(await db.one('SELECT balance FROM game.wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]),before);}
 check('receipt replay after leaving room never duplicates charges/rewards');
 assert.equal(new Set(result.flows.map(x=>x.kind)).size,5);assert.deepEqual(result.errors,[]);result.status='PASS';
}catch(e){result.status='FAIL';result.failure=e.stack;for(const [i,p]of pages.entries()){await shot(p,'failure-'+i).catch(()=>{});result.clients[i].debug=await p.evaluate(()=>({text:document.body.innerText.slice(-6000),room:__hp.interior.snapshot})).catch(()=>null);}throw e;}
finally{save();await browser?.close();for(const c of clients)c.c.ws?.terminate?.();await db.close();release();}
