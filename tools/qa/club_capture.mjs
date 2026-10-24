import fs from 'node:fs';
import assert from 'node:assert/strict';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
const {chromium}=await import(PW_URL),out='C:/Users/Admin/hp-world-work/phaseD/club-qa',software=process.argv.includes('--software');fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:software?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:gpuChromeArgs()});
const report={software,errors:[],checks:[],screens:[]};
try{
 const f=await (await fetch('http://127.0.0.1:9731/fixture')).json();
 const a=await browser.newPage({viewport:{width:1280,height:900}}),b=await browser.newPage({viewport:{width:390,height:844}});
 for(const [p,id]of [[a,f.ids[0]],[b,f.ids[1]]]){p.on('pageerror',e=>report.errors.push(e.message));p.on('response',r=>{if(r.status()>=400)report.errors.push(`${r.status()} ${r.url()}`);});await p.goto(`http://127.0.0.1:9730/tools/qa/club.html?account=${id}`);}
 await a.getByLabel('Tên hội',{exact:true}).fill('Ban Cang');await a.getByRole('button',{name:'Lập hội',exact:true}).click();await a.getByText('Việc tuần: cùng làm 20 chuyến nghề').waitFor();
 const state=await a.evaluate(()=>call('state'));const cid=state.member.club_id;
 await a.getByRole('button',{name:'Anh em',exact:true}).click();await a.getByLabel('Mã tài khoản',{exact:true}).fill(f.ids[1]);
 await a.getByRole('button',{name:'Mời vào hội',exact:true}).click();
 await a.waitForFunction(async()=>{const s=await call('state');return s.requests.some(r=>r.kind==='invite');});
 await b.evaluate(()=>remount());await b.getByRole('button',{name:'Nhận lời mời',exact:true}).click();await b.getByText('Việc tuần: cùng làm 20 chuyến nghề').waitFor();
 await b.evaluate(()=>call('jobs',{}));await b.getByRole('button',{name:'Ghi công việc đã làm',exact:true}).click();await b.getByText('3/20',{exact:true}).waitFor();
 await b.getByRole('button',{name:'Đồ hội',exact:true}).click();await b.getByRole('button',{name:'Đổi đồ',exact:true}).first().click();await b.getByRole('button',{name:'Đã có',exact:true}).waitFor();
 await b.getByRole('button',{name:'Dùng đồ này',exact:true}).click();await b.waitForFunction(async()=>{const s=await call('state');return s.loadout.some(x=>x.item_id==='uniform');});
 // Server commits, response is lost, app closes before the result: reload retries same UUID.
 await b.getByRole('button',{name:'Hội',exact:true}).click();
 await b.getByLabel('Tiền trong game',{exact:true}).fill('1000');
 await b.evaluate(()=>{const original=window.call;window.call=async(path,body)=>{const r=await original(path,body);if(path==='command'&&body.kind==='donate'){window.lostRequest=body;return {ok:false,error:'network'};}return r;};});
 await b.getByRole('button',{name:'Góp quỹ',exact:true}).click();
 await b.getByRole('button',{name:'Gửi lại lượt này',exact:true}).waitFor();
 const uncertain=await b.evaluate(()=>({body:lostRequest,key:localStorage.getItem(`hp3d.club.pending.v1:${new URLSearchParams(location.search).get('account')}`)}));
 assert.equal(JSON.parse(uncertain.key).reqId,uncertain.body.reqId);
 await b.reload();await b.getByRole('button',{name:'Gửi lại lượt này',exact:true}).click();
 await b.waitForFunction(async()=>{const s=await call('state');return !localStorage.getItem(`hp3d.club.pending.v1:${s.accountId}`);});
 assert.equal((await b.evaluate(()=>call('state'))).clubs.find(c=>c.id===cid).fund,1000);
 await b.evaluate(()=>call('season-title',{}));await b.evaluate(()=>remount());
 await b.getByRole('button',{name:'Đồ hội',exact:true}).click();
 await b.getByRole('article').filter({has:b.getByText('Danh hiệu mùa 2',{exact:true})}).getByRole('button',{name:'Dùng đồ này',exact:true}).click();
 await b.locator('header').getByText('Danh hiệu mùa 2',{exact:true}).waitFor();
 report.checks.push('lost response + app reload retries original UUID without double donation; season reward equip and visible title');
 report.checks.push('two browser clients: create, invite, accept, weekly DB jobs, redeem and equip bound uniform');
 for(const activity of ['race','treasure']){
  const info=await (await fetch('http://127.0.0.1:9731/fixture')).json();
  await a.getByRole('button',{name:'Đi chơi cùng',exact:true}).click();await a.getByLabel('Hoạt động',{exact:true}).selectOption(activity);
  const local=await a.evaluate(now=>{const d=new Date(now+120000);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);},info.now);
  await a.getByLabel('Giờ hẹn (giờ máy của bạn)',{exact:true}).fill(local);await a.getByRole('button',{name:'Đặt lịch',exact:true}).click();
  await a.waitForFunction(async kind=>{const s=await call('state');return s.events.some(e=>e.kind===kind);},activity);
  const scheduled=await a.evaluate(async kind=>(await call('state')).events.find(e=>e.kind===kind),activity),event={eventId:scheduled.id};
  await b.evaluate(ms=>call('advance',{point:'station',ms}),Math.max(1000,Date.parse(scheduled.starts_at)-info.now));assert.equal((await b.evaluate(eventId=>command('enter',{eventId}),event.eventId)).ok,true);
  for(const point of activity==='race'?['station','opera','quanhoa','station']:['station','opera','quanhoa']){
   await b.evaluate(point=>call('advance',{point,ms:10000}),point);const r=await b.evaluate(eventId=>command('step',{eventId}),event.eventId);assert.equal(r.ok,true,JSON.stringify(r));
  }
  await b.evaluate(()=>call('advance',{ms:1200000}));assert.equal((await b.evaluate(eventId=>command('settle',{eventId}),event.eventId)).ok,true);report.checks.push(activity+' completed via browser and server fixture authority');
 }
 for(const [p,width,height]of [[a,1280,900],[b,390,844],[b,320,740],[b,844,390]]){
  await p.setViewportSize({width,height});await p.evaluate(()=>remount());await p.getByText('Việc tuần: cùng làm 20 chuyến nghề').waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await p.screenshot({path:`${out}/club-${width}.jpg`,quality:85,fullPage:true});report.screens.push({width,height});
 }
 await a.goto(`http://127.0.0.1:9730/tools/qa/club.html?account=${f.ids[0]}&lang=en`);
 await a.getByRole('button',{name:'Club shop',exact:true}).click();await a.getByText('Club uniform',{exact:true}).waitFor();
 await a.getByRole('button',{name:'Activities',exact:true}).click();await a.getByLabel('Friendly opponent',{exact:true}).waitFor();
 const phone=await a.evaluate(async()=>{const {registerClubPhone}=await import('/js/club_app.js');let app;registerClubPhone(a=>app=a);window.dispose?.();const root=document.querySelector('#app'),parent=root.parentNode,wrapper=document.createElement('section'),seen=[];parent.append(wrapper);wrapper.append(root);wrapper.addEventListener('keydown',e=>{seen.push(e.key);e.stopPropagation();});app.mount(root,{lang:'en',net:{club:b=>call(b?'command':'state',b)}});const input=document.createElement('input');root.append(input);input.dispatchEvent(new KeyboardEvent('keydown',{key:'w',bubbles:true}));input.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));app.unmount();parent.append(root);wrapper.remove();return {id:app.id,solo:app.solo,children:root.childElementCount,seen};});
 assert.deepEqual(phone,{id:'club',solo:false,children:0,seen:['Escape']});report.checks.push('English UI and phone app registration/mount/unmount, typing isolation and Escape back');
 // Bounded badge generation, cache reuse, and all six original glyphs.
 const perf=await a.evaluate(async()=>{const {clubCanvas}=await import('/js/club_badge.js');const {BADGE_PARTS,BADGE_COLORS}=await import('/js/shared/club.js');const start=performance.now();let cached;for(let i=0;i<600;i++){const c=await clubCanvas({part:BADGE_PARTS[i%6],color:BADGE_COLORS[i%6]});if(i===0)cached=c;if(i===594&&c!==cached)throw Error('cache missed');}return {ms:performance.now()-start,count:600};});report.badges=perf;
 assert.deepEqual(report.errors,[]);report.ok=true;
}finally{await browser.close();fs.writeFileSync(`${out}/browser${software?'-cpu':''}.json`,JSON.stringify(report,null,2));}
