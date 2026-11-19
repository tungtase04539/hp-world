// NQHUD1: QA positioning only; every UI action below uses real browser input.
import fs from 'node:fs';
import path from 'node:path';
export async function flows(page,{touch,variant,out,inventory,safe,mode='core'}){
  const results=[],click=async selector=>{const node=typeof selector==='string'?page.locator(selector).first():selector;await node.scrollIntoViewIfNeeded();await (touch?node.tap():node.click());};
  const shot=async name=>{await safe();const file=variant+'-flow-'+name+'.jpg';await page.screenshot({path:path.join(out,file),type:'jpeg',quality:70});return {file,...await page.evaluate(inventory)};};
  async function close(){
    for(let i=0;i<4;i++){
      if(page.isClosed())break;
      const button=page.locator('[data-nq-hub-close],.nqDrumFoot button:last-child,.nqBoardClose,.nqDialogClose,[data-timeline-action="close"],[data-classphoto-control="close"],[aria-labelledby="nq-role-title"] [data-action="close"]').filter({visible:true}).first();
      if(await button.isVisible().catch(()=>false))await click(button);else if(await page.locator('[role="dialog"][aria-modal="true"],#phone:not([hidden]),#map2:not([hidden]),#helpModal:not(.hidden),#chatBox.open,.nq-classphoto-preview').filter({visible:true}).count())await page.keyboard.press('Escape');else break;
      await page.waitForTimeout(160);
    }
  }
  async function place(kind){
    await close();
    await page.evaluate(async kind=>{
      const h=window.__hp,{SITE}=await import('/js/nq/site.js'),{yardLayout}=await import('/js/nq/yard/decor.js'),layout=yardLayout(SITE);
      if(h.nq.state().indoor)await h.nq.qa.leave();
      const room={wall:'nq_hanh_lang',timeline:'nq_truyen_thong',room:'nq_lop_hoc',corridor:'nq_hanh_lang'}[kind];
      if(room){await h.nq.qa.enter(room);if(kind==='wall'||kind==='timeline'){const act=h.nq.state().actions.find(a=>a.act===(kind==='wall'?'wall':'teacher'));if(act)h.nq.qa.walkTo(act.id);}return;}
      let p=SITE.yard.centre,y=2,yaw=1.7;
      if(kind==='drum'){const drum=h.nq.qa.drum,d=drum.pose;p=d.standPoint;y=drum.y0+d.floorY;yaw=Math.atan2(d.centre.x-p.x,d.centre.z-p.z);}
      if(kind==='flowers'||kind==='teacher'){const a=layout.stalls[0],r=a.yaw*Math.PI/180,d=kind==='teacher'?2.7:.7;p={x:a.x+Math.sin(r)*d,z:a.z+Math.cos(r)*d};yaw=kind==='teacher'?r:r+Math.PI;}
      if(kind==='board'){const a=layout.display,r=a.yaw*Math.PI/180;p={x:a.x+Math.sin(r),z:a.z+Math.cos(r)};yaw=r+Math.PI;}
      if(kind==='photo'){const {classPhotoSlots}=await import('/js/nq/classphoto/slots.js');yaw=classPhotoSlots(SITE)[0].yaw;p={x:SITE.photo.x+Math.cos(yaw)*2.8+Math.sin(yaw)*1.8,z:SITE.photo.z-Math.sin(yaw)*2.8+Math.cos(yaw)*1.8};}
      h.teleport(p.x,p.z,yaw+.8,.22,5);h.pState.pos.y=Number.isFinite(y)?y:2;h.pState.yaw=yaw;
    },kind);await page.waitForTimeout(800);
  }
  async function hub(id){await click('[data-nq-hub-button]');await page.waitForTimeout(150);if(id)await click('[data-nq-hub-action="'+id+'"]');await page.waitForTimeout(300);}
  async function start(id,route){if(route==='hub')await hub(id);else if(touch)await click('[data-nq-context]');else await page.keyboard.press('e');await page.waitForTimeout(300);}
  async function check(name,fn){if(!['core','flag','walk'].includes(mode)&&!mode.split(',').includes(name))return;try{await fn();results.push({name,ok:true});console.log('NQHUD1_FLOW '+variant+' '+name+' PASS');}catch(e){results.push({name,ok:false,error:e.message,...await shot(name+'-failure').catch(()=>({}))});console.log('NQHUD1_FLOW '+variant+' '+name+' FAIL '+e.message.slice(0,180));}finally{fs.writeFileSync(path.join(out,variant+'-flows.json'),JSON.stringify(results,null,2)+'\n');await close();}}
  if(mode==='walk'){
    const cdp=touch?await page.context().newCDPSession(page):null;
    await check('walk-60-seconds',async()=>{
      for(const zone of ['yard','corridor']){await place(zone);const coach=page.locator('[data-nq-hub-coach] button');if(await coach.isVisible())await click(coach);await safe();
        const started=Date.now();
        for(let i=0;i<6;i++){
          const before=await page.evaluate(()=>window.__hp.nq.state().room?.player??{...window.__hp.pState.pos});
          if(touch){const b=await page.locator(zone==='yard'?'#joystick':'[data-nq-joystick]').boundingBox();if(!b)throw Error('joystick missing');const x=b.x+b.width/2,y=b.y+b.height/2;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(i%2?-30:30),y:y-12}]});}
          else await page.keyboard.down(i%2?'ArrowLeft':'ArrowRight');
          await page.waitForTimeout(1800);const frame=await shot('walk-'+zone+'-'+i),after=await page.evaluate(()=>window.__hp.nq.state().room?.player??{...window.__hp.pState.pos});
          if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up(i%2?'ArrowLeft':'ArrowRight');
          results.push({name:'walk-'+zone+'-'+i,elapsedMs:Date.now()-started,before,after,...frame});
          await page.waitForTimeout(Math.max(0,(i+1)*5000-(Date.now()-started)));
        }
      }
      const frames=results.filter(r=>r.name.startsWith('walk-')&&r.before);if(frames.some(r=>r.centralHits.length))throw Error('walking HUD crossed the central zone');if(!frames.some(r=>Math.hypot(r.before.x-r.after.x,r.before.z-r.after.z)>.1))throw Error('real input did not move the player');
    });return results;
  }
  if(mode==='flag'){
    for(const route of ['hub','context'])await check('salute-'+route,async()=>{await place('yard');await start('salute',route);await page.waitForFunction(()=>window.__hp.nq.state().yardActs.saluting);results.push({name:'salute-'+route+'-shown',...await shot('salute-'+route)});});
    return results;
  }
  await check('hub-info-schedule-rooms',async()=>{await place('yard');await hub();results.push({name:'hub-open',...await shot('hub')});await click('[data-nq-hub-action="info"]');await page.locator('[data-nq-hub] #hud-top-body').waitFor({state:'visible'});results.push({name:'info-open',...await shot('info')});await click('[data-nq-hub-action="schedule"]');results.push({name:'schedule-open',...await shot('schedule')});await click('[data-nq-hub-action="rooms"]');if(await page.locator('[data-nq-hub-action^="room-"]').count()<5)throw Error('room guide missing');results.push({name:'rooms-open',...await shot('rooms')});});
  await check('identity-uniform',async()=>{await place('yard');await hub('identity');await click('[data-role="alumni"]');await page.locator('[data-field="name"]').fill('Minh An');await page.locator('[data-field="year"]').fill('2018');results.push({name:'identity-entry',...await shot('identity')});await click('[data-action="save"]');await page.waitForFunction(()=>window.__hp.nq.state().role?.role==='alumni');const before=await page.evaluate(()=>window.__hp.nq.state().uniform);await hub('uniform');await page.waitForFunction(before=>window.__hp.nq.state().uniform!==before,before);results.push({name:'uniform-toggled',...await shot('uniform')});});
  for(const route of ['hub','context']){
    await check('drum-'+route,async()=>{await place('drum');await start('drum',route);await page.locator('.nqDrumMenu').waitFor();results.push({name:'drum-'+route+'-menu',...await shot('drum-'+route+'-menu')});await click('.nqDrumMenu button');await page.waitForTimeout(3500);if(touch){await click('.nqDrumTouch button:first-child');await click('.nqDrumTouch button:last-child');}else{await page.keyboard.press('j');await page.keyboard.press('f');}results.push({name:'drum-'+route+'-playing',...await shot('drum-'+route+'-playing')});await page.locator('.nqDrum[data-mode="result"]').waitFor({timeout:45000});results.push({name:'drum-'+route+'-result',...await shot('drum-'+route+'-result')});});
    await check('flowers-'+route,async()=>{await place('flowers');const label=await page.locator('[data-nq-context]').textContent();await start('flowers',route);results.push({name:'flowers-'+route+'-claimed',label,...await shot('flowers-'+route)});});
    await check('teacher-'+route,async()=>{await place('teacher');await start('teacher',route);await page.locator('[data-nq-teacher-id]').waitFor();results.push({name:'teacher-'+route+'-talk',...await shot('teacher-'+route)});const gift=page.locator('[data-highlight-gift]');if(await gift.isVisible()){await click(gift);await page.waitForTimeout(2400);results.push({name:'teacher-'+route+'-gift',...await shot('teacher-'+route+'-gift')});}});
    await check('board-'+route,async()=>{await place('board');await start('board',route);await page.locator('.nqBoardOverlay').waitFor();await click('.nqBoardSubmit');await page.waitForTimeout(300);results.push({name:'board-'+route+'-submitted',status:await page.locator('.nqBoardStatus').textContent(),...await shot('board-'+route)});});
    await check('wall-'+route,async()=>{await place('wall');await start('wall',route);const submit=page.locator('[role="dialog"] button[type="submit"]');await submit.waitFor();await click(submit);results.push({name:'wall-'+route+'-submitted',...await shot('wall-'+route)});});
    await check('timeline-'+route,async()=>{await place('timeline');await start('timeline',route);if(route==='context')await click(page.getByRole('button',{name:/Dòng thời gian 100 năm|A century in order/}));await page.locator('[data-nq-timeline]').waitFor();results.push({name:'timeline-'+route+'-start',...await shot('timeline-'+route)});
      for(let round=0;round<3;round++){const ids=await page.locator('[data-timeline-card]').evaluateAll(a=>a.map(n=>n.dataset.timelineCard)),sorted=ids.slice().sort();for(let i=0;i<sorted.length;i++){const current=await page.locator('[data-timeline-card]').evaluateAll(a=>a.map(n=>n.dataset.timelineCard));if(current[i]!==sorted[i]){await click('[data-timeline-card="'+sorted[i]+'"]');await click('[data-timeline-slot="'+i+'"] input');}}await click('[data-timeline-action="done"]');if(round<2)await click('[data-timeline-action="next"]');}
      results.push({name:'timeline-'+route+'-completed',...await shot('timeline-'+route+'-complete')});});
    await check('photo-'+route,async()=>{await place('photo');await start('photo',route);await click('[data-classphoto-control="start"]');await page.waitForTimeout(500);results.push({name:'photo-'+route+'-started',...await shot('photo-'+route)});const shoot=page.getByRole('button',{name:/Chụp ngay|Take photo now/});if(await shoot.isVisible())await click(shoot);await page.locator('.nq-classphoto-preview').waitFor({timeout:45000});results.push({name:'photo-'+route+'-preview',...await shot('photo-'+route+'-preview')});});
  }
  for(const id of ['passport','help','chat','phone','map','voice'])await check('host-'+id,async()=>{await place('yard');await hub(id);await page.waitForTimeout(400);results.push({name:'host-'+id+'-open',...await shot('host-'+id)});});
  await check('locale-theme',async()=>{await place('yard');await page.evaluate(async()=>{(await import('/js/i18n.js')).setLang('en');window.hp3dTheme?.setMode('night');});await hub();await page.waitForTimeout(250);if(!await page.locator('[data-nq-hub] h2').textContent().then(t=>t==='School'))throw Error('hub locale');results.push({name:'english-night',...await shot('english-night')});});
  return results;
}
