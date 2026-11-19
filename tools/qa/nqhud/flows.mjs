// NQHUD1: QA positioning only; every UI action below uses real browser input.
import fs from 'node:fs';
import path from 'node:path';
export async function flows(page,{touch,variant,out,inventory,safe,mode='core'}){
  const results=[],click=async selector=>{const node=typeof selector==='string'?page.locator(selector).first():selector;try{await node.scrollIntoViewIfNeeded();await (touch?node.tap():node.click());}catch(e){throw Error(String(selector)+': '+e.message);}};
  const shot=async name=>{await safe();const file=variant+'-flow-'+name+'.jpg';await page.screenshot({path:path.join(out,file),type:'jpeg',quality:70});return {file,...await page.evaluate(inventory)};};
  // Explicit visibility checks also work on older host Playwright versions.
  const shown=async selector=>{for(const node of await page.locator(selector).all())if(await node.isVisible())return node;return null;};
  async function close(){
    for(let i=0;i<4;i++){
      if(page.isClosed())break;
      const button=await shown('#hud-pc-menu[open] button:first-of-type,[data-nq-hub-close],.nqDrumFoot button:last-child,.nqBoardClose,.nqDialogClose,[data-timeline-action="close"],[data-classphoto-control="close"],[aria-labelledby="nq-role-title"] [data-action="close"]');
      if(button)await click(button);else if(await shown('dialog[open],[role="dialog"][aria-modal="true"],#phone:not([hidden]),#map2:not([hidden]),#helpModal:not(.hidden),#chatBox.open,#wheel:not(.hidden),.nq-classphoto-preview'))await page.keyboard.press('Escape');else break;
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
  if(mode==='controls-idle'){
    await check('controls-idle',async()=>{await place('yard');if(touch)await page.touchscreen.tap(230,170);else await page.mouse.move(680,160);await page.waitForTimeout(9000);
      const controls=await page.evaluate(()=>[...document.querySelectorAll('#joystick,#hud-map,#phoneLauncher,[data-nq-joystick],[data-nq-hub-button],[data-nq-context]')].filter(n=>n.getClientRects().length&&!n.hidden).map(n=>{let opacity=1,shown=true;for(let p=n;p&&p!==document;p=p.parentElement){const s=getComputedStyle(p);if(p.hidden||s.display==='none'||s.visibility==='hidden')shown=false;opacity*=Number(s.opacity);}return {id:n.id||Object.keys(n.dataset).find(k=>k.startsWith('nq')),shown,opacity};}).filter(n=>n.shown));
      for(const id of touch?['joystick','hud-map','phoneLauncher']:['hud-map'])if(!controls.some(n=>n.id===id))throw Error('walking control missing: '+id);
      results.push({name:'controls-idle-shown',controls,...await shot('controls-idle')});if(controls.some(n=>n.opacity<.99))throw Error('control faded: '+JSON.stringify(controls.filter(n=>n.opacity<.99)));
    });return results;
  }
  if(mode==='walk'){
    const cdp=touch?await page.context().newCDPSession(page):null;
    await check('walk-60-seconds',async()=>{
      for(const zone of ['yard','corridor']){await place(zone);const coach=page.locator('[data-nq-hub-coach] button');if(await coach.isVisible())await click(coach);await safe();
        const started=Date.now();
        for(let i=0;i<6;i++){
          const before=await page.evaluate(()=>window.__hp.nq.state().room?.player??{...window.__hp.pState.pos});
          if(touch){const b=await page.locator(zone==='yard'?'#joystick':'[data-nq-joystick]').boundingBox();if(!b)throw Error('joystick missing');const x=b.x+b.width/2,y=b.y+b.height/2;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(i%2?-30:30),y}]});}
          else await page.keyboard.down(i%2?'ArrowLeft':'ArrowRight');
          await page.waitForTimeout(4500);const frame=await shot('walk-'+zone+'-'+i),after=await page.evaluate(()=>window.__hp.nq.state().room?.player??{...window.__hp.pState.pos});
          if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up(i%2?'ArrowLeft':'ArrowRight');
          results.push({name:'walk-'+zone+'-'+i,elapsedMs:Date.now()-started,before,after,...frame});
          await page.waitForTimeout(Math.max(0,(i+1)*5000-(Date.now()-started)));
        }
      }
      const frames=results.filter(r=>r.name.startsWith('walk-')&&r.before);if(frames.some(r=>r.centralHits.length))throw Error('walking HUD crossed the central zone');for(const zone of ['yard','corridor'])if(!frames.some(r=>r.name.startsWith('walk-'+zone)&&Math.hypot(r.before.x-r.after.x,r.before.z-r.after.z)>.1))throw Error('real input did not move the player in '+zone);
    });return results;
  }
  if(mode==='flag'){
    // Walk out of the standing pose before proving another independent start.
    // Merely opening a modal does not reset the owner's ceremonial pose.
    async function releaseSalute(){if(await page.evaluate(()=>window.__hp.nq.state().yardActs.saluting)){
      if(touch){const cdp=await page.context().newCDPSession(page),b=await page.locator('#joystick').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;try{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+32,y}]});await page.waitForTimeout(900);}finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}}
      else{await page.keyboard.down('ArrowRight');await page.waitForTimeout(900);await page.keyboard.up('ArrowRight');}
      await page.waitForFunction(()=>!window.__hp.nq.state().yardActs.saluting);await place('yard');
    }}
    for(const route of ['hub','context'])await check('salute-'+route,async()=>{await place('yard');await releaseSalute();await start('salute',route);await page.waitForFunction(()=>window.__hp.nq.state().yardActs.saluting);results.push({name:'salute-'+route+'-shown',...await shot('salute-'+route)});});
    if(!touch)await check('salute-key',async()=>{await releaseSalute();await page.keyboard.press('n');await page.waitForFunction(()=>window.__hp.nq.state().yardActs.saluting);results.push({name:'salute-key-shown',...await shot('salute-key')});});
    return results;
  }
  if(mode.startsWith('clap-')){
    await check(mode,async()=>{await place('yard');const before=await page.evaluate(()=>window.__hp.nq.state().yardActs.claps);await start('clap',mode.slice(5));await page.waitForFunction(before=>window.__hp.nq.state().yardActs.claps>before,before);results.push({name:mode+'-shown',...await shot(mode)});});return results;
  }
  await check('hub-info-schedule-rooms',async()=>{await place('yard');await hub();results.push({name:'hub-open',...await shot('hub')});await click('[data-nq-hub-action="info"]');await page.locator('[data-nq-hub] #hud-top-body').waitFor({state:'visible'});results.push({name:'info-open',...await shot('info')});await click('[data-nq-hub-action="schedule"]');results.push({name:'schedule-open',...await shot('schedule')});await click('[data-nq-hub-action="rooms"]');if(await page.locator('[data-nq-hub-action^="room-"]').count()<5)throw Error('room guide missing');results.push({name:'rooms-open',...await shot('rooms')});});
  await check('identity-uniform',async()=>{await place('yard');await hub('identity');await click('[data-role="alumni"]');await page.locator('[data-field="name"]').fill('Minh An');await page.locator('[data-field="year"]').fill('2018');results.push({name:'identity-entry',...await shot('identity')});await click('[data-action="save"]');await page.waitForFunction(()=>window.__hp.nq.state().role?.role==='alumni');const before=await page.evaluate(()=>window.__hp.nq.state().uniform);await hub('uniform');await page.waitForFunction(before=>window.__hp.nq.state().uniform!==before,before);results.push({name:'uniform-toggled',...await shot('uniform')});});
  for(const route of ['hub','context']){
    await check('drum-'+route,async()=>{await place('drum');await start('drum',route);await page.locator('.nqDrumMenu').waitFor();results.push({name:'drum-'+route+'-menu',...await shot('drum-'+route+'-menu')});await click('.nqDrumMenu button');await page.waitForTimeout(3500);if(touch){await click('.nqDrumTouch button:first-child');await click('.nqDrumTouch button:last-child');}else{await page.keyboard.press('j');await page.keyboard.press('f');}results.push({name:'drum-'+route+'-playing',...await shot('drum-'+route+'-playing')});await page.locator('.nqDrum[data-mode="result"]').waitFor({timeout:45000});results.push({name:'drum-'+route+'-result',...await shot('drum-'+route+'-result')});});
    await check('flowers-'+route,async()=>{await place('flowers');const label=await page.locator('[data-nq-context]').textContent();await start('flowers',route);const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('hp3d.nq.flowers.v1')??'null'));if(!state?.claimDay)throw Error('flower owner did not record a claim');results.push({name:'flowers-'+route+'-claimed',label,state,freshGrant:state.held===1,...await shot('flowers-'+route)});});
    await check('teacher-'+route,async()=>{await place('teacher');await start('teacher',route);await page.locator('[data-nq-teacher-id]').waitFor();results.push({name:'teacher-'+route+'-talk',...await shot('teacher-'+route)});const gift=page.locator('[data-highlight-gift]');if(await gift.isVisible()){await click(gift);await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('hp3d.nq.flowers.v1')??'null');return s?.held===0&&Object.keys(s.given).length>0;});results.push({name:'teacher-'+route+'-gift',...await shot('teacher-'+route+'-gift')});}});
    await check('board-'+route,async()=>{await place('board');await start('board',route);await page.locator('.nqBoardOverlay').waitFor();await click('.nqBoardSubmit');await page.waitForTimeout(300);results.push({name:'board-'+route+'-submitted',status:await page.locator('.nqBoardStatus').textContent(),...await shot('board-'+route)});});
    await check('wall-'+route,async()=>{await place('wall');await start('wall',route);const submit=page.locator('[role="dialog"] button[type="submit"]');await submit.waitFor();await click(submit);const status=await page.locator('[role="dialog"] form [role="status"]').textContent();if(mode!=='core'&&!/Đã lưu|has been saved/.test(status))throw Error('fresh wall note was not saved: '+status);results.push({name:'wall-'+route+'-submitted',status,...await shot('wall-'+route)});});
    await check('timeline-'+route,async()=>{await place('timeline');await start('timeline',route);if(route==='context')await click(page.getByRole('button',{name:/Dòng thời gian 100 năm|A century in order/}));await page.locator('[data-nq-timeline]').waitFor();results.push({name:'timeline-'+route+'-start',...await shot('timeline-'+route)});
      for(let round=0;round<3;round++){const ids=await page.locator('[data-timeline-card]').evaluateAll(a=>a.map(n=>n.dataset.timelineCard)),sorted=ids.slice().sort();for(let i=0;i<sorted.length;i++){const current=await page.locator('[data-timeline-card]').evaluateAll(a=>a.map(n=>n.dataset.timelineCard));if(current[i]!==sorted[i]){await click('[data-timeline-card="'+sorted[i]+'"]');await click('[data-timeline-slot="'+i+'"] input');}}await click('[data-timeline-action="done"]');if(round<2)await click('[data-timeline-action="next"]');}
      results.push({name:'timeline-'+route+'-completed',...await shot('timeline-'+route+'-complete')});});
    await check('photo-'+route,async()=>{await place('photo');await start('photo',route);await click('[data-classphoto-control="start"]');await page.waitForTimeout(500);results.push({name:'photo-'+route+'-started',...await shot('photo-'+route)});const shoot=page.getByRole('button',{name:/Chụp ngay|Take photo now/});if(await shoot.isVisible())await click(shoot);await page.locator('.nq-classphoto-preview').waitFor({timeout:45000});results.push({name:'photo-'+route+'-preview',...await shot('photo-'+route+'-preview')});});
  }
  for(const id of ['passport','help','chat','phone','map','voice','emotes'])await check('host-'+id,async()=>{await place('yard');await hub(id);await page.waitForTimeout(400);const selector={passport:'[data-nq-reader]',help:'#helpModal:not(.hidden)',chat:'#chatBox.open,#wheel:not(.hidden)',phone:'#phone:not([hidden])',map:'#phone:not([hidden]),#map2:not([hidden])',voice:'#phone:not([hidden])',emotes:'#wheel:not(.hidden)'}[id];if(!await shown(selector))throw Error('owner UI not visible: '+id);results.push({name:'host-'+id+'-open',...await shot('host-'+id)});});
  if(mode!=='core')for(const id of ['quests','wallet'])await check('host-'+id,async()=>{await place('yard');await hub(id);if(!await shown('#phone:not([hidden])'))throw Error('phone app did not open: '+id);results.push({name:'host-'+id+'-open',...await shot('host-'+id)});});
  await check('notices-idle',async()=>{
    await place('yard');await hub();await page.evaluate(()=>{window.dispatchEvent(new CustomEvent('hp:nq-notice',{detail:{reward:{coins:50}}}));window.dispatchEvent(new CustomEvent('hp:nq-notice',{detail:{reward:{xp:20}}}));});
    await page.waitForTimeout(600);if(await page.locator('#toast').evaluate(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden'&&n.textContent.includes('+50')))throw Error('non-critical reward escaped the activity queue');
    results.push({name:'notice-held',...await shot('notice-held')});await click('[data-nq-hub-close]');
    await page.waitForFunction(()=>{const n=document.getElementById('toast');return n&&!n.classList.contains('hidden')&&!n.classList.contains('hud-hint-muted')&&n.textContent.includes('+50')&&n.textContent.includes('+20');},null,{timeout:45000});
    results.push({name:'notice-merged',...await shot('notice-merged')});await page.waitForTimeout(5500);
    const faded=await page.locator('[data-nq-info]').evaluate(n=>Number(getComputedStyle(n).opacity));if(faded>.5)throw Error('secondary chip did not fade');
    results.push({name:'idle-faded',opacity:faded,...await shot('idle')});
    if(touch)await page.touchscreen.tap(230,170);else await page.mouse.move(680,160);await page.waitForTimeout(200);
    const awake=await page.locator('[data-nq-info]').evaluate(n=>Number(getComputedStyle(n).opacity));if(awake<.99)throw Error('input did not restore secondary chip');
  });
  await check('locale-theme',async()=>{await place('yard');await page.evaluate(async()=>{(await import('/js/i18n.js')).setLang('en');window.hp3dTheme?.setMode('night');});await hub();await page.waitForTimeout(250);if(!await page.locator('[data-nq-hub] h2').textContent().then(t=>t==='School'))throw Error('hub locale');results.push({name:'english-night',...await shot('english-night')});});
  if(!touch&&mode!=='core')await check('keyboard-shortcuts',async()=>{await place('yard');await page.keyboard.press('u');await page.locator('[data-nq-hub]').waitFor();await page.keyboard.press('Tab');if(!await page.evaluate(()=>document.querySelector('[data-nq-hub]').contains(document.activeElement)))throw Error('hub focus escaped');results.push({name:'keyboard-U',...await shot('key-u')});await page.keyboard.press('Escape');await page.waitForTimeout(200);for(const [key,selector]of [['p','#phone:not([hidden])'],['m','#phone:not([hidden]),#map2:not([hidden])'],['b','#phone:not([hidden])'],['g','#wheel:not(.hidden)']]){await page.keyboard.press(key);await page.waitForTimeout(400);if(!await shown(selector))throw Error('shortcut did not open its owner: '+key);results.push({name:'keyboard-'+key.toUpperCase(),...await shot('key-'+key)});await close();}});
  if(mode!=='core')await check('city-vehicle',async()=>{
    await place('yard');await hub('vehicle');results.push({name:'vehicle-campus-offer',...await shot('vehicle-offer')});
    // Calling at the dense campus may legitimately refuse a blocked parking spot.
    if(await page.evaluate(()=>!!window.__hp.pState.mounted)){if(touch)await click('#btnRideT');else await page.keyboard.press('e');await page.waitForFunction(()=>!window.__hp.pState.mounted);}
    // The existing city spawn is on land (main.js SPAWN); position only, no mount API.
    await page.evaluate(()=>window.__hp.teleport(15,80,0,.22,5));await page.waitForFunction(()=>!document.body.classList.contains('nq-calm'));
    if(await page.locator('[data-nq-hub-button]').isVisible())throw Error('campus hub leaked into city');results.push({name:'city-restored',...await shot('city')});
    if(touch){await click('#btnRideT');await page.waitForTimeout(500);if(!await page.evaluate(()=>!!window.__hp.pState.mounted))await click('#btnRideT');}
    else{await page.keyboard.press('Escape');await click(page.getByRole('button',{name:/Gọi \/ cất xe|Call \/ return vehicle/}));}
    await page.waitForFunction(()=>!!window.__hp.pState.mounted);results.push({name:'vehicle-city-hud',...await shot('vehicle')});
  });
  return results;
}
