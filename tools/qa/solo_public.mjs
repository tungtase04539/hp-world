import fs from 'node:fs';
import path from 'node:path';
import { PW_URL } from './pw.mjs';
import { acquireGpu, gpuChromeArgs } from './gpulock.mjs';
const { chromium } = await import(PW_URL);
const OUT='C:/Users/Admin/hp-world-work/rel/qa/solo';fs.mkdirSync(OUT,{recursive:true});
const PORT=9663,all=[];
for(const run of [{name:'pc-full',quality:'full',width:1366,height:768},{name:'pc-lite',quality:'lite',width:1366,height:768},{name:'phone',width:390,height:844,mobile:true}]) {
 const release=await acquireGpu('REL-SOLO '+run.name);
 const br=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs()]});
 const r={name:run.name,errors:[],ws:[],external:[],failed:[],requests:[],aboutWidths:[]};
 try {
 const ctx=await br.newContext({viewport:{width:run.width,height:run.height},isMobile:!!run.mobile,hasTouch:!!run.mobile});const pg=await ctx.newPage();
 pg.on('pageerror',e=>r.errors.push(e.message));pg.on('console',m=>{if(m.type()==='error')r.errors.push(m.text())});
 pg.on('websocket',w=>r.ws.push(w.url()));pg.on('request',req=>{r.requests.push(req.url());if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==`http://127.0.0.1:${PORT}`)r.external.push(req.url())});pg.on('response',res=>{if(res.status()>=400)r.failed.push({url:res.url(),status:res.status()})});pg.on('requestfailed',req=>r.failed.push({url:req.url(),error:req.failure()}));
 const shot=async n=>pg.screenshot({path:path.join(OUT,run.name+'-'+n+'.jpg'),quality:75});
 await pg.goto(`http://127.0.0.1:${PORT}/?assetsrc=pages${run.quality?'&quality='+run.quality:''}`,{waitUntil:'networkidle'});
 r.initial=await pg.evaluate(()=>({local:Object.keys(localStorage),session:Object.keys(sessionStorage),dialog:document.querySelector('dialog[open]')?.id,toolbar:!!document.getElementById('demoToolbar')}));
 if(r.initial.dialog||r.initial.toolbar)throw Error('Unexpected first visit dialog/toolbar');await shot('1-front');
 // Open the same About reachable from game settings; verify both narrow viewports before boot.
 if(run.mobile) {
 for(const width of [390,360]) {
 await pg.setViewportSize({width,height:width===390?844:740});
 await pg.evaluate(async()=>{const {showAbout}=await import('./js/demo.js');showAbout()});
 const box=await pg.locator('.demo-dialog').boundingBox();r.aboutWidths.push({width,box});if(box.x<0||box.x+box.width>width)throw Error('About overflow');await shot('about-'+width);await pg.locator('.demo-dialog button').last().click();
 }
 await pg.setViewportSize({width:390,height:844});
 }
 await pg.locator('#brandPlay').click();await pg.locator('#brandYear').fill('2010');await pg.locator('#brandAgeForm button[type=submit]').click();r.age2010Blocked=await pg.locator('#brandAge').evaluate(d=>d.open);if(!r.age2010Blocked)throw Error('2010 accepted');
 await pg.locator('#brandYear').fill('1995');await shot('2-age');await pg.locator('#brandAgeForm button[type=submit]').click();await shot('3-loading');
 await pg.waitForFunction(()=>document.querySelector('#startBtn')?.textContent.includes('VÀO PHỐ'),null,{timeout:300000});
 await shot('4-character');await pg.locator('#appearanceChoice button[data-gender=female]').click();
 await pg.waitForFunction(()=>{const t=document.getElementById('titleScreen'),s=getComputedStyle(t),b=t.getBoundingClientRect();return s.display==='none'||s.visibility==='hidden'||b.width===0||b.height===0},null,{timeout:30000});
 if(run.mobile && await pg.locator('#rotateDismiss').isVisible()) { await shot('4b-portrait-hint');await pg.locator('#rotateDismiss').click(); }
 await pg.waitForTimeout(2000);
 for(let i=0;i<8;i++){await pg.keyboard.press('Escape');await pg.keyboard.press('Enter');}
 const walkFrom=await pg.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
 await pg.keyboard.down('w');await pg.waitForTimeout(6000);await pg.keyboard.up('w');await shot('5-walk');
 r.walkDistance=await pg.evaluate(from=>Math.hypot(__hp.pState.pos.x-from.x,__hp.pState.pos.z-from.z),walkFrom);
 if(r.walkDistance<0.5)throw Error('Player did not walk');
 await pg.locator('#btnMoto').click();await pg.waitForTimeout(2000);r.mounted=await pg.evaluate(()=>!!window.__hp.pState.mounted);if(!r.mounted)throw Error('Motorbike did not mount');await shot('6-moto');
 await pg.keyboard.down('w');await pg.waitForTimeout(6000);await pg.keyboard.up('w');
 await pg.locator('#minimap').click();await pg.waitForFunction(()=>!document.getElementById('map2').hidden);await shot('7-map');await pg.locator('#map2Close').click();
 for(let i=0;i<16;i++){await pg.waitForTimeout(10000);if(i%4===0)console.log(run.name+' play '+(i+1)*10+'s');}
 r.state=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,title:{display:getComputedStyle(document.getElementById('titleScreen')).display,rect:document.getElementById('titleScreen').getBoundingClientRect().toJSON()},net:__hp.net,feedback:!!document.getElementById('demoFeedbackButton'),local:Object.keys(localStorage),session:Object.keys(sessionStorage)}));
 await shot('8-final');
 await pg.locator('.diagnostics-open:visible').first().click();
 await pg.locator('#settingsDialog button').last().click();
 await pg.waitForSelector('.demo-dialog[open]');await shot('9-settings-about');
 const aboutBox=await pg.locator('.demo-dialog').boundingBox();
 if(aboutBox.x<0||aboutBox.x+aboutBox.width>run.width)throw Error('Settings About overflow');
 await pg.locator('.demo-dialog button').last().click();
 r.legal=[];
 const legal=await ctx.newPage();
 legal.on('pageerror',e=>r.errors.push(e.message));
 legal.on('response',res=>{if(res.status()>=400)r.failed.push({url:res.url(),status:res.status()})});
 for(const kind of ['privacy','terms','download']) for(const lang of ['vi','en']) {
   await legal.goto(`http://127.0.0.1:${PORT}/${kind}.html?lang=${lang}`,{waitUntil:'networkidle'});
   const text=await legal.locator('main').innerText();
   if(!text.includes('Cloudflare')||!text.includes('16')||/Bản nháp|chủ dự án|pha kinh tế/i.test(text))throw Error('Incorrect solo legal notice');
   r.legal.push({kind,lang,title:await legal.title()});
 }
 await legal.close();r.ok=!r.errors.length&&!r.ws.length&&!r.external.length&&!r.failed.length&&!r.state.feedback;
 } catch(e){r.errors.push('harness: '+e.message);r.ok=false;}
 finally {await br.close();release();}
 all.push(r);fs.writeFileSync(path.join(OUT,'solo.json'),JSON.stringify(all,null,2));console.log(JSON.stringify({...r,requests:r.requests.length}));
}
fs.writeFileSync(path.join(OUT,'index.html'),`<!doctype html><meta charset="utf-8"><title>Solo QA</title><style>body{font:16px system-ui;background:#152333;color:white}img{width:30%;margin:1%}</style><h1>REL-SOLO</h1>${all.map(r=>`<h2>${r.name}: ${r.ok?'PASS':'FAIL'}</h2>${fs.readdirSync(OUT).filter(f=>f.startsWith(r.name)&&f.endsWith('.jpg')).map(f=>`<a href="${f}"><img src="${f}"></a>`).join('')}`).join('')}`);
if(all.some(r=>!r.ok))process.exitCode=1;
