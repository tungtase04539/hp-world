// Two real browser clients; only identity is supplied by disposable Compose.
// Travel uses read-only collision planning and actual keyboard events.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {planWalkingRoute} from './tour_navigation.mjs';
const fixture=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const out=path.resolve(process.env.FIN_ASSETS_OUT),clients=[];
const result={started:new Date().toISOString(),identityFixture:true,positionFixture:false,input:'keyboard',checks:[],http:[],pageErrors:[],screens:[]};
const save=()=>fs.writeFileSync(path.join(out,'mall.json'),JSON.stringify(result,null,2));
let g,browser;
const record=async(label,p)=>{result.checks.push({label,at:new Date().toISOString(),state:await p.evaluate(()=>({conn:__hp.net.status().conn,position:{x:__hp.pState.pos.x,z:__hp.pState.pos.z},home:__hp.home.active,room:__hp.interior.snapshot,toast:document.getElementById('toast')?.innerText}))});save();};
const shot=async(label,p)=>{const name=label+'.png';await p.screenshot({path:path.join(out,name)});result.screens.push(name);save();};
function storage(auth){return {'hp3d.coach.enabled':'false','hp3d.lang':'vi','hp3d.mp.v1':JSON.stringify({[fixture.game]:{refreshToken:auth.refreshToken,account:auth.account}}),'phocang.identity.v1':JSON.stringify({access_token:auth.fixtureIdentityToken,refresh_token:'fixture-only',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user:{id:auth.account.id,aud:'authenticated',role:'authenticated',is_anonymous:false,app_metadata:{provider:'google',providers:['google']},user_metadata:{}}})};}
function observe(p,index){p.on('pageerror',e=>{result.pageErrors.push({client:index,error:e.message});save();});p.on('response',async r=>{const u=new URL(r.url());if(u.pathname==='/v1/interiors'||r.status()>=400){const entry={client:index,path:u.pathname,status:r.status()};if(u.pathname==='/v1/interiors'){entry.action=r.request().postDataJSON()?.action;entry.body=await r.json().catch(()=>null);}result.http.push(entry);save();}});}
async function ready(p){await p.waitForFunction(()=>window.__hp?.home&&__hp.interior&&__hp.net?.status().conn==='live',null,{timeout:90000});await p.addLocatorHandler(p.locator('#rotateHint:visible'),()=>p.locator('#rotateDismiss').click());await p.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();(await import('/js/phone/registry.js')).closePhone();(await import('/js/ui.js')).closeDialogue();});}
async function dismissTravelFeedback(p){
 // Consent can arrive after ready(). Playwright locator handlers do not run
 // before keyboard.down(), so explicitly use the ordinary Close/Skip control.
 const dialog=p.locator('#demoFeedbackDialog[open]');
 if(await dialog.isVisible()){
  await dialog.getByRole('button',{name:/^(Đóng|Close|Bỏ qua|Skip)$/}).first().click();
  await record('closed feedback dialog through UI before keyboard travel',p);
 }
}
async function walk(p,target){
 const start=Date.now();
 for(let attempt=0;attempt<8;attempt++){
  await dismissTravelFeedback(p);
  const current=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));if(Math.hypot(target.x-current.x,target.z-current.z)<3.2)return;
  const rough=await p.evaluate(async point=>{const s=__hp.pState.pos,route=Math.hypot(s.x-point.x,s.z-point.z)>120?(await import('/js/map2/index.js')).previewRoute(point)?.points:[];return [...(route||[]).map(v=>({x:v[0],z:v[1]})),point];},target);
  const points=await p.evaluate(({rough,source})=>(0,eval)('('+source+')')(rough,__hp),{rough,source:planWalkingRoute.toString()});
  console.log('travel',target.id,attempt,points.length);
  let blocked=false;
  for(const point of points){let stale=0,best=Infinity;
   for(let n=0;n<1000;n++){
    await dismissTravelFeedback(p);
    const v=await p.evaluate(t=>{const s=__hp.pState.pos;return {dx:t.x-s.x,dz:t.z-s.z,yaw:__hp.camYaw()};},point),d=Math.hypot(v.dx,v.dz);if(d<1.3)break;
    if(d<best-.12){best=d;stale=0;}else if(++stale>20){blocked=true;break;}
    const f=-Math.sin(v.yaw)*v.dx-Math.cos(v.yaw)*v.dz,r=Math.cos(v.yaw)*v.dx-Math.sin(v.yaw)*v.dz,keys=[];
    if(Math.abs(f)>d*.22)keys.push(f>0?'w':'s');if(Math.abs(r)>d*.22)keys.push(r>0?'d':'a');if(d>4)keys.push('Shift');
    try{for(const k of keys)await p.keyboard.down(k);await p.waitForTimeout(d<4?100:180);}finally{for(const k of keys)await p.keyboard.up(k);}
    if(Date.now()-start>600000)throw Error('Mall travel exceeded 10 minutes');
   }if(blocked)break;
  }
 }
 throw Error('Mall travel exhausted real-input replans');
}
async function enter(p){await p.evaluate(async()=>{await __hp.interior.enter(__hp.interior.places.find(p=>p.kind==='mall'));});await record('production mall join',p);assert.equal(await p.evaluate(()=>__hp.interior.snapshot?.place.kind),'mall','production mall join');}
async function shared(){for(const p of clients)await p.waitForFunction(()=>__hp.interior.snapshot?.people.length===2,null,{timeout:15000});const states=await Promise.all(clients.map(p=>p.evaluate(()=>__hp.interior.snapshot)));assert.equal(states[0].roomId,states[1].roomId);for(const s of states)assert.deepEqual(s.people.map(p=>p.account_id).sort(),fixture.tokens.map(t=>t.account.id).sort());}
try{
 g=await openGame({port:14020,quality:'lite',viewport:{width:1280,height:720},initialStorage:storage(fixture.tokens[0]),extra:'&assetsrc=pages&server='+encodeURIComponent(fixture.game),blockServiceWorkers:true,beforeNavigate:p=>{browser=p.context().browser();observe(p,0);}});clients.push(g.pg);await ready(g.pg);result.gpu=g.gpu;result.tier=g.tier;
 const ctx=await g.br.newContext({viewport:{width:1280,height:720},serviceWorkers:'block'});await ctx.addInitScript(entries=>{for(const [k,v]of Object.entries(entries))if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},storage(fixture.tokens[1]));const p2=await ctx.newPage();clients.push(p2);observe(p2,1);await p2.goto(g.pg.url(),{waitUntil:'domcontentloaded'});await p2.waitForFunction(()=>window.__hp?.home,null,{timeout:120000});await p2.evaluate(()=>{for(const d of document.querySelectorAll('dialog.demo-dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();});await ready(p2);
 result.version=await g.pg.evaluate(()=>fetch('/version.json').then(r=>r.json()));
 for(let i=0;i<clients.length;i++){const p=clients[i];await record('spawn-'+i,p);const mall=await p.evaluate(()=>__hp.interior.places.find(p=>p.kind==='mall'));await walk(p,mall);await record('walked-to-door-'+i,p);await p.evaluate(async()=>{await __hp.home.enter();});assert.equal(await p.evaluate(()=>__hp.home.active),true);await shot('home-'+i,p);await p.evaluate(async()=>{await __hp.home.leave();});await p.waitForTimeout(1500);await enter(p);}
 await shared();for(let i=0;i<2;i++)await shot('shared-'+i,clients[i]);result.checks.push({label:'two clients see each other',passed:true});save();
 // Move through real room controls and require the other client's polled state.
 await clients[0].getByRole('button',{name:'→',exact:true}).click();await clients[1].waitForFunction(id=>__hp.interior.snapshot?.people.some(p=>p.account_id===id&&p.x===3),fixture.tokens[0].account.id,{timeout:15000});
 await clients[0].getByRole('button',{name:'Ra phố',exact:true}).click();await clients[1].waitForFunction(()=>__hp.interior.snapshot?.people.length===1,null,{timeout:15000});await enter(clients[0]);await shared();result.checks.push({label:'leave and rejoin',passed:true});save();
 // Delay an actual exit request, then immediately request entry. This exposes
 // the old late-leave race without modifying any server result or room data.
 let delayExit=true;
 await clients[0].route('**/v1/interiors',async route=>{if(delayExit&&route.request().postDataJSON()?.action==='leave'){delayExit=false;await new Promise(r=>setTimeout(r,600));}await route.continue();});
 await clients[0].evaluate(async()=>{const exiting=__hp.interior.leave(),entering=__hp.interior.enter(__hp.interior.places.find(p=>p.kind==='mall'));await Promise.all([exiting,entering]);});
 await clients[0].unroute('**/v1/interiors');await clients[0].waitForTimeout(3500);await shared();await record('delayed leave and immediate rejoin',clients[0]);
 // Real transport loss; no gameplay state/position/progress substitution.
 await clients[0].context().setOffline(true);await clients[0].evaluate(()=>__hp.net.drop());await clients[0].waitForTimeout(18000);await record('offline',clients[0]);assert.equal(await clients[0].evaluate(()=>__hp.interior.active),true,'temporary network loss retains the room');await clients[0].context().setOffline(false);await clients[0].waitForFunction(()=>__hp.net.status().conn==='live',null,{timeout:60000});
 await shared();await shot('reconnected',clients[0]);result.checks.push({label:'transport loss and rejoin',passed:true});save();
 for(const p of clients)await p.getByRole('button',{name:'Ra phố',exact:true}).click();for(const p of clients)await p.waitForFunction(()=>!__hp.interior.active);await clients[0].waitForTimeout(1000);
 assert.deepEqual(result.pageErrors,[]);assert.deepEqual(result.http.filter(r=>r.status===404),[]);result.status='PASS';
}catch(e){result.status='FAIL';result.error=e.stack;process.exitCode=1;for(let i=0;i<clients.length;i++){await record('failure-'+i,clients[i]).catch(()=>{});await shot('failure-'+i,clients[i]).catch(()=>{});}}
finally{if(g)await g.close();else await browser?.close();result.chromeCleaned=true;result.finished=new Date().toISOString();save();console.log(result.status,result.error||'');}
