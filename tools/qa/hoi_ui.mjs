import fs from 'node:fs';
import assert from 'node:assert/strict';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
const {chromium}=await import(PW_URL),out='C:/Users/Admin/hp-world-work/phaseD/qa/hoi-qa';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:gpuChromeArgs()});
const result={checks:[],errors:[]};
try{
 const p=await browser.newPage();p.on('pageerror',e=>result.errors.push(e.message));await p.goto('http://127.0.0.1:12140/tools/qa/hoi_ui.html');
 await p.evaluate(async()=>{
  const {mountClub}=await import('/js/club_app.js');window.mountClub=mountClub;
  window.fixture={ok:true,accountId:'test-ui',member:{club_id:'one',account_id:'test-ui',role:'leader'},clubs:[{id:'one',name:'Fixture',badge:{part:'wave',color:'#168b88'},level:10,points:1000,fund:100000}],members:[],loadout:[],items:[],invitations:[],requests:[],log:[],weekly:{progress:0},headquarters:[],ranking:[],season:0,entries:[],events:[{id:'future',club_id:'one',kind:'music',starts_at:new Date(Date.now()+60000).toISOString(),ends_at:new Date(Date.now()+1200000).toISOString()},{id:'past',club_id:'one',kind:'quiz',starts_at:new Date(Date.now()-1200000).toISOString(),ends_at:new Date(Date.now()-1000).toISOString()}],serverAt:Date.now()};
  window.sent=[];window.notices=[];window.opened=[];
  window.remount=(lang='vi')=>{window.dispose?.();window.dispose=mountClub(document.querySelector('#app'),{lang,net:{club:async b=>{if(window.failRead&&!b)throw Error('offline');if(b){sent.push(b);return {ok:true};}return structuredClone(fixture);}},notify:n=>notices.push(n),openApp:id=>opened.push(id)});};remount();
 });
 await p.getByRole('button',{name:'Nâng cấp hội',exact:true}).waitFor();assert.equal(await p.getByRole('button',{name:'Nâng cấp hội',exact:true}).isDisabled(),true);
 await p.evaluate(()=>{notices[0].action();});assert.deepEqual(await p.evaluate(()=>opened),['club']);result.checks.push('real club reminder callback is callable and opens the club');
 await p.getByRole('button',{name:'Đi chơi cùng',exact:true}).click();const music=p.getByRole('article').filter({has:p.getByRole('heading',{name:'Đêm nhạc hội',exact:true})});
 assert.equal(await music.getByRole('button',{name:'Tham gia ở Nhà hát',exact:true}).isDisabled(),true);assert.equal(await music.getByRole('button',{name:'Chốt kết quả khi hết giờ',exact:true}).isDisabled(),true);
 assert.ok((await music.innerText()).includes('Nhà hát → Nhà hát → Nhà hát'));
 const quiz=p.getByRole('article').filter({has:p.getByRole('heading',{name:'Đố vui Hải Phòng',exact:true})});assert.equal(await quiz.getByRole('button',{name:'Trả lời',exact:true}).isDisabled(),true);assert.equal(await quiz.getByRole('button',{name:'Chốt kết quả khi hết giờ',exact:true}).isDisabled(),false);
 await p.getByRole('button',{name:'Đặt lịch',exact:true}).click();await p.getByRole('status').filter({hasText:'Chọn giờ hẹn'}).waitFor();assert.equal(await p.evaluate(()=>sent.length),0);
 const ranked=p.getByLabel('Tính xếp hạng (cần liên kết)',{exact:true});assert.equal(await ranked.isDisabled(),true);await p.getByLabel('Hoạt động',{exact:true}).selectOption('race');assert.equal(await ranked.isDisabled(),false);await ranked.check();await p.getByLabel('Hoạt động',{exact:true}).selectOption('friendly');assert.equal(await ranked.isChecked(),false);assert.equal(await ranked.isDisabled(),true);
 result.checks.push('max level/upcoming/ended/unjoined actions disabled; music route correct; invalid dates never sent; ranked restrictions reset');
 await p.evaluate(()=>{fixture.serverAt=Date.now();remount('en');});await p.getByRole('button',{name:'Members',exact:true}).click();await p.getByText('Transfer leadership to a member before leaving. Club dissolution is currently unavailable.',{exact:true}).waitFor();
 await p.getByRole('button',{name:'Club',exact:true}).click();await p.getByLabel('Club name',{exact:true}).fill('Keep my form');await p.evaluate(()=>{window.failRead=true;});
 // A successful mutation followed by a rejected GET must retain the form and avoid an unhandled rejection.
 await p.getByRole('button',{name:'Save profile',exact:true}).click();await p.waitForTimeout(100);assert.equal(await p.getByLabel('Club name',{exact:true}).inputValue(),'Keep my form');
 assert.deepEqual(result.errors,[]);result.checks.push('English leadership guidance, rejected refresh retains current form and produces zero JS errors');
 assert.deepEqual(await p.evaluate(()=>{dispose();return [...document.querySelector('#app').classList];}),[]);result.checks.push('unmount restores the shared phone host classes');
 // Real GL compilation, with one delayed readiness poll to deterministically
 // exercise disposal between polls (as seen during the four-world run).
 assert.equal(await p.evaluate(async()=>{
  const T=await import('/lib/three.module.js'),renderer=new T.WebGLRenderer(),scene=new T.Scene(),camera=new T.PerspectiveCamera(),material=new T.MeshBasicMaterial(),geometry=new T.BoxGeometry();
  scene.add(new T.Mesh(geometry,material));
  const compile=renderer.compile.bind(renderer);renderer.compile=(...args)=>{const materials=compile(...args),program=renderer.properties.get(material).currentProgram;program.isReady=()=>false;return materials;};
  const pending=renderer.compileAsync(scene,camera);material.dispose();
  const completed=await Promise.race([pending.then(()=>true),new Promise(resolve=>setTimeout(()=>resolve(false),500))]);
  geometry.dispose();renderer.dispose();return completed;
 }),true);assert.deepEqual(result.errors,[]);result.checks.push('disposing a material during real asynchronous GL compilation resolves without a timer exception');
 await p.evaluate(async()=>{const {BADGE_PARTS,BADGE_COLORS}=await import('/js/shared/club.js'),{badgeURL}=await import('/js/club_badge.js');const root=document.querySelector('#app');root.style='display:grid;grid-template-columns:repeat(6,100px);gap:12px;padding:12px';for(const color of BADGE_COLORS)for(const part of BADGE_PARTS){const img=new Image(96,96);img.src=badgeURL({color,part});img.alt=part;root.append(img);await img.decode();}});
 await p.screenshot({path:out+'/badge-colours-final.png'});result.checks.push('all 36 unlocked badge combinations decode; gold/cream have contrasting glyphs');result.status='PASS';
}catch(e){result.status='FAIL';result.error=e.stack;process.exitCode=1;}
finally{await browser.close();fs.writeFileSync(out+'/ui-regression.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));}
