import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {bootTestServer} from '../../server/test/helpers/client.mjs';
import {guest} from '../../server/test/core_util.mjs';
const out=new URL('../../../tour/TOUR-CONTENT/',import.meta.url);fs.mkdirSync(out,{recursive:true});
const read=n=>JSON.parse(fs.readFileSync(new URL('../../content/'+n+'.json',import.meta.url)));
const quests=read('dot3q/main').quests,npcs=read('dot3q/npcs').npcs;
const results=[];let game,server;
const save=()=>fs.writeFileSync(new URL('browser-fixture.json',out),JSON.stringify(results,null,2));
try{
 server=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',LIFE_ENABLED:'true'},{ports:{game:Number(process.env.TOUR_GAME_PORT||11081),admin:Number(process.env.TOUR_ADMIN_PORT||11082)}});
 for(const mobile of [false,true])for(const online of [true,false]){
  const row={fixture:true,mode:online?'online':'solo',mobile,scenes:[],errors:[]};results.push(row);save();
  const auth=online?await guest(server,'TourContent'):null;
  game=await openGame({port:Number(process.env.TOUR_HTTP_PORT||11080),quality:'lite',mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:768},initialStorage:auth?{'hp3d.mp.v1':JSON.stringify({[server.game]:{refreshToken:auth.refreshToken,account:auth.account}})}:null,extra:online?'&server='+encodeURIComponent(server.game):'',captureNetwork:true});
  const p=game.pg;row.tier=game.tier;row.gpu=game.gpu;row.errors=game.errors;
  await p.addLocatorHandler(p.locator('#demoFeedbackDialog[open]'),()=>p.evaluate(()=>document.getElementById('demoFeedbackDialog')?.close()));
  await p.addLocatorHandler(p.locator('#rotateHint:visible'),()=>p.locator('#rotateDismiss').click());
  await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
  await p.waitForSelector('#story3-panel',{state:'attached'});await p.locator('.hud-objective-open').click();
  await p.waitForSelector('#story3-panel:not([hidden])',{timeout:30000});
  if(online)await p.waitForFunction(()=>__hp.net?.status().mode==='online');
  let iterations=0,last='';p.on('console',m=>{if(m.type()==='warning')console.log(m.text());});
  while(++iterations<700){
   const state=await p.locator('#story3-panel').evaluate(el=>({...el.dataset,text:el.innerText}));
   const q=quests.find(q=>q.id===state.questId);assert.ok(q,JSON.stringify(state));
   const s=q.steps.find(s=>s.id===state.stepId);console.log(row.mode,mobile,q.id,state.status,state.stepId,state.nodeId);
   if(last!==q.id){row.scenes.push(q.id);last=q.id;save();}
   if(state.status==='claimed'){
    if(q.id==='story.6.3')break;
    await p.locator('[data-story-action="next"]').click();continue;
   }
   if(state.status==='done'){await p.locator('[data-story-action="claim"]').click();continue;}
   const action=state.nodeId?'choice':s?.kind;
   const npcId=s?.target?.npcId??q.giver.npcId;
   if(!s||['talk','goto','choice'].includes(action)){
    const n=npcs.find(n=>n.id===npcId),point=n?.sceneAnchors?.[q.id]??n?.publicPoint??{x:22,z:66};
    const alreadyNear=await p.evaluate(({x,z})=>Math.hypot(__hp.pState.pos.x-x,__hp.pState.pos.z-z)<2,point);
    if(!alreadyNear){if(online){const session=server.app.get('social').sessionOf(auth.account.id);server.app.get('platformTeleport').move(session,{entity:point});await p.waitForFunction(pos=>Math.hypot(__hp.pState.pos.x-pos.x,__hp.pState.pos.z-pos.z)<2,point);for(let i=0;i<40&&session.v.pending;i++)await p.waitForTimeout(100);}else await p.evaluate(({x,z})=>__hp.teleport(x,z),point);await p.waitForTimeout(1500);}
   }
   if(!state.status||['locked','available'].includes(state.status)){await p.locator('[data-story-action="start"]').click();continue;}
   const choice=p.locator('[data-story-action="choice"]').first();
   if(await choice.count()){await choice.click();await p.waitForTimeout(130);continue;}
   if(s?.kind==='event'){
    // Explicit fixture ACK: does not attest physical action or certify duration.
    await p.evaluate(({event,match})=>window.dispatchEvent(new CustomEvent(event,{detail:match||{}})),s);
    await p.waitForTimeout(100);await p.locator('[data-story-action="event"]').click();
   }else if(['intro','stamp','fact','postcard'].includes(s?.kind)){
    await p.locator(`[data-story-action="${s.kind}"]`).click();
    if(s.kind==='fact'){await p.waitForSelector('dialog[open]');await p.locator('dialog[open] button').last().click();}
    if(s.kind==='intro')await p.waitForTimeout(5400);
    if(s.kind==='postcard')await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
    await p.waitForTimeout(200);await p.locator(`[data-story-action="${s.kind}"]`).click();
   }else{await p.locator(`[data-story-action="${s.kind}"]`).click();}
   await p.waitForTimeout(150);
  }
  assert.ok(iterations<700);assert.equal(new Set(row.scenes).size,18);assert.deepEqual(game.errors,[]);
  await p.screenshot({path:new URL(`${row.mode}-${mobile?'phone':'pc'}-finale.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
  row.complete=true;save();await game.close();game=null;
 }
}catch(error){results.at(-1).failure=error.stack;if(game){results.at(-1).state=await game.pg.locator('#story3-panel').innerText().catch(()=>null);await game.pg.screenshot({path:new URL('failure.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});}save();throw error;}
finally{if(game)await game.close();if(server)await server.app.stop();save();}
