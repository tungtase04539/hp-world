import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {bootTestServer} from '../../server/test/helpers/client.mjs';
import {guest} from '../../server/test/core_util.mjs';
import {story2ScenePoint} from '../../js/shared/story2.js';
import {classifyStory2Errors} from './story2_results.mjs';
const out=new URL('../../../qa/hud-v2/story/',import.meta.url);
fs.mkdirSync(out,{recursive:true});
const read=n=>JSON.parse(fs.readFileSync(new URL(`../../content/dot3q/${n}.json`,import.meta.url),'utf8'));
const catalog=read('main').quests,dialogues=read('dialogues').dialogues;
const fast=process.env.HPW_STORY2_SMOKE==='1',results=[];
const before=process.env.HPW_HUD_STORY_BEFORE==='1';
const baselineFiles=['css/game-ui.css','js/main.js','js/ui.js','js/ui/game-hud.js','js/coach/index.js','js/talent/ui/index.js','js/ui/story3.js','js/ui/story2_actions.js','js/discover.js','js/dot3q.js','js/phone/apps.js','js/phone/registry.js'];
const baseline=before?Object.fromEntries(baselineFiles.map(f=>[f,execFileSync('git',['show',`d3f9fbf8c4c8a70aceb5ab67f86713eeb3d66ec1:${f}`],{encoding:'utf8',maxBuffer:8e6})])):{};
let server,g;
const save=()=>fs.writeFileSync(new URL(before?'before.json':process.env.HPW_STORY2_ONLY==='online'?'online.json':fast?'smoke.json':'timed.json',out),JSON.stringify(results,null,2));
const closePhone=async p=>p.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();});
const openStoryPhone=async p=>{if(before){await p.evaluate(()=>{document.getElementById('story3-panel').hidden=false;});return;}await p.evaluate(async()=>{(await import('/js/phone/registry.js')).openPhone('quests',{story:true});});await p.waitForSelector('#phoneScreen #story3-panel:not([hidden])');};
async function captureStep(p,mode,q,id){
 for(const [width,height] of [[1366,768],[390,844]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(150);
  await p.screenshot({path:new URL(`${before?'before-':''}${mode}-${q}-${id}-${width}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
 }
 await p.setViewportSize({width:1366,height:768});
}

try {
 for(const online of process.env.HPW_STORY2_ONLY==='solo'?[false]:process.env.HPW_STORY2_ONLY==='online'?[true]:[false,true]) {
  let extra='',initialStorage,accountId;
  if(online){
   server=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',LIFE_ENABLED:'true'},{ports:{game:10964,admin:10965}});
   const auth=await guest(server,'StoryTwo');accountId=auth.account.id;
   initialStorage={'hp3d.mp.v1':JSON.stringify({[server.game]:{refreshToken:auth.refreshToken,account:auth.account}})};
   extra='&server='+encodeURIComponent(server.game);
  }
  g=await openGame({port:Number(process.env.HPW_STORY2_PORT??10963),quality:'lite',viewport:{width:1366,height:768},extra,initialStorage,captureNetwork:true,beforeNavigate:async p=>{if(before)await p.route('**/*',route=>{const file=new URL(route.request().url()).pathname.slice(1);return baseline[file]!==undefined?route.fulfill({body:baseline[file],contentType:file.endsWith('.css')?'text/css':'text/javascript'}):route.continue();});}});
  const p=g.pg,run={mode:online?'online':'solo',smoke:fast,tier:g.tier,gpu:g.gpu,chapters:[],errors:g.errors,failedResponses:g.failedResponses};results.push(run);save();
  try{
   run.publicSolo=await p.evaluate(async()=>(await import('/js/site_mode.js')).PUBLIC_SOLO_SITE);
   if(online)await p.waitForFunction(()=>window.__hp.net?.status().mode==='online',null,{timeout:45000});
   await p.waitForSelector('#btnQuest3',{state:'attached',timeout:30000});
   await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
   await p.waitForSelector('#story3-panel',{state:'attached',timeout:30000});await openStoryPhone(p);
   const walk=async (target,finalTolerance=2.6)=>{
    const began=Date.now();
    const route=await p.evaluate(async target=>{const m=await import('/js/map2/index.js');return m.previewRoute(target);},target);
    assert.ok(route?.points?.length,'walk route available');
    const nodes=[...route.points.map(q=>({x:q[0],z:q[1]})),target];
    for(let index=0;index<nodes.length;index++){
     const node=nodes[index],tolerance=index===nodes.length-1?finalTolerance:2.6;
     let lastDistance=Infinity,stuckAt=Date.now(),avoidances=0;
     while(true){
      const distance=await p.evaluate(({node,tolerance})=>{
       const h=window.__hp,s=h.pState.pos,dx=node.x-s.x,dz=node.z-s.z,d=Math.hypot(dx,dz),yaw=h.camYaw();
       h.input.run=false;h.input.forward=d>tolerance?(-Math.sin(yaw)*dx-Math.cos(yaw)*dz)/d:0;
       h.input.right=d>tolerance?(Math.cos(yaw)*dx-Math.sin(yaw)*dz)/d:0;return d;
      },{node,tolerance});
      if(distance<=tolerance)break;
      if(distance<lastDistance-.3){lastDistance=distance;stuckAt=Date.now();}
      if(Date.now()-stuckAt>2500){
       if(++avoidances>6)throw new Error(`walk blocked at ${JSON.stringify(node)}, distance ${distance.toFixed(1)}`);
       // Step around a stopped vehicle as a person would. Input still passes
       // through the ordinary 3 m/s movement, collisions and online STATE checks.
       const side=avoidances%2?1:-1;
       for(let step=0;step<12;step++){
        await p.evaluate(({node,side})=>{const h=window.__hp,s=h.pState.pos,dx=node.x-s.x,dz=node.z-s.z,d=Math.hypot(dx,dz)||1,yaw=h.camYaw(),x=-dz/d*side,z=dx/d*side;h.input.run=false;h.input.forward=-Math.sin(yaw)*x-Math.cos(yaw)*z;h.input.right=Math.cos(yaw)*x-Math.sin(yaw)*z;},{node,side});
        await p.waitForTimeout(100);
       }
       lastDistance=Infinity;stuckAt=Date.now();
      }
      if(Date.now()-began>240000)throw new Error('walk exceeded four minutes');
      await p.waitForTimeout(100);
     }
    }
    await p.evaluate(()=>{window.__hp.input.forward=window.__hp.input.right=0;});
    return {seconds:(Date.now()-began)/1000,routeM:route.metres};
   };
   for(let chapter=1;chapter<=1;chapter++){
    const began=Date.now(),row={chapter,walk:[],readSeconds:0,rideSeconds:0,nodes:[]};run.chapters.push(row);save();
    for(const q of catalog.filter(q=>q.id.startsWith(`story.${chapter}.`))){
     console.log(run.mode,q.id);save();
     await p.locator('.u3-story-picker').evaluate(e=>e.open=true);await p.locator(`[data-story-select="quest"][data-quest-id="${q.id}"]`).click();
     await closePhone(p);
     await p.evaluate(async()=>{const h=window.__hp;if(h.pState.sit)(await import('/js/ui/bench.js')).standUp(h);});
     const target=story2ScenePoint(q.id);
     if(q.id==='story.1.1'&&await p.evaluate(t=>Math.hypot(__hp.pState.pos.x-t.x,__hp.pState.pos.z-t.z)>400,target)){
      await openStoryPhone(p);
      await p.locator('[data-story-action="intro_ride"]').click();await p.waitForSelector('[data-tutorial-ride]');
      if(fast)await p.locator('[data-tutorial-ride] button').click();await p.waitForSelector('[data-tutorial-ride]',{state:'detached',timeout:95000});
     }
     row.walk.push(await walk(target));await p.waitForTimeout(1200);await openStoryPhone(p);
     await p.locator('[data-story-action="start"]').click();
     await p.waitForTimeout(220);await p.locator('[data-story-action="talk"]').click();
     const d=dialogues.find(d=>d.id===q.dialogueId);
     for(let guard=0;guard<140;guard++){
      await p.waitForTimeout(160);
      const status=await p.locator('#story3-panel').getAttribute('data-status');
      if(status==='done')break;
      const id=await p.locator('#story3-panel').getAttribute('data-node-id'),node=d.nodes.find(n=>n.id===id);assert.ok(node,`${q.id}: node ${id}`);
      const seconds=(node.text.vi.length+node.options.filter(o=>o.effect||node.options.length>1).reduce((n,o)=>n+o.text.vi.length,0))/15;
      row.readSeconds+=seconds;row.nodes.push({quest:q.id,node:id,readSeconds:seconds,ack:node.ack});save();
      if(!fast)await p.waitForTimeout(seconds*1000);
      const action=p.locator('[data-story-action="v2_action"]');
      await captureStep(p,run.mode,q.id,id);
      if(node.ack==='coach:basic'){
       await closePhone(p);
       await p.mouse.move(400,350);await p.mouse.down();await p.mouse.move(700,350,{steps:18});await p.mouse.up();
       await p.evaluate(()=>{window.__hp.input.forward=1;window.__hp.input.run=true;});await p.waitForTimeout(4000);
       await p.evaluate(()=>{window.__hp.input.forward=0;window.__hp.input.run=false;});
       row.walk.push(await walk(target));
      }else if(node.ack){
       if(['seat:sat','food:eaten'].includes(node.ack)&&!await p.evaluate(()=>__hp.pState.sit))row.walk.push(await walk({x:17.6,z:70.17},.7));
       await action.click();await p.waitForTimeout(250);
       if(node.ack==='seat:sat'){
        await p.locator('[data-story-meal="sit"]').click();
        await p.waitForFunction(()=>window.__hp.pState.sit);
        await p.locator('#story30-breakfast button').last().click();
       }else if(node.ack==='food:eaten'){
        await p.locator('[data-story-meal="eat"]').click();await p.waitForTimeout(8400);
        await p.locator('#story30-breakfast button').last().click();
       }else if(node.ack==='photo:saved'){
        await p.locator('[data-coach="photo.open"]').click();
        const download=p.waitForEvent('download');await p.locator('[data-coach="photo.camera"]').click();
        await (await download).saveAs(new URL(`${run.mode}-${q.id}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1'));
        await p.locator('[data-coach="photo.back"]').click();await closePhone(p);
       }else if(node.ack==='shuttle:round_end'){
        const until=Date.now()+51000;
        while(Date.now()<until){
         if(await p.locator('[data-story-action="choice"]:not([data-await-ack])').count())break;
         const kick=p.getByRole('button',{name:'Đá cầu',exact:true});if(await kick.isVisible())await kick.click();await p.waitForTimeout(1600);
        }
        await closePhone(p);
       }else await closePhone(p);
      }
      await openStoryPhone(p);
      const option=p.locator('[data-story-action="choice"]').first();
      await option.click({timeout:15000});
     }
     await p.locator('[data-story-action="claim"]').click();
     await p.waitForFunction(id=>document.querySelector('#story3-panel')?.dataset.questId===id&&document.querySelector('#story3-panel').dataset.status==='claimed',q.id);
     if(q.id==='story.1.3'){
      await p.evaluate(async()=>{window.__experienceEvents=[];window.addEventListener('hp3d:phone-open',e=>window.__experienceEvents.push(e.detail));(await import('/js/phone/registry.js')).openPhone('story-messages');});
      await p.getByRole('button',{name:'Xem chỗ Trải nghiệm',exact:true}).click();
      assert.ok(await p.evaluate(()=>window.__experienceEvents.some(e=>e.app==='map'&&e.layer==='experience')));await closePhone(p);await openStoryPhone(p);
     }
     if(['story.4.1','story.5.1'].includes(q.id)){
      const start=Date.now();await p.locator('[data-story-action="ride"]').click();await p.waitForSelector('[data-tutorial-ride]');
      if(fast)await p.locator('[data-tutorial-ride] button').click();
      await p.waitForSelector('[data-tutorial-ride]',{state:'detached',timeout:95000});row.rideSeconds+=(Date.now()-start)/1000;
     }
     if(q.id!=='story.1.3'){
      await p.locator('[data-story-action="next"]').click();await p.waitForTimeout(200);
     }
    }
    row.elapsedSeconds=(Date.now()-began)/1000;await openStoryPhone(p);
    await p.screenshot({path:new URL(`${run.mode}-chapter${chapter}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});save();
   }
   if(online){
    const saved=await server.app.db.query('SELECT quest_id,status,choices FROM quest_progress WHERE account_id=$1',[accountId]);run.claimedScenes=saved.rows.filter(r=>/^story\./.test(r.quest_id)&&r.status==='claimed').length;

   }else{
    const saved=await p.evaluate(()=>JSON.parse(JSON.parse(localStorage.getItem('hp3d.quest3.v1')).payload));run.claimedScenes=Object.values(saved.quests).filter(r=>/^story\./.test(r.questId)&&r.status==='claimed').length;
   }
   assert.equal(run.claimedScenes,3);
   const classified=classifyStory2Errors(run);
   run.handledGameOutcomes=classified.handled;
   run.unhandledErrors=classified.unhandled;
   assert.deepEqual(run.unhandledErrors,[]);
   if(run.publicSolo){assert.equal(g.webSockets.length,0);assert.ok(!g.networkRequests.some(u=>new URL(u).pathname.startsWith('/v1/')));}
   run.completed=true;
  }catch(error){run.failure=error.message;await p.screenshot({path:new URL('failure.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});throw error;}
  finally{await g.close();g=null;await server?.app.stop();server=null;save();}
 }
}finally{await g?.close();await server?.app.stop();}
