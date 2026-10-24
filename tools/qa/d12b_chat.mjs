import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
const out=process.env.D12B_OUT || 'C:/Users/Admin/hp-world-work/phaseD/art-source/d12b/qa';
fs.mkdirSync(out,{recursive:true});
const port=Number(process.env.D12B_PORT || 9684);
const report={errors:[],cases:[],screens:[],keyboard:'simulated visualViewport, 300 px',account:'layout fixture, no authentication or messages sent'};
const g=await openGame({port,quality:'lite',viewport:{width:320,height:740},mobile:true,extra:'&quest3=1&time=15&timefreeze=1'});
try{
 assert.ok(g.hpReadyMs,JSON.stringify(g.errors));const pg=g.pg;
 await pg.evaluate(async()=>{
  document.getElementById('rotateDismiss')?.click();
  const vv=new EventTarget();Object.assign(vv,{height:innerHeight,width:innerWidth,offsetTop:0,offsetLeft:0,pageTop:0,pageLeft:0,scale:1});Object.defineProperty(window,'visualViewport',{configurable:true,value:vv});window.__chatVV=vv;
  const {createChat}=await import('/js/ui/chat.js'),ui=await import('/js/ui.js'),i=await import('/js/i18n.js'),input=await import('/js/input.js');i.setLang('en');
  const chat=createChat({ui,t:i.t,tf:i.tf,releaseKeys:input.releaseKeys,onSend:()=>{},onReport:()=>{},onBlock:()=>{},nameOf:()=>'',isTouch:()=>true,listPlayers:()=>[]});
  const account=document.createElement('button');account.id='accountBtn';account.type='button';account.title='Account layout fixture';account.setAttribute('aria-label',account.title);account.textContent='Profile';document.getElementById('chatPeopleBtn').after(account);
  chat.setMode('free');for(let n=0;n<3;n++)chat.system('Layout test / Kiểm tra chat '+n);window.__chatFixture=chat;chat.open();
 });
 await pg.waitForTimeout(3400);
 for(const [width,height] of [[320,740],[390,844]]){
  await pg.setViewportSize({width,height});
  for(const large of [false,true]){
   await pg.evaluate(large=>{window.__chatVV.height=innerHeight;window.__chatVV.width=innerWidth;window.__chatVV.dispatchEvent(new Event('resize'));const check=document.querySelector('#settingsDialog [data-hud-pref=large]');if(check.checked!==large)check.click();window.__chatFixture.open();document.getElementById('chatInput').focus();},large);
   await pg.waitForTimeout(300);
   const normal=await pg.locator('#chatInput').evaluate(e=>({width:e.getBoundingClientRect().width,left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right,font:getComputedStyle(e).fontSize}));
   assert.ok(normal.width>=120&&normal.left>=0&&normal.right<=width,JSON.stringify(normal));assert.equal(normal.font,large?'20px':'16px');
   assert.equal(await pg.locator('#chatInput').evaluate(e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e;}),true,'chat input must receive taps');
   let name=`chat-free-${width}-${large?'large':'normal'}.jpg`;await pg.screenshot({path:`${out}/${name}`,quality:90});report.screens.push(name);
   await pg.evaluate(()=>{document.getElementById('chatInput').focus();window.__chatVV.height=innerHeight-300;window.__chatVV.dispatchEvent(new Event('resize'));const cover=document.createElement('div');cover.id='qaKeyboard';cover.textContent='QA · simulated keyboard area (300 px)';cover.style.cssText='position:fixed;inset:auto 0 0;height:300px;z-index:1000;background:#103b3f;color:#fff3db;border-top:1px solid #739e9c;display:grid;place-items:center;pointer-events:none;font:16px sans-serif';document.body.append(cover);});
   const keyboard=await pg.locator('#chatInput').evaluate(e=>({top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom,limit:visualViewport.height,transform:document.getElementById('chatBox').style.transform}));
   assert.ok(keyboard.top>=0&&keyboard.bottom<=keyboard.limit&&keyboard.transform.includes('translateY'),JSON.stringify(keyboard));
   name=`chat-keyboard-${width}-${large?'large':'normal'}.jpg`;await pg.screenshot({path:`${out}/${name}`,quality:90});report.screens.push(name);report.cases.push({width,large,normal,keyboard});
   await pg.evaluate(()=>{document.getElementById('qaKeyboard').remove();document.getElementById('chatInput').blur();window.__chatVV.height=innerHeight;window.__chatVV.dispatchEvent(new Event('resize'));});
  }
 }
 report.errors.push(...g.errors);report.tier=g.tier;report.gpu=g.gpu;assert.deepEqual(report.errors,[]);
}finally{await g.close();fs.writeFileSync(`${out}/chat-report.json`,JSON.stringify(report,null,2));}
console.log('Chat: 320/390 px, 100/125%, account control, simulated keyboard, zero JS errors.');
