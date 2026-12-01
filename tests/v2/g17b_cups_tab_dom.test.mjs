import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {PW_URL} from '../../tools/qa/pw.mjs';
import {envSkip} from '../helpers/env_gate.mjs';
import {cupsViewModel,strongestViewModel,cupsFetcher} from '../../js/v2/cups_tab.js';
import {WEEKLY_CUPS,BOARDS} from '../../js/shared/v2/rep.js';
import {cupWeek} from '../../js/shared/v2/cups/rules.js';
import {clubItemLabel} from '../../js/club_pending.js';

async function waitForCups(page,heading){
 try{
  await page.getByRole('heading',{name:heading,exact:true}).waitFor();
  await page.waitForFunction(()=>![...document.querySelectorAll('[data-app="cups"] [aria-busy]')].some(e=>e.getAttribute('aria-busy')==='true')&&[...document.querySelectorAll('link[rel=stylesheet]')].every(l=>l.sheet));
 }catch(error){
  const diagnostic=await page.evaluate(()=>({text:document.querySelector('#phone')?.innerText,errors:[...document.querySelectorAll('[data-error]')].map(e=>e.dataset.error),flag:window.ctx?.game?.v2?.getV2Enabled?.(),online:window.ctx?.game?.net?.online,account:window.ctx?.game?.net?.economyAccountId?.()}));
  throw Error('Cups mount did not complete: '+JSON.stringify(diagnostic),{cause:error});
 }
}

const at=Date.parse('2026-11-02T11:00:00Z');
function response(){const w=cupWeek(WEEKLY_CUPS,at);return {...w,serverAt:at,current:{...w.current,jobId:'banh_da_cua',available:true},
  days:w.days.map(d=>d.kind==='job'?{...d,jobId:'banh_da_cua'}:d),
  me:{googleLinked:false,club:{id:'club-a',name:'Bến Sông'},entries:[{kind:'job',division:'skilled',score:1.21,place:null}],team:null,chessDivision:'skilled'},
  standings:{job:{skilled:[]}},clubPos:{job:{rank:4,count:37}},chess:[{division:'skilled',tournamentId:'8e889d46-00c2-48c0-b2ce-f25dc6ea9115',state:'registration'}],
  lastWeek:[{kind:'fishing',club:{name:'Bến Sông'},rank:1,value:18400}],rewards:{kinds:['decoration','title','club_points']},
  strongest:{allTime:[{rank:1,clubId:'club-a',name:'Bến Sông',value:700}],form:[{rank:1,clubId:'club-a',name:'Bến Sông',value:125}],mine:null}};}
const scan=value=>{if(value&&typeof value==='object')for(const[k,v]of Object.entries(value)){assert.doesNotMatch(k,/money|wallet|price|balance|vnd/i);scan(v);}};

test('cup and strongest models are pure, localized, data-led and contain no financial keys',()=>{
 const api=response(),before=JSON.stringify(api),vm=cupsViewModel(api,{lang:'vi',nowMs:at});scan(vm);scan(strongestViewModel(api,{lang:'vi'}));
 assert.equal(vm.current.title,'Thi nghề: Bánh đa cua');assert.equal(vm.current.best,'1,21');assert.equal(vm.current.division,'Bảng Thạo nghề');
 assert.equal(vm.current.position,'Hội bạn đang thứ 4 / 37');assert.equal(vm.days.filter(d=>d.today).length,1);assert.match(vm.lastWeek[0],/18,4 kg/);
 assert.deepEqual(vm.days.map(d=>d.short),['Nấu','Nấu','Cá','Cá','Cờ','Cờ','Giao']);assert.equal(vm.days[6].title,'Tiếp sức giao hàng');
 assert.equal(strongestViewModel(api,{lang:'vi'}).formTitle,`Phong độ ${BOARDS.find(r=>r.id==='strongest_club').formWeeks} tuần`);
 assert.equal(cupsViewModel(api,{lang:'en',nowMs:at}).current.best,'1.21');assert.equal(JSON.stringify(api),before);
 assert.ok(Object.isFrozen(vm.current));assert.ok(Object.isFrozen(vm.days));scan(cupsViewModel({}));
 for(const kind of ['job','fishing','chess','delivery_relay'])for(const n of [1,2,3]){
  assert.match(clubItemLabel(`cup-${kind}-${n}-title`),new RegExp('Hạng '+n));assert.match(clubItemLabel(`cup-${kind}-${n}-title`,true),new RegExp('Place '+n));
 }
});

test('G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity',async t=>{
 const chrome=process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'/usr/bin/chromium');
 const reason=envSkip('G17bF DOM',{missing:fs.existsSync(chrome)?[]:['Chromium executable'],owner:'I1',hint:'Set CHROME_PATH to an installed Chromium browser.'});if(reason){t.skip(reason);return;}
 const root=fileURLToPath(new URL('../../',import.meta.url)),evidence=process.env.G17BF_EVIDENCE,baseRef=process.env.G17BF_BASE;
 const baseline=baseRef?execFileSync('git',['show',`${baseRef}:js/club_app.js`],{cwd:root,encoding:'utf8'}):null;
 if(baseline){
  const candidate=fs.readFileSync(path.join(root,'js/club_app.js'),'utf8');
  assert.equal(candidate.replace(/\n if\(cupsEnabled\)\{\n[^]*?\n \}/,''),baseline,'only the enabled branch changes the legacy app source');
  assert.equal(fs.readFileSync(path.join(root,'css/club.css'),'utf8'),execFileSync('git',['show',`${baseRef}:css/club.css`],{cwd:root,encoding:'utf8'}));
 }
 const errors=[],consoleErrors=[],failed=[],requests=[],metrics=[];
 const types={'.json':'application/json','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
 const server=http.createServer((req,res)=>{res.setHeader('Cache-Control','no-store');
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/ui3/components.css"><style>body{margin:0;background:var(--bg)}#phone{width:min(100%,680px);margin:auto}#app{max-height:none}</style><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><main id="phone"><section id="app"></section></main></html>`);return;}
  if(pathname==='/js/g17bf_base_club_app.js'&&baseline){res.writeHead(200,{'content-type':'text/javascript'}).end(baseline);return;}
  if(pathname==='/favicon.ico'){res.writeHead(204).end();return;}
  try{const file=path.join(root,pathname);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'}).end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 if(evidence)fs.mkdirSync(evidence,{recursive:true});
 try{
  const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-webgl']});
  const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});page.on('request',r=>requests.push(new URL(r.url()).pathname));page.on('requestfailed',r=>failed.push(r.url()));page.on('response',r=>{if(r.status()>=400)failed.push(`${r.status()} ${r.url()}`);});
  await page.goto(`http://127.0.0.1:${server.address().port}/?v2=0`);
  await page.evaluate(async hasBaseline=>{
   window.mountCandidate=(await import('/js/club_app.js')).mountClub;
   window.v2=(await import('/js/v2/registry.js')).createV2Registry();
   if(hasBaseline)window.mountBase=(await import('/js/g17bf_base_club_app.js')).mountClub;
   const badge={part:'flower',color:'#168b88'};
   window.clubState={ok:true,accountId:'a',member:{club_id:'club-a',account_id:'a',role:'member'},clubs:[{id:'club-a',name:'Bến Sông',level:1,badge}],members:[],headquarters:[],invitations:[],loadout:[],items:[],events:[],requests:[],log:[],trophies:[],tournaments:[],ranking:[{name:'Mùa cũ',badge,score:12}],season:1,weekly:{progress:0,target:20},serverAt:0};
   window.calls=[];window.ctx={lang:'vi',shell:{},game:{v2:{getV2Enabled:()=>v2.enabled()}},openApp(){},net:{club:async()=>structuredClone(clubState),cups:async(path='',body)=>{calls.push({path,body});return body?{ok:true}:structuredClone(window.api);}}};
   ctx.net.online=true;ctx.net.cfg={v2:true};ctx.net.economyAccountId=()=>clubState.accountId;ctx.game.net=ctx.net;
   window.show=({api,on=true,tab='cups',base=false})=>{window.dispose?.();window.api=api;clubState.serverAt=api.serverAt;history.replaceState({},'',on?'/?v2=1':'/?v2=0');v2.init({v2:{search:location.search}});window.dispose=(base?mountBase:mountCandidate)(document.getElementById('app'),ctx,{tab});};
  },!!baseline);
  const render=async(api,{on=true,tab='cups',base=false}={})=>{
   await page.evaluate(options=>show(options),{api,on,tab,base});
   if(on){const en=await page.evaluate(()=>ctx.lang==='en');await waitForCups(page,tab==='ranking'?(en?'Strongest clubs':'Hội mạnh nhất'):(en?'Rewards':'Phần thưởng'));}else await page.getByRole('tablist',{name:'Mục của Hội',exact:true}).waitFor();
   await page.locator('.club-more').evaluate(e=>{e.open=true;});await page.evaluate(()=>document.fonts.ready);
   await page.waitForFunction(()=>getComputedStyle(document.querySelector('.club-identity')).display==='flex');
  };
  const snapshot=async()=>{await page.waitForLoadState('networkidle');await page.waitForFunction(()=>[...document.querySelectorAll('#app svg use')].every(e=>e.getBBox().width>0));return page.locator('#app').evaluate(root=>({html:root.outerHTML,styles:[root,...root.querySelectorAll('*')].map(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {tag:e.tagName,x:r.x,y:r.y,width:r.width,height:r.height,color:s.color,background:s.backgroundColor,display:s.display,font:s.font,padding:s.padding,margin:s.margin,wrap:s.overflowWrap};})}));};
  const shot=async name=>{if(evidence){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:path.join(evidence,name+'.png'),fullPage:true,animations:'disabled'});}};
  const measure=()=>page.evaluate(()=>{
   const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
   const rgb=s=>{const values=s.match(/[\d.]+/g)?.map(Number)||[0,0,0,0];return [...values.slice(0,3),values[3]??1];};
   const over=(a,b)=>a.slice(0,3).map((c,i)=>c*a[3]+b[i]*(1-a[3]));
   const luminance=a=>a.map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[0.2126,0.7152,0.0722][i],0);
   const contrast=e=>{let bg=[255,255,255],ancestors=[];for(let n=e;n;n=n.parentElement)ancestors.push(n);for(const n of ancestors.reverse())bg=over(rgb(getComputedStyle(n).backgroundColor),bg);const a=luminance(over(rgb(getComputedStyle(e).color),bg)),b=luminance(bg);return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);};
   const line=e=>{const range=document.createRange();range.selectNodeContents(e);const s=getComputedStyle(e);return {text:e.textContent,client:e.clientWidth,scroll:e.scrollWidth,wrap:s.overflowWrap,whiteSpace:s.whiteSpace,textWidth:range.getBoundingClientRect().width,lines:new Set([...range.getClientRects()].map(r=>r.y)).size};};
   const gate=document.querySelector('.v2-cups-gate'),cta=document.querySelector('.v2-cups-current .primary');
   return {pills:[...document.querySelectorAll('.club-actions button,.u3-app-tabs button')].map(line),
    primary:[...document.querySelectorAll('.v2-cups .primary')].map(e=>{const s=getComputedStyle(e),p=getComputedStyle(e.parentElement);return {text:e.textContent,classes:e.className,...rect(e),innerWidth:e.parentElement.clientWidth-parseFloat(p.paddingLeft)-parseFloat(p.paddingRight)};}),
    disabled:[...document.querySelectorAll('.v2-cups button:disabled')].map(e=>({text:e.textContent,contrast:contrast(e),opacity:getComputedStyle(e).opacity,colour:getComputedStyle(e).color,background:getComputedStyle(e).backgroundColor})),
    targets:[...document.querySelectorAll('.v2-cups button')].map(e=>({name:e.getAttribute('aria-label')||e.textContent,...rect(e)})),
    week:[...document.querySelectorAll('.v2-cups-week .v2k-week-cell')].map(e=>({label:e.getAttribute('aria-label'),width:e.getBoundingClientRect().width,today:e.dataset.state==='today',background:getComputedStyle(e).backgroundColor,border:getComputedStyle(e).borderBottomWidth,borderColor:getComputedStyle(e).borderBottomColor,lines:[...e.querySelectorAll('span')].map(line)})),
    rankings:[...document.querySelectorAll('.v2-cups-ranking li')].map(e=>({text:e.textContent,display:getComputedStyle(e).display,marker:getComputedStyle(e).listStyleType,rank:e.querySelector('.v2-cups-rank').textContent,name:e.querySelector('.v2-cups-name').textContent,value:rect(e.querySelector('.v2-cups-value')),numerals:getComputedStyle(e.querySelector('.v2-cups-value')).fontVariantNumeric,row:rect(e)})),
    gateAbove:!!(gate&&cta&&gate.getBoundingClientRect().bottom<=cta.getBoundingClientRect().top),
    sizes:Object.fromEntries(['best','position','countdown'].map(key=>{const e=document.querySelector('.v2-cups-'+key);return [key,e?parseFloat(getComputedStyle(e).fontSize):null];})),
    chips:[...document.querySelectorAll('.v2-cups-chip')].map(e=>({tag:e.tagName,background:getComputedStyle(e).backgroundColor,border:getComputedStyle(e).borderWidth,height:rect(e).height})),
    overflow:document.documentElement.scrollWidth>innerWidth,cards:[...document.querySelectorAll('.v2-cups article')].map(e=>e.textContent)};
  });
  const record=async(name)=>{const data=await measure();metrics.push({name,...data});if(evidence)fs.writeFileSync(path.join(evidence,'dom-metrics.json'),JSON.stringify(metrics,null,2));return data;};
  const checkPills=m=>{assert.equal(m.overflow,false);for(const p of m.pills){assert.ok(p.client>0);assert.ok(p.scroll<=p.client,`${p.text}: ${p.scroll}>${p.client}`);assert.notEqual(p.wrap,'anywhere');assert.equal(p.whiteSpace,'nowrap');assert.equal(p.lines,1,p.text);}};
  const checkControls=async(row,name,m)=>{
   await row.test(name+' named primary controls and D1 size',()=>{
    assert.ok(m.primary.length);for(const c of m.primary){assert.ok(['Vào thi','Enter cup','Bắt đầu tiếp sức','Start relay'].includes(c.text),c.text);assert.ok(c.width>=44&&c.height>=44,c.text);}
    for(const target of m.targets)assert.ok(target.width>=44&&target.height>=44,JSON.stringify(target));
    for(const text of m.cards)assert.doesNotMatch(text,/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i);
   });
   await row.test(name+' primary controls fill the card',()=>{for(const c of m.primary)assert.ok(Math.abs(c.width-c.innerWidth)<=1,`${c.text}: width ${c.width}, card ${c.innerWidth}`);});
   await row.test(name+' disabled text contrast >=4.5',()=>{for(const c of m.disabled){assert.ok(c.contrast>=4.5,`${c.text}: ${c.contrast}`);assert.equal(c.opacity,'1');}});
  };
  for(const width of [390,1280])for(const theme of ['day','night'])await t.test(`${width} px ${theme}`,async row=>{
   await page.setViewportSize({width,height:800});await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
   const suffix=`${width===390?'phone':'desktop'}-${theme}`,api=response();
   const named=(id,name,clubId='club-a')=>({id,clubId,creatorId:name,creatorName:name,members:[{accountId:name,ord:0,name}]});
   api.openTeams=[named('8e889d46-00c2-48c0-b2ce-f25dc6ea9115','Lan'),named('8e889d46-00c2-48c0-b2ce-f25dc6ea9116','Bình'),named('8e889d46-00c2-48c0-b2ce-f25dc6ea9117','Hội khác','club-b')];
   await render(api,{on:false,tab:'home',base:!!baseline});const off=await snapshot();
   if(!metrics.length){assert.equal(requests.some(p=>p.endsWith('/cups.css')||p.endsWith('/cups_tab.js')),false,'flag off never loads cups');}
   await render(api,{on:false,tab:'home'});assert.deepEqual(await snapshot(),off);assert.equal(await page.locator('.club-cups-enabled').count(),0);
   await render(api);let m=await record(`weekly-${suffix}`);checkPills(m);await checkControls(row,'weekly',m);assert.ok(m.disabled.length);assert.ok(m.gateAbove);assert.ok(m.sizes.best>=28);assert.ok(m.sizes.position>=22);assert.ok(m.sizes.countdown>=18);
   assert.deepEqual(m.week.map(d=>d.lines.at(-1).text),['Nấu','Nấu','Cá','Cá','Cờ','Cờ','Giao']);assert.match(m.week[6].label,/Tiếp sức giao hàng/);
   await row.test('WeekStrip text stays on one line inside each day',()=>{for(const day of m.week)for(const part of day.lines){assert.equal(part.lines,1);assert.ok(part.scroll<=part.client,part.text);assert.ok(part.textWidth<=day.width+1,`${part.text}: text ${part.textWidth}, day ${day.width}`);}});
   const today=m.week.find(d=>d.today);assert.ok(parseFloat(today.border)>=2,'current WeekStrip marks today with a visible border');assert.notEqual(today.borderColor,'rgba(0, 0, 0, 0)');assert.match(today.label,/Hôm nay/);
   assert.ok(m.chips.every(c=>c.tag==='SPAN'&&c.border==='0px'&&c.height<44&&c.background!=='rgba(0, 0, 0, 0)'));
   await page.locator('.v2-cups-current').getByRole('button',{name:'Vào thi',exact:true}).hover({force:true});await checkControls(row,'disabled hover',await record(`disabled-hover-${suffix}`));await shot(`weekly-${suffix}`);
   api.strongest.allTime.push({rank:2,clubId:'club-b',name:'Cầu Cảng',value:65},{rank:12,clubId:'club-c',name:'Hội Phố Biển',value:9});
   await render(api,{tab:'ranking'});m=await record(`ranking-${suffix}`);checkPills(m);assert.equal(m.rankings.length,4);
   for(const r of m.rankings){assert.equal(r.marker,'none');assert.equal(r.display,'flex');assert.ok(!r.rank.includes('.'));assert.doesNotMatch(r.text,/^\d+\.\s*\d+\./);assert.match(r.numerals,/tabular-nums/);assert.ok(Math.abs(r.value.right-r.row.right)<=1);}
   await shot(`ranking-${suffix}`);
   api.me.googleLinked=true;await render(api);await page.waitForSelector('.v2-cups-teams');
   assert.deepEqual(await page.locator('.v2-cups-teams button').allTextContents(),['Vào đội của Lan','Vào đội của Bình']);assert.equal(await page.locator('.v2-cups-relay input').count(),0);
   await checkControls(row,'named relay teams',await record(`teams-${suffix}`));await shot(`teams-${suffix}`);
   const joined=await page.evaluate(()=>calls.filter(c=>c.path==='/relay/join').length);
   await page.getByRole('button',{name:'Vào đội của Lan',exact:true}).click();await page.waitForFunction(before=>calls.filter(c=>c.path==='/relay/join'&&c.body.teamId==='8e889d46-00c2-48c0-b2ce-f25dc6ea9115').length>before,joined);
   const sunday=at+6*86400000,week=cupWeek(WEEKLY_CUPS,sunday);Object.assign(api,week,{serverAt:sunday,current:{...week.current,available:true}});
   api.me.team={...api.openTeams[0],isCreator:true,startedAt:null,members:[{accountId:'Lan',ord:0,name:'Lan'},{accountId:'a',ord:1,name:'An'}]};
   await render(api);m=await record(`relay-${suffix}`);checkPills(m);await checkControls(row,'relay',m);assert.equal(m.primary.some(c=>c.text==='Bắt đầu tiếp sức'),true);
   assert.equal(await page.locator('.v2-cups-relay h3').innerText(),'Đội của Lan');assert.deepEqual(await page.locator('.v2-cups-roster li').allTextContents(),['Lan','An']);
   assert.match(await page.locator('.v2-cups-current h3').innerText(),/Tiếp sức giao hàng/);await shot(`relay-${suffix}`);
   api.me.googleLinked=false;await render(api);await checkControls(row,'relay disabled',await record(`relay-disabled-${suffix}`));assert.equal(await page.getByRole('button',{name:'Bắt đầu tiếp sức',exact:true}).isDisabled(),true);
   api.me.googleLinked=true;
   await page.evaluate(()=>{ctx.lang='en';document.documentElement.lang='en';});
   const enApi=response();enApi.me.googleLinked=true;enApi.me.entries=[];await render(enApi);
   const enter=page.locator('.v2-cups-current').getByRole('button',{name:'Enter cup',exact:true});
   const registered=await page.evaluate(()=>calls.filter(c=>c.path==='/register'&&c.body.kind==='job').length);
   assert.equal(await enter.isEnabled(),true);await enter.click();await page.waitForFunction(before=>calls.filter(c=>c.path==='/register'&&c.body.kind==='job').length>before,registered);
   const created=await page.evaluate(()=>calls.filter(c=>c.path==='/relay/create').length);
   await page.getByRole('button',{name:'Create team',exact:true}).click();await page.waitForFunction(before=>calls.filter(c=>c.path==='/relay/create').length>before,created);
   const enMeasure=await record(`english-actions-${suffix}`);await checkControls(row,'English actions',enMeasure);await shot(`english-actions-${suffix}`);
   api.me.googleLinked=true;await render(api);
   const started=await page.evaluate(()=>calls.filter(c=>c.path==='/relay/start').length);
   await page.getByRole('button',{name:'Start relay',exact:true}).click();await page.waitForFunction(before=>calls.filter(c=>c.path==='/relay/start').length>before,started);
   await checkControls(row,'English relay',await record(`english-relay-${suffix}`));await shot(`english-relay-${suffix}`);
   await page.evaluate(()=>{ctx.lang='vi';document.documentElement.lang='vi';});
   await render(response(),{on:false,tab:'home'});assert.deepEqual(await snapshot(),off,'flag off stays identical after cups CSS has loaded');await shot(`flag-off-${suffix}`);
  });
  assert.deepEqual(errors,[]);assert.deepEqual(consoleErrors,[]);assert.deepEqual(failed,[]);t.diagnostic(`flag-off baseline: ${baseRef||'same session'}; ${metrics.length} DOM measurements; no WebGL`);
 }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));if(evidence)fs.writeFileSync(path.join(evidence,'browser-errors.json'),JSON.stringify({errors,consoleErrors,failed},null,2));}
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
 const root=fileURLToPath(new URL('../../',import.meta.url)),requests=[],errors=[],consoleErrors=[],failed=[],types={'.json':'application/json','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
 const server=http.createServer((req,res)=>{res.setHeader('Cache-Control','no-store');const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/favicon.ico'){res.writeHead(204).end();return;}
  if(pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/ui3/components.css"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><button id="accountBtn" hidden>Account</button><main id="phone"></main>');return;}
  try{const file=path.join(root,pathname),bytes=fs.readFileSync(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'}).end(bytes);}catch{res.writeHead(404).end();}
 });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-webgl']});
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:900,height:520}}),page=await context.newPage();page.setDefaultTimeout(10000);
  page.on('request',r=>requests.push(new URL(r.url()).pathname));page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});page.on('requestfailed',r=>failed.push(r.url()));page.on('response',r=>{if(r.status()>=400)failed.push(r.url());});
  await page.goto(`http://127.0.0.1:${server.address().port}/?v2=0`);
  await page.evaluate(async api=>{
    window.api=api;window.calls=[];window.opened=[];window.linked=0;document.getElementById('accountBtn').onclick=()=>linked++;
    const native=setInterval;window.polls=[];window.setInterval=(fn,delay,...args)=>delay===15000?(polls.push(fn),-1):native(fn,delay,...args);
    const badge={part:'flower',color:'#168b88'};window.base={ok:true,accountId:'a',member:{club_id:'club-a',account_id:'a',role:'member'},clubs:[{id:'club-a',name:'Bến Sông',level:1,badge}],members:[],headquarters:[],invitations:[],loadout:[],items:[],events:[],requests:[],log:[],trophies:[],tournaments:[],ranking:[{name:'Mùa cũ',badge,score:12}],season:1,weekly:{progress:0,target:20},serverAt:api.serverAt};
    window.v2=(await import('/js/v2/registry.js')).createV2Registry();v2.init({v2:{search:location.search}});window.ctx={lang:'vi',shell:{},game:{v2:{getV2Enabled:()=>v2.enabled()}},openApp:(...args)=>opened.push(args),net:{club:async body=>{if(body){calls.push({club:body});return {ok:true};}return structuredClone(base);},cups:async(path='',body)=>{calls.push({path,body});return body?{ok:true}:structuredClone(window.api);}}};
    ctx.net.online=true;ctx.net.cfg={v2:true};ctx.net.economyAccountId=()=>base.accountId;ctx.game.net=ctx.net;
    const {mountClub}=await import('/js/club_app.js');window.mountClub=mountClub;window.dispose=mountClub(document.getElementById('phone'),ctx);
  },response());
  await page.getByRole('tablist',{name:'Mục của Hội',exact:true}).waitFor();
  assert.deepEqual(await page.locator('[data-app-tabs=club] button').evaluateAll(es=>es.map(e=>e.dataset.page)),['home','members','tournaments','headquarters']);
  assert.deepEqual(await page.locator('.club-actions button').evaluateAll(es=>es.map(e=>e.dataset.page)),['shop','events','ranking','chat']);
  assert.equal(requests.some(p=>p.endsWith('/cups_tab.js')),false);assert.equal(await page.evaluate(()=>calls.length),0);
  await page.evaluate(async()=>{dispose();history.replaceState({},'','/?v2=1');v2.init({v2:{search:location.search}});window.polls=[];window.dispose=mountClub(document.getElementById('phone'),ctx);});
  await page.getByRole('tab',{name:'Giải tuần',exact:true}).waitFor();
  assert.deepEqual(await page.locator('[data-app-tabs=club] button').evaluateAll(es=>es.map(e=>e.dataset.page)),['home','members','tournaments','cups']);
  assert.equal(await page.locator('.club-actions button[data-page=headquarters]').count(),1);
  assert.equal(requests.some(p=>p.endsWith('/cups_tab.js')),false,'lazy until the tab opens');
  await page.getByRole('tab',{name:'Giải tuần',exact:true}).click();await waitForCups(page,'Phần thưởng');
  const content=await page.locator('.v2-cups').innerText();
  for(const copy of ['T2','CN','Hôm nay','Thi nghề: Bánh đa cua','Bảng Thạo nghề','1,21','Hội bạn đang thứ 4 / 37','Trang trí','Danh hiệu','Điểm Hội','Giải tuần không thưởng tiền.','Thi xếp hạng cần liên kết Google.','18,4 kg'])assert.ok(content.includes(copy),copy);
  assert.equal(/\p{Extended_Pictographic}/u.test(content),false);
  assert.doesNotMatch(content.replace('Giải tuần không thưởng tiền.',''),/tiền|money|wallet|VND|\d\s*đ\b/i);
  assert.equal(await page.locator('.v2-cups-week .v2k-week-cell').count(),7);assert.equal(await page.locator('.v2-cups-week [data-state=today]').count(),1);
  assert.ok((await page.locator('.v2-cups button').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().height))).every(h=>h>=44));
  await page.getByRole('button',{name:'Liên kết',exact:true}).click();assert.equal(await page.evaluate(()=>linked),1);
  const before=await page.evaluate(()=>calls.length);await page.evaluate(async()=>{for(const fn of polls)fn();});
  await page.waitForFunction(count=>calls.length>count,before);await waitForCups(page,'Phần thưởng');
  assert.ok(await page.evaluate(()=>calls.length)>before,'15-s app refresh fetches while visible');
  await page.getByRole('tab',{name:'Tổng quan',exact:true}).click();const hidden=await page.evaluate(()=>calls.length);await page.evaluate(async()=>{for(const fn of polls)fn();});assert.equal(await page.evaluate(()=>calls.length),hidden,'no cups fetch on other tabs');
  await page.locator('.club-more summary').click();await page.getByRole('navigation',{name:'Thêm mục của Hội',exact:true}).getByRole('button',{name:'Mùa giải',exact:true}).click();await waitForCups(page,'Hội mạnh nhất');
  assert.match(await page.locator('.v2-cups').innerText(),/Hội mạnh nhất[\s\S]*Không bao giờ xoá điểm[\s\S]*Phong độ 4 tuần/);
  assert.equal(await page.locator('#phone').evaluate(e=>{const a=e.querySelector('.v2-cups'),b=[...e.querySelectorAll('h3')].find(h=>h.textContent.startsWith('Mùa 1'));return !!(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING);}),true);
  await page.getByRole('tab',{name:'Giải tuần',exact:true}).click();
  await page.evaluate(async()=>{api.me.googleLinked=true;api.me.entries=[];for(const fn of polls)fn();});
  await page.locator('.v2-cups-current').getByRole('button',{name:'Vào thi',exact:true}).click();await page.waitForFunction(()=>opened.some(a=>a[0]==='jobs4'));
  assert.equal((await page.evaluate(()=>calls.find(c=>c.path==='/register'))).body.kind,'job');
  const valid=await page.locator('.v2-cups-current').innerText();assert.ok(valid.includes('Thi nghề'));
  await page.evaluate(async()=>{api.me.entries=[];for(const fn of polls)fn();});
  await page.locator('.v2-cups article').filter({has:page.getByRole('heading',{name:'Cờ tướng',exact:true})}).getByRole('button',{name:'Vào thi',exact:true}).click();
  await page.waitForFunction(()=>calls.some(c=>c.club?.kind==='tournament_register'));
  await page.getByRole('tab',{name:'Giải tuần',exact:true}).waitFor();await page.getByRole('tab',{name:'Giải tuần',exact:true}).click();
  await page.getByRole('button',{name:'Lập đội',exact:true}).click();await page.waitForFunction(()=>calls.some(c=>c.path==='/relay/create'));
  await page.evaluate(async()=>{api.openTeams=[{id:'8e889d46-00c2-48c0-b2ce-f25dc6ea9115',clubId:'club-a',creatorId:'b',creatorName:'Lan',members:[{accountId:'b',ord:0,name:'Lan'}]}];for(const fn of polls)fn();});
  const team=page.getByRole('button',{name:'Vào đội của Lan',exact:true});await team.waitFor();
  await page.evaluate(async()=>{for(const fn of polls)fn();});assert.equal(await team.count(),1,'open team survives polling without an ID draft');
  await team.click();await page.waitForFunction(()=>calls.some(c=>c.path==='/relay/join'));
  assert.equal((await page.evaluate(()=>calls.find(c=>c.path==='/relay/join'))).body.teamId,'8e889d46-00c2-48c0-b2ce-f25dc6ea9115');
  await page.evaluate(async()=>{api.current={kind:'delivery_relay',windowStartMs:api.serverAt-1000,windowEndMs:api.serverAt+3600000,available:true};api.me.team={id:'8e889d46-00c2-48c0-b2ce-f25dc6ea9115',creatorId:'a',creatorName:'An',isCreator:true,startedAt:null,members:[{accountId:'a',ord:0,name:'An'},{accountId:'b',ord:1,name:'Lan'}]};for(const fn of polls)fn();});
  await page.getByRole('heading',{name:'Đội của An',exact:true}).waitFor();
  assert.match(await page.locator('.v2-cups-relay').innerText(),/Đội của An/);assert.doesNotMatch(await page.locator('.v2-cups-relay').innerText(),/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|Thành viên/i);
  await page.getByRole('button',{name:'Bắt đầu tiếp sức',exact:true}).click();await page.waitForFunction(()=>calls.some(c=>c.path==='/relay/start'));await page.waitForFunction(()=>opened.filter(a=>a[0]==='jobs4').length>=2);
  await page.evaluate(async()=>{api.current={kind:'fishing',windowEndMs:api.serverAt+3600000,available:false};for(const fn of polls)fn();});
  await page.getByText('Giải này chưa khả dụng trong phiên này.',{exact:true}).waitFor();
  assert.match(await page.locator('.v2-cups-current').innerText(),/Giải này chưa khả dụng trong phiên này\./);assert.equal(await page.locator('.v2-cups-current button').count(),0);
  if(process.env.G17B_EVIDENCE){fs.mkdirSync(process.env.G17B_EVIDENCE,{recursive:true});await page.screenshot({path:path.join(process.env.G17B_EVIDENCE,'cups-dom.png')});}
  await page.evaluate(async()=>{dispose();ctx.solo=true;ctx.net=null;window.dispose=mountClub(document.getElementById('phone'),ctx,{tab:'cups'});});
  await page.getByRole('heading',{name:'Chơi cùng bạn bè ở bản online',exact:true}).waitFor();
  assert.match(await page.locator('#phone').innerText(),/Bảng này chỉ có khi chơi trực tuyến/);
  assert.deepEqual(errors,[]);assert.deepEqual(consoleErrors,[]);assert.deepEqual(failed,[]);await page.evaluate(()=>dispose());
  if(process.env.G17B_EVIDENCE)fs.writeFileSync(path.join(process.env.G17B_EVIDENCE,'actions.json'),JSON.stringify({calls:await page.evaluate(()=>calls),opened:await page.evaluate(()=>opened),errors,consoleErrors,failed},null,2));
 }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
