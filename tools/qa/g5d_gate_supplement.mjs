import fs from 'node:fs';import {chromium} from '/usr/local/lib/node_modules/playwright-core/index.mjs';
const out='/work/evidence/g5dB/shots4',b=await chromium.connectOverCDP('http://127.0.0.1:39743');
const world=b.contexts().flatMap(c=>c.pages()).find(p=>p.url().includes('/index.html'));
await world.evaluate(()=>{const s={original:requestAnimationFrame,callbacks:[],paused:true};window.__g5dRaf=s;window.requestAnimationFrame=fn=>s.paused?(s.callbacks.push(fn),0):s.original.call(window,fn)});
const c=await b.newContext({hasTouch:true,viewport:{width:960,height:540},serviceWorkers:'block'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto('http://127.0.0.1:45759/tools/qa/g5d_stage.html?quality=lite');await p.waitForFunction(()=>!!window.__g5d);const shots=[];
for(const v of [{name:'pc',width:960,height:540,touch:false},{name:'portrait',width:390,height:844,touch:true},{name:'landscape',width:844,height:390,touch:true}]){
 await p.setViewportSize({width:v.width,height:v.height});await p.evaluate(v=>__g5d.configure({...v,jobId:'xe_tai'}),v);await p.waitForTimeout(500);
 const shot=async phase=>{await p.evaluate(()=>__g5d.gatePhoto(true));await p.waitForTimeout(200);const info=await p.evaluate(()=>__g5d.inspect());const name=v.name+'-gate-'+phase;fs.copyFileSync(out+'/'+name+'.png',out+'/'+name+'-pre-final.png');await p.screenshot({path:out+'/'+name+'.png'});shots.push({name,...info});await p.evaluate(()=>__g5d.gatePhoto(false))};
 await shot('closed');await p.locator('[data-action=C1]').tap();await p.waitForTimeout(200);
 for(const a of await p.evaluate(()=>__g5d.gateAnswers())){await p.locator(`[data-field="${a.field}"][data-match="${a.match}"]`).tap();await p.waitForTimeout(150)}
 await p.locator('.g5d-primary').tap();await p.waitForTimeout(1400);await shot('open');
}
fs.writeFileSync(out+'/gate_supplement.json',JSON.stringify({sameChromiumSession:true,errors,shots,pass:errors.length===0&&shots.every(x=>!x.state.error&&x.state.gateAngleDeg===(x.name.endsWith('open')?80:0))},null,2));
await c.close();await world.evaluate(()=>{const s=window.__g5dRaf;s.paused=false;window.requestAnimationFrame=s.original;s.callbacks.splice(0).forEach(fn=>s.original.call(window,fn));delete window.__g5dRaf});await b.close();
