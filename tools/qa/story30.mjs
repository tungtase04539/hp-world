import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {bootTestServer} from '../../server/test/helpers/client.mjs';
import {guest} from '../../server/test/core_util.mjs';
import {quest3PublicPoints} from '../../server/src/game/quest3_world.js';
import {questNpcPublicPoints} from '../../js/quest_mapbridge.js';
const out=new URL(process.env.HPW_STORY30_OUT||'../../../story30/',import.meta.url);
fs.mkdirSync(out,{recursive:true});
const read=n=>JSON.parse(fs.readFileSync(new URL(`../../content/dot3q/${n}.json`,import.meta.url),'utf8'));
const catalog=read('main').quests,dialogues=read('dialogues').dialogues;
const points=questNpcPublicPoints(read('npcs').npcs,Object.fromEntries(quest3PublicPoints().map(p=>[p.id,p])));
const results=[];
let server;
let running;
const shutdown=async()=>{await running?.close();await server?.app.stop();process.exit(130);};
process.once('SIGINT',shutdown);process.once('SIGTERM',shutdown);
const fast=process.env.HPW_STORY30_SMOKE==='1';
try{
 for(const online of process.env.HPW_STORY30_ONLY==='solo'?[false]:process.env.HPW_STORY30_ONLY==='online'?[true]:[false,true]){
  let extra='',initialStorage,accountId;
  if(online){
   server=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'},{ports:{game:Number(process.env.HPW_S30_GAME_PORT||10501),admin:Number(process.env.HPW_S30_ADMIN_PORT||10502)}});
   const auth=await guest(server,'StoryThirty');
   accountId=auth.account.id;
   initialStorage={'hp3d.mp.v1':JSON.stringify({[server.game]:{refreshToken:auth.refreshToken,account:auth.account}})};
   extra='&server='+encodeURIComponent(server.game);
  }
  const g=await openGame({port:Number(process.env.HPW_S30_PORT||10500),quality:'lite',extra,initialStorage,software:process.env.HPW_STORY30_SOFTWARE==='1',captureNetwork:process.env.HPW_STORY30_PUBLIC==='1'});running=g;const p=g.pg;
  const run={mode:online?'online':'solo',smoke:fast,tier:g.tier,gpu:g.gpu,chapters:[],errors:g.errors};results.push(run);
  console.log('ready',run.mode,run.gpu);fs.writeFileSync(new URL('browser.json',out),JSON.stringify(results,null,2));
  try{
   run.publicSolo=await p.evaluate(async()=>(await import('/js/site_mode.js')).PUBLIC_SOLO_SITE);
   if(process.env.HPW_STORY30_PUBLIC==='1')assert.equal(run.publicSolo,true);
   if(online)await p.waitForFunction(()=>window.__hp.net?.status().mode==='online',null,{timeout:45000});
   await p.waitForSelector('#btnQuest3',{timeout:30000});
   await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
   await p.waitForSelector('#story3-panel:not([hidden])',{timeout:30000});
   // Normal movement through the game input and collision system. Never set position.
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
   for(let chapter=1;chapter<=6;chapter++){
    const began=Date.now(),row={chapter,walk:[],readSeconds:0,rideSeconds:0};run.chapters.push(row);
    console.log(run.mode,'chapter',chapter);fs.writeFileSync(new URL('browser.json',out),JSON.stringify(results,null,2));
    const chapterQuests=catalog.filter(q=>q.id.startsWith(`story.${chapter}.`));
    const target=points[chapterQuests[0].giver.npcId];
    const distance=await p.evaluate(t=>Math.hypot(window.__hp.pState.pos.x-t.x,window.__hp.pState.pos.z-t.z),target);
    if(chapter===1&&distance>400){
      const at=Date.now();await p.locator('[data-story-action="intro_ride"]').click();await p.waitForSelector('[data-tutorial-ride="active"]');
      if(fast)await p.locator('[data-tutorial-ride] button').click();
      await p.waitForSelector('[data-tutorial-ride]',{state:'detached',timeout:95000});row.rideSeconds+=(Date.now()-at)/1000;
      if(online)await p.waitForFunction(t=>Math.hypot(window.__hp.pState.pos.x-t.x,window.__hp.pState.pos.z-t.z)<4,target,{timeout:15000});
    }
    if(chapter===1)row.walk.push(await walk({x:17.6,z:70.17},.8));
    else if(distance>3.5)row.walk.push(await walk(target));
    for(const q of chapterQuests){
     await p.waitForFunction(id=>document.querySelector('#story3-panel')?.dataset.questId===id,q.id);
     if(q.id==='story.1.1'){
      await p.locator('[data-story-action="breakfast"]').click();
      await p.locator('[data-story-meal="sit"]').click();
      await p.waitForFunction(()=>window.__hp.pState.sit===true);
      await p.locator('[data-story-meal="soup"]').click();
      await p.getByText('Xong bữa rồi. Ngồi uống cà phê hoặc chụp một tấm nhé.',{exact:true}).waitFor({timeout:15000});
      await p.getByRole('button',{name:'Quay lại chuyện',exact:true}).click();
      await p.locator('[data-story-action="camera"]').click();
      await p.locator('[data-coach="photo.open"]').click();
      const download=p.waitForEvent('download');await p.locator('[data-coach="photo.camera"]').click();await (await download).saveAs(new URL(`${run.mode}-saved-photo.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1'));
      await p.keyboard.press('Escape');
      await p.evaluate(async()=>{const m=await import('/js/phone/registry.js');m.closePhone();});
      if(!await p.locator('#story3-panel').isVisible()){await p.locator('#btnQuest3').click();await p.locator('[data-story-open="menu"]').click();}
     }
     if(fast)await p.waitForTimeout(180);
     const start=p.locator('[data-story-action="start"]');await start.waitFor();await start.click();
     if(fast)await p.waitForTimeout(180);
     await p.locator('[data-story-action="talk"]').click();
     const d=dialogues.find(d=>d.id===q.dialogueId);
     for(const node of d.nodes){
      await p.waitForFunction(id=>document.querySelector('#story3-panel')?.dataset.nodeId===id,node.id);
      const seconds=(node.text.vi.length+node.options.reduce((n,o)=>n+o.text.vi.length,0))/15;
      row.readSeconds+=seconds;if(!fast)await p.waitForTimeout(seconds*1000);
      if(fast)await p.waitForTimeout(180);
      await p.locator(`[data-option-id="${node.options[0].id}"]`).click();
     }
     if(fast)await p.waitForTimeout(180);await p.locator('[data-story-action="claim"]').click();
     await p.waitForFunction(id=>{const e=document.querySelector('#story3-panel');return e?.dataset.questId===id&&e.dataset.status==='claimed';},q.id);
     if(q.id==='story.1.3'){
      await p.evaluate(()=>{window.__experienceEvents=[];window.addEventListener('hp3d:phone-open',e=>window.__experienceEvents.push(e.detail));});
      await p.evaluate(async()=>{const m=await import('/js/phone/registry.js');m.openPhone('story-messages');});
      await p.getByRole('button',{name:'Mở bản đồ Trải nghiệm',exact:true}).click();
      assert.ok(await p.evaluate(()=>window.__experienceEvents.some(e=>e.app==='map'&&e.layer==='experience')));
      await p.evaluate(async()=>{const m=await import('/js/phone/registry.js');m.closePhone();});
     }
     if(q.id.endsWith('.3')&&chapter<=4){
      const at=Date.now();await p.locator('[data-story-action="ride"]').click();
      await p.waitForSelector('[data-tutorial-ride="active"]');
      if(fast)await p.locator('[data-tutorial-ride] button').click();
      await p.waitForSelector('[data-tutorial-ride]',{state:'detached',timeout:95000});row.rideSeconds+=(Date.now()-at)/1000;
      if(online){const next=catalog.find(x=>x.id===`story.${chapter+1}.1`);await p.waitForFunction(t=>Math.hypot(window.__hp.pState.pos.x-t.x,window.__hp.pState.pos.z-t.z)<4,points[next.giver.npcId],{timeout:15000});}
     }
     if(q.id!=='story.6.3'){
      const expected=catalog[catalog.findIndex(x=>x.id===q.id)+1].id;
      for(let retry=0;retry<50;retry++){
       if(await p.locator('#story3-panel').getAttribute('data-quest-id')===expected)break;
       const next=p.locator('[data-story-action="next"]');if(await next.isVisible())await next.click({timeout:600}).catch(()=>{});
       await p.waitForTimeout(100);
      }
      await p.waitForFunction(id=>document.querySelector('#story3-panel')?.dataset.questId===id,expected);
     }
    }
    row.elapsedSeconds=(Date.now()-began)/1000;
    await p.screenshot({path:new URL(`${run.mode}-chapter${chapter}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
    fs.writeFileSync(new URL('browser.json',out),JSON.stringify(results,null,2));
   }
   if(online){
    const saved=await server.app.db.query('SELECT quest_id,status FROM quest_progress WHERE account_id=$1',[accountId]);
    run.claimedScenes=saved.rows.filter(r=>/^story\.[1-6]\.[1-3]$/.test(r.quest_id)&&r.status==='claimed').length;
    const items=await server.app.db.query('SELECT item_id,quantity FROM account_entitlements WHERE account_id=$1',[accountId]);
    run.starterItems=items.rows.filter(r=>r.item_id.startsWith('starter_')&&r.quantity===1).length;
   }else{
    const saved=await p.evaluate(()=>JSON.parse(JSON.parse(localStorage.getItem('hp3d.quest3.v1')).payload));
    run.claimedScenes=Object.values(saved.quests).filter(r=>/^story\.[1-6]\.[1-3]$/.test(r.questId)&&r.status==='claimed').length;
    run.starterItems=saved.entitlements.filter(id=>id.startsWith('starter_')).length;
   }
   assert.equal(run.claimedScenes,18);assert.equal(run.starterItems,4);assert.deepEqual(g.errors,[]);
   if(run.publicSolo){assert.equal(g.webSockets.length,0);assert.ok(!g.networkRequests.some(u=>new URL(u).pathname.startsWith('/v1/')));}
   run.completed=true;
  }catch(error){run.failure=error.message;throw error;}
  finally{await g.close();running=null;await server?.app.stop();server=null;fs.writeFileSync(new URL('browser.json',out),JSON.stringify(results,null,2));}
 }
}finally{await server?.app.stop();}
