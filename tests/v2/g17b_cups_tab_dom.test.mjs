import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {PW_URL} from '../../tools/qa/pw.mjs';
import {envSkip} from '../helpers/env_gate.mjs';
import {cupsViewModel,strongestViewModel,cupsFetcher} from '../../js/v2/cups_tab.js';
import {WEEKLY_CUPS,BOARDS} from '../../js/shared/v2/rep.js';
import {cupWeek} from '../../js/shared/v2/cups/rules.js';
import {clubItemLabel} from '../../js/club_pending.js';
const at=Date.parse('2026-11-02T11:00:00Z');
function response(){const w=cupWeek(WEEKLY_CUPS,at);return {...w,serverAt:at,current:{...w.current,jobId:'banh_da_cua',available:true},
  me:{googleLinked:false,club:{id:'club-a',name:'Bến Sông'},entries:[{kind:'job',division:'skilled',score:1.21,place:null}],team:null,chessDivision:'skilled'},
  standings:{job:{skilled:[]}},clubPos:{job:{rank:4,count:37}},chess:[{division:'skilled',tournamentId:'8e889d46-00c2-48c0-b2ce-f25dc6ea9115',state:'registration'}],
  lastWeek:[{kind:'fishing',club:{name:'Bến Sông'},rank:1,value:18400}],rewards:{kinds:['decoration','title','club_points']},
  strongest:{allTime:[{rank:1,clubId:'club-a',name:'Bến Sông',value:700}],form:[{rank:1,clubId:'club-a',name:'Bến Sông',value:125}],mine:null}};}
const scan=value=>{if(value&&typeof value==='object')for(const[k,v]of Object.entries(value)){assert.doesNotMatch(k,/money|wallet|price|balance|vnd/i);scan(v);}};

test('cup and strongest models are pure, localized, data-led and contain no financial keys',()=>{
 const api=response(),before=JSON.stringify(api),vm=cupsViewModel(api,{lang:'vi',nowMs:at});scan(vm);scan(strongestViewModel(api,{lang:'vi'}));
 assert.equal(vm.current.title,'Thi nghề: Bánh đa cua');assert.equal(vm.current.best,'1,21');assert.equal(vm.current.division,'Bảng Thạo nghề');
 assert.equal(vm.current.position,'Hội bạn đang thứ 4 / 37');assert.equal(vm.days.filter(d=>d.today).length,1);assert.match(vm.lastWeek[0],/18,4 kg/);
 assert.equal(strongestViewModel(api,{lang:'vi'}).formTitle,`Phong độ ${BOARDS.find(r=>r.id==='strongest_club').formWeeks} tuần`);
 assert.equal(cupsViewModel(api,{lang:'en',nowMs:at}).current.best,'1.21');assert.equal(JSON.stringify(api),before);
 assert.ok(Object.isFrozen(vm.current));assert.ok(Object.isFrozen(vm.days));scan(cupsViewModel({}));
 for(const kind of ['job','fishing','chess','delivery_relay'])for(const n of [1,2,3]){
  assert.match(clubItemLabel(`cup-${kind}-${n}-title`),new RegExp('Hạng '+n));assert.match(clubItemLabel(`cup-${kind}-${n}-title`,true),new RegExp('Place '+n));
 }
});

test('authenticated cup fetch follows the G2 injected-session boundary and refuses stale accounts',async()=>{
 const calls=[];let current=true;
 const call=cupsFetcher({cups:{baseUrl:'http://127.0.0.1:1/',authHeaders:async()=>({authorization:'Bearer fixture'}),current:()=>current,
  fetch:async(url,init)=>{calls.push({url,init});return {ok:true,json:async()=>({ok:true})};}}});
 await call();await call('/register',{kind:'job',reqId:'fixture'});assert.equal(calls[0].url,'http://127.0.0.1:1/v1/cups');assert.equal(calls[1].init.method,'POST');
 current=false;await assert.rejects(call(),/account_changed/);assert.equal(calls.length,2);
 await assert.rejects(cupsFetcher({})(),/cup_unavailable/);
});

test('one DOM-only page: flag off stays identical; enabled cups, ranking, gates, actions, polling and solo card',async t=>{
 const chrome=process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'/usr/bin/chromium');
 const reason=envSkip('G17b DOM',{missing:fs.existsSync(chrome)?[]:['Chromium executable'],owner:'I1',hint:'Set CHROME_PATH to an installed Chromium browser.'});if(reason){t.skip(reason);return;}
 const root=fileURLToPath(new URL('../../',import.meta.url)),requests=[],errors=[],types={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
 const server=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end('<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><button id="accountBtn" hidden>Account</button><main id="phone"></main>');return;}
  try{const file=path.join(root,pathname),bytes=fs.readFileSync(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'}).end(bytes);}catch{res.writeHead(404).end();}
 });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-webgl']});
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:900,height:520}}),page=await context.newPage();
  page.on('request',r=>requests.push(new URL(r.url()).pathname));page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.evaluate(async api=>{
    window.api=api;window.calls=[];window.opened=[];window.linked=0;document.getElementById('accountBtn').onclick=()=>linked++;
    const native=setInterval;window.polls=[];window.setInterval=(fn,delay,...args)=>delay===15000?(polls.push(fn),-1):native(fn,delay,...args);
    const badge={part:'flower',color:'#168b88'};window.base={ok:true,accountId:'a',member:{club_id:'club-a',account_id:'a',role:'member'},clubs:[{id:'club-a',name:'Bến Sông',level:1,badge}],members:[],headquarters:[],invitations:[],loadout:[],items:[],events:[],requests:[],log:[],trophies:[],tournaments:[],ranking:[{name:'Mùa cũ',badge,score:12}],season:1,weekly:{progress:0,target:20},serverAt:api.serverAt};
    window.ctx={lang:'vi',shell:{},game:{},openApp:(...args)=>opened.push(args),net:{club:async body=>{if(body){calls.push({club:body});return {ok:true};}return structuredClone(base);},cups:async(path='',body)=>{calls.push({path,body});return body?{ok:true}:structuredClone(window.api);}}};
    const {mountClub}=await import('/js/club_app.js');window.mountClub=mountClub;window.dispose=mountClub(document.getElementById('phone'),ctx);
  },response());
  await page.waitForSelector('[data-app-tabs=club]');
  assert.deepEqual(await page.locator('[data-app-tabs=club] button').evaluateAll(es=>es.map(e=>e.dataset.page)),['home','members','tournaments','headquarters']);
  assert.deepEqual(await page.locator('.club-actions button').evaluateAll(es=>es.map(e=>e.dataset.page)),['shop','events','ranking','chat']);
  assert.equal(requests.some(p=>p.endsWith('/cups_tab.js')),false);assert.equal(await page.evaluate(()=>calls.length),0);
  await page.evaluate(async()=>{dispose();history.replaceState({},'','/?v2=1');const registry=await import('/js/v2/registry.js');registry.init({v2:{search:location.search}});ctx.game.v2=registry;window.polls=[];window.dispose=mountClub(document.getElementById('phone'),ctx);});
  await page.waitForSelector('button[data-page=cups]');
  assert.deepEqual(await page.locator('[data-app-tabs=club] button').evaluateAll(es=>es.map(e=>e.dataset.page)),['home','members','tournaments','cups']);
  assert.equal(await page.locator('.club-actions button[data-page=headquarters]').count(),1);
  assert.equal(requests.some(p=>p.endsWith('/cups_tab.js')),false,'lazy until the tab opens');
  await page.click('button[data-page=cups]');await page.waitForSelector('.v2-cups-rewards');
  const content=await page.locator('.v2-cups').innerText();
  for(const copy of ['T2','CN','Hôm nay','Thi nghề: Bánh đa cua','Bảng Thạo nghề','1,21','Hội bạn đang thứ 4 / 37','Trang trí','Danh hiệu','Điểm Hội','Giải tuần không thưởng tiền.','Thi xếp hạng cần liên kết Google.','18,4 kg'])assert.ok(content.includes(copy),copy);
  assert.equal(/\p{Extended_Pictographic}/u.test(content),false);
  assert.doesNotMatch(content.replace('Giải tuần không thưởng tiền.',''),/tiền|money|wallet|VND|\d\s*đ\b/i);
  assert.equal(await page.locator('.v2-cups-week li').count(),7);assert.equal(await page.locator('.v2-cups-week [aria-current=date]').count(),1);
  assert.ok((await page.locator('.v2-cups button').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().height))).every(h=>h>=44));
  await page.getByRole('button',{name:'Liên kết',exact:true}).click();assert.equal(await page.evaluate(()=>linked),1);
  const before=await page.evaluate(()=>calls.length);await page.evaluate(async()=>{for(const fn of polls)fn();await new Promise(r=>setTimeout(r,40));});
  assert.ok(await page.evaluate(()=>calls.length)>before,'15-s app refresh fetches while visible');
  await page.click('button[data-page=home]');const hidden=await page.evaluate(()=>calls.length);await page.evaluate(async()=>{for(const fn of polls)fn();await new Promise(r=>setTimeout(r,40));});assert.equal(await page.evaluate(()=>calls.length),hidden,'no cups fetch on other tabs');
  await page.locator('.club-more summary').click();await page.click('button[data-page=ranking]');await page.waitForSelector('.v2-cups h3');
  assert.match(await page.locator('.v2-cups').innerText(),/Hội mạnh nhất[\s\S]*Không bao giờ xoá điểm[\s\S]*Phong độ 4 tuần/);
  assert.equal(await page.locator('#phone').evaluate(e=>{const a=e.querySelector('.v2-cups'),b=[...e.querySelectorAll('h3')].find(h=>h.textContent.startsWith('Mùa 1'));return !!(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING);}),true);
  await page.click('button[data-page=cups]');
  await page.evaluate(async()=>{api.me.googleLinked=true;api.me.entries=[];for(const fn of polls)fn();await new Promise(r=>setTimeout(r,40));});
  await page.locator('.v2-cups-current button').click();await page.waitForFunction(()=>opened.some(a=>a[0]==='jobs4'));
  assert.equal((await page.evaluate(()=>calls.find(c=>c.path==='/register'))).body.kind,'job');
  const valid=await page.locator('.v2-cups-current').innerText();assert.ok(valid.includes('Thi nghề'));
  await page.evaluate(async()=>{api.me.entries=[];for(const fn of polls)fn();await new Promise(r=>setTimeout(r,40));});
  await page.locator('.v2-cups article').filter({has:page.getByRole('heading',{name:'Cờ tướng',exact:true})}).getByRole('button',{name:'Vào thi',exact:true}).click();
  await page.waitForFunction(()=>calls.some(c=>c.club?.kind==='tournament_register'));
  await page.waitForSelector('button[data-page=cups]');await page.click('button[data-page=cups]');
  await page.getByRole('button',{name:'Lập đội',exact:true}).click();await page.waitForFunction(()=>calls.some(c=>c.path==='/relay/create'));
  const team=page.getByRole('textbox',{name:'Mã đội tiếp sức'});await team.fill('8e889d46-00c2-48c0-b2ce-f25dc6ea9115');
  await page.evaluate(async()=>{for(const fn of polls)fn();await new Promise(r=>setTimeout(r,40));});assert.equal(await page.getByRole('textbox',{name:'Mã đội tiếp sức'}).inputValue(),'8e889d46-00c2-48c0-b2ce-f25dc6ea9115');
  await page.getByRole('button',{name:'Vào đội',exact:true}).click();await page.waitForFunction(()=>calls.some(c=>c.path==='/relay/join'));
  await page.evaluate(async()=>{api.current={kind:'delivery_relay',windowStartMs:api.serverAt-1000,windowEndMs:api.serverAt+3600000,available:true};api.me.team={id:'8e889d46-00c2-48c0-b2ce-f25dc6ea9115',creatorId:'a',isCreator:true,startedAt:null,members:[{accountId:'a',ord:0},{accountId:'b',ord:1}]};for(const fn of polls)fn();await new Promise(r=>setTimeout(r,40));});
  await page.getByRole('button',{name:'Bắt đầu tiếp sức',exact:true}).click();await page.waitForFunction(()=>calls.some(c=>c.path==='/relay/start'));await page.waitForFunction(()=>opened.filter(a=>a[0]==='jobs4').length>=2);
  await page.evaluate(async()=>{api.current={kind:'fishing',windowEndMs:api.serverAt+3600000,available:false};for(const fn of polls)fn();await new Promise(r=>setTimeout(r,40));});
  assert.match(await page.locator('.v2-cups-current').innerText(),/Sắp mở/);assert.equal(await page.locator('.v2-cups-current button').count(),0);
  if(process.env.G17B_EVIDENCE){fs.mkdirSync(process.env.G17B_EVIDENCE,{recursive:true});await page.screenshot({path:path.join(process.env.G17B_EVIDENCE,'cups-dom.png')});}
  await page.evaluate(async()=>{dispose();ctx.solo=true;ctx.net=null;window.dispose=mountClub(document.getElementById('phone'),ctx,{tab:'cups'});});
  await page.waitForFunction(()=>document.getElementById('phone').textContent.includes('Chơi cùng bạn bè ở bản online'));
  assert.match(await page.locator('#phone').innerText(),/Bảng này chỉ có khi chơi trực tuyến/);
  assert.deepEqual(errors,[]);await page.evaluate(()=>dispose());
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
});
