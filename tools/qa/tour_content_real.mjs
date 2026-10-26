// Real controls and production activities only: no teleport, synthetic ACK or clock edits.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {bootTestServer} from '../../server/test/helpers/client.mjs';
import {guest} from '../../server/test/core_util.mjs';
const out=new URL('../../../tour/TOUR-CONTENT/',import.meta.url);
const read=n=>JSON.parse(fs.readFileSync(new URL('../../content/'+n+'.json',import.meta.url)));
const quests=read('dot3q/main').quests,npcs=read('dot3q/npcs').npcs;
const online=process.argv.includes('--online'),mobile=process.argv.includes('--mobile');
const fast=process.argv.includes('--fast'),resumed=process.argv.includes('--resume');
const label=process.env.TOUR_RUN_LABEL?'-'+process.env.TOUR_RUN_LABEL.replace(/[^a-z0-9-]/gi,''):'';
const localSave=new URL('real-solo-save'+label+'.json',out);
const priorStorage=resumed&&!online?JSON.parse(fs.readFileSync(localSave)):null;
// Keyboard navigation at a phone viewport is not a touch-control acceptance run.
const result={fixture:false,fast,resumed,online,mobile,publicEntry:false,input:'keyboard',chapters:[],errors:[],started:new Date().toISOString()};
const file=new URL(`real-${online?'online':'solo'}-${mobile?'phone':'pc'}${label}.json`,out);
const save=()=>fs.writeFileSync(file,JSON.stringify(result,null,2));
let server,game,p;
async function openStory(){await p.waitForSelector('#story3-panel',{state:'attached'});if(await p.locator('#phone:not([hidden])').count())await p.locator('#phoneClose').click();if(await p.locator('.hud-objective-open').isVisible())await p.locator('.hud-objective-open').click();else await p.getByRole('button',{name:'\u0043\u00f4 \u004e\u1ee5 \u00b7 \u0054\u0069\u1ebf\u0070 \u0074\u1ee5\u0063 \u0074\u0072\u00f2 \u0063\u0068\u0075\u0079\u1ec7\u006e',exact:true}).click();await p.waitForSelector('#story3-panel:not([hidden])');}
async function closePhone(){await p.evaluate(async()=>{(await import('./js/phone/registry.js')).closePhone();});}
async function app(id){await p.evaluate(async id=>(await import('./js/phone/registry.js')).openPhone(id),id);}
async function click(action){const b=p.locator(`[data-story-action="${action}"]`).first();await b.waitFor();await b.click({timeout:10000});await p.waitForTimeout(300);}
async function walk(point,{run=false}={}){
 await closePhone();
 const route=await p.evaluate(async point=>(await import('./js/map2/index.js')).previewRoute(point)?.points,point);
 const current=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
 const mounted=await p.evaluate(()=>!!__hp.pState.mounted);
 const rough=mounted||Math.hypot(point.x-current.x,point.z-current.z)<120?[point]:[...(route||[]).map(v=>({x:v[0],z:v[1]})),point];
 const path=await p.evaluate(rough=>{
 const origin={x:__hp.pState.pos.x,z:__hp.pState.pos.z};
  const clear=(x,z)=>{if(Math.hypot(x-origin.x,z-origin.z)<2.5)return true;if(__hp.gh(x,z)<.4||__hp.footprints.blocked(x,z))return false;const v={x,z};__hp.world.resolveCollisions(v,__hp.pState.mounted?2:.65);return Math.hypot(v.x-x,v.z-z)<.1;};
  const line=(a,b)=>{const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.7);for(let k=1;k<=n;k++)if(!clear(a.x+(b.x-a.x)*k/n,a.z+(b.z-a.z)*k/n))return false;return true;};
  let from={x:__hp.pState.pos.x,z:__hp.pState.pos.z};const out=[];
  for(let goal of rough){if(!clear(goal.x,goal.z)){let approach=null;for(const radius of [1,2,3]){for(let k=0;k<16;k++){const a=k*Math.PI/8,p={x:goal.x+Math.cos(a)*radius,z:goal.z+Math.sin(a)*radius};if(clear(p.x,p.z)){approach=p;break;}}if(approach)break;}if(approach)goal=approach;}if(line(from,goal)){out.push(goal);from=goal;continue;}
   const step=2,key=(x,z)=>x+','+z,start={x:0,z:0,g:0},open=[start],seen=new Map([[key(0,0),start]]);let end=null;
   for(let iteration=0;open.length&&iteration<16000;iteration++){let best=0;for(let i=1;i<open.length;i++)if(open[i].f<open[best].f)best=i;const a=open.splice(best,1)[0],pos={x:from.x+a.x*step,z:from.z+a.z*step};if(Math.hypot(pos.x-goal.x,pos.z-goal.z)<3&&line(pos,goal)){end=a;break;}
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const x=a.x+dx,z=a.z+dz,id=key(x,z),g=a.g+Math.hypot(dx,dz),p={x:from.x+x*step,z:from.z+z*step};if(seen.has(id)||Math.hypot(p.x-from.x,p.z-from.z)>Math.hypot(goal.x-from.x,goal.z-from.z)+100||!line(pos,p))continue;const b={x,z,g,f:g+Math.hypot(p.x-goal.x,p.z-goal.z)/step,parent:a};seen.set(id,b);open.push(b);}}
   if(!end){if(Math.hypot(goal.x-from.x,goal.z-from.z)<120){out.push(goal);from=goal;continue;}throw Error('No collision-free walking route');}const nodes=[goal];for(let a=end;a.parent;a=a.parent)nodes.unshift({x:from.x+a.x*step,z:from.z+a.z*step});let at=from;while(nodes.length){let i=nodes.length-1;while(i>0&&!line(at,nodes[i]))i--;at=nodes[i];out.push(at);nodes.splice(0,i+1);}from=goal;
  }return out;
 },rough);
 let lastDistance=Infinity,stuck=0,recoveries=0;
 for(const target of path){
  for(let n=0;n<1200;n++){
   const v=await p.evaluate(t=>{const s=__hp.pState,y=__hp.camYaw();return {dx:t.x-s.pos.x,dz:t.z-s.pos.z,y,mounted:!!s.mounted,heading:s.mounted?.heading,speed:s.mounted?.vel};},target);
   const distance=Math.hypot(v.dx,v.dz);if(!Number.isFinite(distance))throw Error('Invalid path');if(distance<(target===path.at(-1)?2.4:v.mounted?1.1:2.1))break;if(n%50===0)console.log('walk',target,distance.toFixed(1));
   if(Math.abs(lastDistance-distance)<.04)stuck++;else stuck=0;lastDistance=distance;
   if(stuck>32){if(v.mounted&&recoveries++<5){console.log('Reverse around obstacle',recoveries);await p.keyboard.down('s');await p.waitForTimeout(2200);await p.keyboard.up('s');await p.keyboard.down('w');await p.keyboard.down(recoveries%2?'a':'d');await p.waitForTimeout(1200);await p.keyboard.up('w');await p.keyboard.up(recoveries%2?'a':'d');stuck=0;continue;}throw Error('Walking collision at '+JSON.stringify({target,v}));}
   const f=-Math.sin(v.y)*v.dx-Math.cos(v.y)*v.dz,r=Math.cos(v.y)*v.dx-Math.sin(v.y)*v.dz;
   const keys=[];if(v.mounted){const err=Math.atan2(Math.sin(Math.atan2(v.dx,v.dz)-v.heading),Math.cos(Math.atan2(v.dx,v.dz)-v.heading));keys.push(v.speed>(Math.abs(err)>.4||distance<8?2:7)?'s':'w');if(Math.abs(err)>.1)keys.push(err>0?'a':'d');}else{if(Math.abs(f)>distance*.25)keys.push(f>0?'w':'s');if(Math.abs(r)>distance*.25)keys.push(r>0?'d':'a');if(run)keys.push('Shift');}
   for(const key of keys)await p.keyboard.down(key);await p.waitForTimeout(distance<5?90:180);for(const key of keys)await p.keyboard.up(key);
   if(n===1199)throw Error('Route timeout');
  }
 }
 await p.waitForTimeout(1200);await openStory();
}
async function indoor(x,z){await closePhone();for(let n=0;n<60;n++){const me=await p.evaluate(()=>{const s=__hp.interior.snapshot;return s?.people.find(p=>p.account_id==='solo')??s?.people.find(p=>p.account_id===__hp.net.status().account?.id)??s?.people[0];});if(!me)throw Error('No interior');if(me.x===x&&me.z===z)return;await p.getByRole('button',{name:me.x<x?'→':me.x>x?'←':me.z<z?'↓':'↑',exact:true}).click();await p.waitForTimeout(220);}throw Error('Interior movement timeout');}
try{
 if(online)server=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',LIFE_ENABLED:'true'},{ports:{game:Number(process.env.TOUR_GAME_PORT||11081),admin:Number(process.env.TOUR_ADMIN_PORT||11082)}});
 const auth=online?await guest(server,'TourReal'):null;
 game=await openGame({port:Number(process.env.TOUR_HTTP_PORT||11080),quality:'lite',mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:768},initialStorage:auth?{'hp3d.mp.v1':JSON.stringify({[server.game]:{refreshToken:auth.refreshToken,account:auth.account}})}:priorStorage,extra:online?'&server='+encodeURIComponent(server.game):'',captureNetwork:true});p=game.pg;
 result.tier=game.tier;result.gpu=game.gpu;result.errors=game.errors;save();
 await p.addLocatorHandler(p.locator('#demoFeedbackDialog[open]'),()=>p.evaluate(()=>document.getElementById('demoFeedbackDialog')?.close()));
 await p.addLocatorHandler(p.locator('#rotateHint:visible'),()=>p.locator('#rotateDismiss').click());
 await openStory();const start=Date.now();let previous='';
 for(let iteration=0;iteration<800;iteration++){
  const state=await p.locator('#story3-panel').evaluate(el=>({...el.dataset,text:el.innerText}));
  const q=quests.find(q=>q.id===state.questId),s=q.steps.find(s=>s.id===state.stepId);
  console.log(state.questId,state.stepId,state.nodeId,state.status);
  if(previous!==q.id){result.chapters.push({id:q.id,seconds:(Date.now()-start)/1000});previous=q.id;save();}
  if(state.status==='claimed'){if(q.id==='story.6.3'){result.complete=true;break;}await click('next');continue;}
  if(state.status==='done'){await click('claim');continue;}
  const actor=npcs.find(n=>n.id===(s?.target?.npcId??q.giver.npcId));
  if(['available','locked'].includes(state.status)){if(!['intro','stamp','fact','postcard','event'].includes(q.steps[0].kind)&&q.steps[0].marker!=='tour.message')await walk(actor.sceneAnchors?.[q.id]??actor.publicPoint);await click('start');continue;}
  if(state.nodeId){const text=await p.locator('[data-story-dialogue=line]').innerText();await p.waitForTimeout(fast?300:Math.max(700,text.length/15*1000));await click('choice');continue;}
  if(['talk','goto'].includes(s.kind)){if(s.target&&s.marker!=='tour.message'&&!q.id.startsWith('story.1.2')&&!await p.evaluate(()=>!!__hp.pState.sit))await walk(actor.sceneAnchors?.[q.id]??actor.publicPoint);await click(s.kind);continue;}
  if(['intro','stamp','fact','postcard'].includes(s.kind)){await click(s.kind);if(s.kind==='intro')await p.waitForTimeout(5500);if(s.kind==='fact'){const d=p.locator('dialog[open]');await d.waitFor();await p.waitForTimeout(fast?300:Math.max(1200,(await d.innerText()).length/15*1000));await d.getByRole('button').last().click();}if(s.kind==='postcard'){await p.waitForTimeout(2000);await p.screenshot({path:new URL('real-postcard.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});await p.locator('dialog[open]').getByRole('button',{name:'Đóng',exact:true}).click();}await click(s.kind);continue;}
  const e=s.event,obs=s.match?.event;
  if(obs==='coach:camera'){await closePhone();if(mobile){const cdp=await p.context().newCDPSession(p);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:360,y:300}]});for(let x=360;x>=200;x-=10)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:300}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}else{await p.mouse.move(700,400);await p.mouse.down({button:'right'});await p.mouse.move(1050,400,{steps:20});await p.mouse.up({button:'right'});}await openStory();}
  else if(obs==='coach:walk')await walk(npcs.find(n=>n.id==='tour_toan').publicPoint);
  else if(obs==='coach:run')await walk(read('tour/places').breakfast,{run:true});
  else if(e==='hp3d:interior:entered'){await walk(read('tour/places').breakfast);await click('tour-interior');await p.waitForTimeout(1000);await openStory();}
  else if(e==='hp3d:interior:sat'){await indoor(7,8);await p.getByRole('button',{name:'Ngồi vào ghế',exact:true}).click();await openStory();}
  else if(e==='hp3d:food:eaten'){await closePhone();await p.getByRole('button',{name:'Ăn tại bàn',exact:true}).click();await p.waitForTimeout(8400);await openStory();}
  else if(e==='hp3d:wallet:paid'){await closePhone();await p.getByRole('button',{name:'Đứng dậy',exact:true}).click();await indoor(7,4);await p.getByRole('button',{name:'Trả tiền ở quầy',exact:true}).click();await p.waitForTimeout(500);await openStory();}
  else if(e==='hp3d:interior:left'){await indoor(2,7);await p.keyboard.press('e');await p.waitForTimeout(700);await openStory();}
  else if(obs==='coach:destination'){await click('tour-map');await openStory();}
  else if(obs==='coach:search'){await click('tour-map');await p.locator('#map2Search').fill('Lê Chân');await p.waitForTimeout(1000);await openStory();}
  else if(obs==='coach:follow')await walk(npcs.find(n=>n.id==='tour_hong').publicPoint);
  else if(e==='hp3d:photo-taken'){await app('photo');await p.locator('[data-coach="photo.open"]').click();const saved=p.waitForEvent('download',{timeout:20000});await p.locator('[data-coach="photo.camera"]').click();await saved;await p.keyboard.press('Escape');await openStory();}
  else if(e==='hp3d:stamp-added'){await click('tour-stamps');await p.locator('[data-stamp="stamp.quanhoa"] button').click();await openStory();}
  else if(e==='hp3d:tour-ride-done'){await click('tour-ride');await p.waitForSelector('[data-tutorial-ride]');await p.waitForSelector('[data-tutorial-ride]',{state:'detached',timeout:95000});await openStory();}
  else if(obs==='coach:motorbike'){await click('tour-motorbike');await p.waitForTimeout(1000);}
  else if(obs==='coach:red-light'){if(!await p.evaluate(()=>!!__hp.pState.mounted)){await app('contacts');await p.locator('[data-coach="contact.moto"]').click();await closePhone();}await walk({x:-1202,z:310});await walk(npcs.find(n=>n.id==='tour_thoa').publicPoint);}
  else if(obs==='vehicle:dismount')await click('tour-dismount');
  else if(obs==='quan:open'){await walk({x:-1061,z:210});await click('tour-cart');await p.locator('[data-coach="quan.name"]').fill('Bát đầu tiên');await p.locator('.quan-app select').first().selectOption('banh_da_cua');await p.locator('[data-coach="quan.open"]').click();await p.waitForTimeout(800);await openStory();}
  else if(e==='hp3d:quan:ingredients'){await click('tour-cart');await p.locator('[data-coach="quan.ingredients"]').click();await p.waitForTimeout(600);await openStory();}
  else if(obs==='quan:cooked'){await click('tour-cart');await p.locator('[data-coach="quan.cook"]').click();for(let i=0;i<3;i++)await p.locator('[data-coach="quan.prepare"]').click();await p.waitForTimeout(800);await openStory();}
  else if(e==='hp3d:quan:sale'){await p.waitForTimeout(30500);await click('tour-cart');await p.getByRole('button',{name:'Mời khách NPC',exact:true}).click();await p.waitForTimeout(700);await openStory();}
  else if(e==='hp3d:contact:ride'){await click('tour-contact');await p.getByRole('button',{name:'Gọi xe',exact:true}).click();await openStory();}
  else if(obs==='seat:sat'){await walk({x:17.6,z:68.57});await click('tour-tea-seat');await p.waitForTimeout(700);}
  else if(obs==='life:cafe-drink'){if(!await p.evaluate(()=>!!__hp.pState.sit)){await closePhone();await p.keyboard.press('e');await openStory();}await click('tour-tea');}
  else if(e==='hp3d:talent:chosen'){await click('tour-talent');await p.getByRole('button',{name:'Chọn nhánh đầu',exact:true}).click();await openStory();}
  else throw Error('Unhandled real activity '+JSON.stringify(s));
  await click('event');save();
 }
 result.seconds=(Date.now()-start)/1000;assert.equal(result.complete,true);assert.deepEqual(result.errors,[]);
}catch(error){result.failure=error.stack;if(p){if(!online){const storage=await p.evaluate(()=>Object.fromEntries(['hp3d.quest3.v1','hp3d.quan.solo.v1','hp3d.talents.solo.v1','hp3d.phone.met.v1','hp3d.tour.breakfast.solo'].map(k=>[k,localStorage.getItem(k)]).filter(([,v])=>v!==null)));fs.writeFileSync(localSave,JSON.stringify(storage));}result.state=await p.locator('#story3-panel').innerText().catch(()=>null);await p.screenshot({path:new URL('real-failure.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});}throw error;}
finally{save();if(game)await game.close();if(server)await server.app.stop();}
