// G15cF: one installed hp-box Chromium, real onboarding controls, paired views.
// Render counters are functional evidence on SwiftShader, never GPU timings.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const argv=process.argv.slice(2),value=(key,fallback)=>{const i=argv.indexOf(`--${key}`);return i<0?fallback:argv[i+1];};
const out=path.resolve(value('out','/work/evidence/g15cf'));
const harness='/opt/box/game-shot.mjs';
const replaceOnce=(source,anchor,replacement)=>{
  if(source.split(anchor).length!==2)throw Error(`installed_harness_anchor_changed:${anchor.slice(0,64)}`);
  return source.replace(anchor,replacement);
};

export async function runG15Cases({pg,OUT,S,save,fs,path,only=[]}) {
  const previous=S.g15;
  const result=S.g15={boot:previous?.boot,cases:[],measurements:[],screenshots:[],ui:[],dismissals:[],limitations:[],oneBrowser:true};
  const write=()=>{save();fs.writeFileSync(path.join(OUT,'g15.json'),JSON.stringify(result,null,2));};
  const frame=()=>pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const step=async(name,run)=>{
    if(only.length&&!only.includes(name))return;
    S.phase=`g15:${name}`;write();
    try{result.cases.push({name,pass:true,evidence:await run()});}
    catch(e){result.cases.push({name,pass:false,error:String(e.stack||e).slice(0,2400)});}
    write();
  };
  async function dismissOnboarding() {
    // Wait for async origin/story work, and operate the real controls. Never
    // remove a node, alter hidden/style, or close a modal by screenshot CSS.
    for(let i=0;i<8;i++){
      const origin=pg.locator('.v2-origin-layer');
      if(await origin.count()){
        const confirm=origin.locator('.v2-origin-confirm button').first();
        const choose=origin.locator('.v2-origin-footer button').first();
        const next=origin.getByRole('button',{name:'Tiếp tục',exact:true});
        if(await confirm.isVisible())await confirm.click({timeout:60000});
        else if(await choose.isVisible())await choose.click({timeout:60000});
        else if(await next.isVisible())await next.click({timeout:60000});
        else throw Error('origin_has_no_real_control');
        result.dismissals.push({control:'origin choose/confirm/continue'});
        await frame();continue;
      }
      let closed=false;
      for(const id of ['v2-story-scene','v2-story-book']){
        const panel=pg.locator(`#${id}:not([hidden])`);
        if(await panel.isVisible()){
          const title=await panel.locator('h2').allTextContents();
          await panel.getByRole('button',{name:/^(Đóng|Close)$/}).click({timeout:60000});
          result.dismissals.push({control:`${id}:Đóng`,title});closed=true;
        }
      }
      const later=pg.locator('[data-coach="resident.later"]');
      if(await later.isVisible()){await later.click({timeout:60000});closed=true;result.dismissals.push({control:'resident.later'});}
      if(!closed)break;
      await frame();
    }
    const blocked=await pg.evaluate(()=>[...document.querySelectorAll('.v2-origin-layer,#v2-story-scene:not([hidden]),#v2-story-book:not([hidden])')].filter(e=>e.getClientRects().length).map(e=>e.id||e.className));
    if(blocked.length)throw Error('screenshot_obstructed:'+blocked.join(','));
  }
  async function shot(name) {
    await dismissOnboarding();
    // Advance only the actual avatar transition through its public animation
    // API. Software-rendered frames have clamped dt, so wall time cannot prove
    // that Stand/SitDown finished. No game clock, pose or gameplay is replaced.
    const animation=await pg.evaluate(()=>{
      const rig=__g15qa.game.player,before=rig.n1Status?.().clip;let ticks=0;
      while(ticks<240&&['Stand','SitDown'].includes(rig.n1Status?.().clip)){rig.tickN1(.05);ticks++;}
      return {before,after:rig.n1Status?.().clip,ticks,simulationStep:.05};
    });
    result.ui.push({name,animation,panels:[]});
    const ui=await pg.evaluate(()=>({avatar:window.__g15qa?.game.player.n1Status?.(),viewport:{width:innerWidth,height:innerHeight},panels:[...document.querySelectorAll('.v2-world-panel,.v2-event-toast')].map(el=>{
      const r=el.getBoundingClientRect(),s=getComputedStyle(el);
      return {text:el.innerText,box:{x:r.x,y:r.y,width:r.width,height:r.height},scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,color:s.color,background:s.backgroundColor,
        textStyles:[...el.querySelectorAll('p,h2,strong,span')].map(e=>({text:e.textContent,color:getComputedStyle(e).color})),
        controls:[...el.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect(),s=getComputedStyle(b);return {text:b.textContent,disabled:b.disabled,width:r.width,height:r.height,color:s.color,background:s.backgroundColor};})};
    })}));
    result.ui.push({name,...ui});
    if(ui.panels.some(p=>p.scrollWidth>p.clientWidth+1||p.box.x<0||p.box.x+p.box.width>ui.viewport.width+1))throw Error('ui_horizontal_overflow:'+name);
    const file=path.join(OUT,`${name}.png`);await pg.screenshot({path:file,timeout:180000});
    // Check after the compositor frame as well as before: late story openings
    // made the original captures appear successful while hiding the world.
    const blocked=await pg.locator('.v2-origin-layer:visible,#v2-story-scene:not([hidden]):visible,#v2-story-book:not([hidden]):visible').count();
    if(blocked)throw Error('late_screenshot_obstruction:'+name);
    S.shots.push({file});result.screenshots.push(file);write();return file;
  }
  async function measure(name,profile=1) {
    const row=await pg.evaluate(async({name,profile})=>{
      const q=window.__g15qa,hp=window.__hp,r=hp.renderer;
      let extra=null,meshes=q.world.meshes;
      if(profile>=2){const m=await import('/js/v2/world_meshes.js'+(q.meshRevision?'?g15cf='+q.meshRevision:''));extra=m.startWorldMeshes({...q.world.ctx,tier:profile},q.game);meshes=extra;}
      const main=q.world.meshes.root,root=meshes.root,target=r.getRenderTarget(),visible=main.visible,autoReset=r.info.autoReset;
      try{
        main.visible=false;root.visible=false;r.setRenderTarget(null);r.info.autoReset=true;r.render(hp.scene,hp.camera);
        const baseline={...r.info.render};root.visible=true;r.render(hp.scene,hp.camera);const withStreet={...r.info.render};
        const owned=meshes.stats();delete owned.objects;
        return {name,profile:profile>=2?'T3':'T1',actualDeviceTier:hp.tier,gpu:hp.gpu,viewport:{width:innerWidth,height:innerHeight},position:{...q.game.pState.pos},camera:{position:hp.camera.position.toArray(),quaternion:hp.camera.quaternion.toArray()},baseline,withStreet,deltaCalls:withStreet.calls-baseline.calls,deltaTriangles:withStreet.triangles-baseline.triangles,owned,note:'Same scene/camera, synchronous G15 hidden/visible main passes; CPU counters only.'};
      }finally{r.info.autoReset=autoReset;r.setRenderTarget(target);main.visible=visible;extra?.dispose();}
    },{name,profile});result.measurements.push(row);write();return row;
  }
  async function at(kind,mobile=false) {
    const row=await pg.evaluate(({kind,mobile})=>{
      const q=__g15qa;q.phone.closePhone();q.world.objects.close();q.world.objects.seating.stand();if(q.game.pState.mounted)q.game.dismountNow();
      // K3 fuel is occluded by existing city geometry; retain its failed image
      // in evidence and use the published, clear K6 forecourt for this view.
      const zone=kind==='fuel'?'K6':'K3';
      const row=q.world.ctx.tables.objects.positions.find(r=>r.kind===kind&&r.zone===zone&&(kind!=='tea_stall'||r.existing));
      if(!row)throw Error('qa_object_missing:'+kind+':'+zone);
      const socket=q.world.ctx.tables.transit_geo.objects.find(r=>r.id===row.id).interaction;
      const dist=kind==='fuel'?(mobile?23:19):kind==='tea_stall'?8:kind==='ward_board'?7:5;
      const side=kind==='fuel'?0:.75,front=kind==='tea_stall'&&row.existing?1.2:0;
      __hp.teleport(socket.x+Math.cos(row.yaw)*side+Math.sin(row.yaw)*front,socket.z-Math.sin(row.yaw)*side+Math.cos(row.yaw)*front,row.yaw+.5,kind==='fuel'?(mobile?.55:.26):.18,dist);__hp.camOcclusion(false);q.world.meshes.update(true);q.selected=row;return row;
    },{kind,mobile});await frame();return row;
  }
  const prompt=kind=>pg.evaluate(async kind=>{
    const q=__g15qa,p=q.world.objects.interactions(q.game.pState.pos).find(p=>p.kind===kind);
    if(!p)throw Error('qa_prompt_missing:'+kind);await p.run(q.game);return p.label;
  },kind);
  await step('boot and onboarding',async()=>{
    await pg.setViewportSize({width:1280,height:720});
    await pg.evaluate(async()=>{
      const hooks=await import('/js/gamehooks.js');
      const game=await new Promise(resolve=>{const off=hooks.on('frame',(_dt,_time,ctx)=>{off();resolve(ctx);});});
      window.__g15qa={game,hooks};await game.prepareV2Story?.();
    });
    await pg.waitForFunction(()=>__g15qa.game.v2Origin?.state()?.origin||document.querySelector('.v2-origin-layer button'),null,{timeout:120000});
    await dismissOnboarding();
    const boot=await pg.evaluate(async()=>{
      const q=__g15qa,game=q.game,solo=await import('/js/v2/solo/index.js').then(m=>m.initSolo());if(!solo.ok)throw Error(solo.code);
      const phone=await import('/js/phone/registry.js'),needs=[],fuelCalls=[];
      game.worldV2Ports={solo:{store:solo.store,wallet:solo.wallet},emit:(...e)=>needs.push(e),fuel:async body=>{fuelCalls.push(body);return {ok:true,replay:false};},
        uiState:()=>({minigame:!document.getElementById('minigame').classList.contains('hidden'),dialogue:game.ui.isDialogueOpen(),currentJob:null}),notify:notice=>phone.notify(notice),view:{}};
      const world=await import('/js/v2/world.js').then(m=>m.startWorldV2(game));Object.assign(q,{solo,phone,world,needs,fuelCalls});q.ready=await world.ready;
      const benches=await import('/js/shared/benches.js');
      return {enabled:world.enabled,ready:q.ready,benchSites:benches.activeBenches().length,origin:game.v2Origin?.state()?.origin,wallet:solo.wallet.balance(),apps:phone.visiblePhoneApps(true).map(a=>a.id),tier:__hp.tier,gpu:__hp.gpu};
    });
    if(!boot.enabled||boot.benchSites!==82)throw Error('boot_assertion');result.boot=boot;
    result.limitations.push('Manual startWorldV2 from real frame ctx; G20 wallet shared. G9 fuel is an injected recording port, not online money/tank proof. No GPU timing claim.');
    return boot;
  });
  for(const mobile of [false,true]){
    const prefix=mobile?'mobile':'pc';
    await step(`${prefix} bench`,async()=>{
      await pg.setViewportSize(mobile?{width:390,height:844}:{width:1280,height:720});
      const seated=await pg.evaluate(async()=>{
        const q=__g15qa;q.phone.closePhone();q.world.objects.close();q.world.objects.seating.stand();if(q.game.pState.mounted)q.game.dismountNow();
        const b=await import('/js/shared/benches.js'),index=b.activeBenches().findIndex((r,i)=>i>=16&&r.id.includes('bench.k3.'));
        const p=b.benchSeatWorld(index,0),row=b.activeBenches()[index];
        __hp.teleport(p.x,p.z,row.yaw+.6,.25,6);__hp.camOcclusion(false);q.world.meshes.update(true);
        const prompt=q.hooks.interactions(q.game.pState.pos,q.game).find(p=>p.kind==='v2bench');if(!prompt)throw Error('bench_prompt_missing');await prompt.run(q.game);
        return {index,pose:q.world.objects.seating.state()};
      });if(!seated.pose)throw Error('seat_not_applied');await frame();await measure(`${prefix} bench`);await shot(`${prefix}-k3-bench`);return seated;
    });
    await step(`${prefix} tea`,async()=>{
      const row=await at('tea_stall',mobile);await measure(`${prefix} tea`);if(!mobile)await measure('pc tea T3',3);await shot(`${prefix}-k3-tea-world`);
      await prompt('v2object:tea_stall');
      const before=await pg.evaluate(()=>__g15qa.solo.wallet.balance());
      await pg.locator('.v2-world-panel button').filter({hasText:'đ'}).first().click();
      await pg.waitForFunction(before=>__g15qa.solo.wallet.balance()<before,before,{timeout:30000});
      await shot(`${prefix}-tea`);
      const state=await pg.evaluate(()=>({balance:__g15qa.solo.wallet.balance(),needs:__g15qa.needs.length,panel:document.querySelector('.v2-world-panel').innerText,jobsButton:[...document.querySelectorAll('.v2-world-panel button')].filter(b=>b.textContent.startsWith('Việc làm')).map(b=>({text:b.textContent,disabled:b.disabled})),jobsBinding:!!__g15qa.game.jobs4,soloJobs:!!__g15qa.game.v2?.solo?.('jobs4')}));
      let jobsView=null;
      if(mobile&&state.jobsButton.some(b=>!b.disabled)){
        await pg.locator('.v2-world-panel button').filter({hasText:/^Việc làm/}).click();
        await pg.locator('.v2-jobs4').waitFor({state:'visible',timeout:60000});
        jobsView=await pg.locator('.v2-jobs4').innerText();await shot('mobile-jobs-destination');
        await pg.evaluate(()=>__g15qa.phone.closePhone());
      }
      return {row,before,...state,jobsView};
    });
    await step(`${prefix} vending`,async()=>{
      const row=await at('vending',mobile);await measure(`${prefix} vending`);await shot(`${prefix}-vending`);
      await prompt('v2object:vending');const before=await pg.evaluate(()=>__g15qa.solo.wallet.balance());
      await pg.locator('.v2-world-panel button').first().click();await pg.waitForFunction(before=>__g15qa.solo.wallet.balance()<before,before,{timeout:30000});
      await shot(`${prefix}-vending-menu`);return {row,before,after:await pg.evaluate(()=>__g15qa.solo.wallet.balance())};
    });
    await step(`${prefix} fuel`,async()=>{
      // spawnApproved needs free, reachable land. Try the actual existing land
      // vehicle anchors, then the authored forecourt; never fabricate a mount.
      const spawn=await pg.evaluate(()=>{
        const q=__g15qa;q.phone.closePhone();q.world.objects.close();q.world.objects.seating.stand();if(q.game.pState.mounted)q.game.dismountNow();
        if(q.vehicle)return {existing:true,type:q.vehicle.type};
        let v=q.game.vehicles.find(v=>v.type==='motorbike'&&!v.mounted);const attempts=[];
        if(!v){for(const anchor of q.game.vehicles.filter(v=>v.land&&!v.mounted)){
          __hp.teleport(anchor.pos.x,anchor.pos.z,0,.2,8);v=q.game.vehicleApi.spawnApproved('motorbike');attempts.push({x:anchor.pos.x,z:anchor.pos.z,ok:!!v});if(v)break;
        }}
        if(!v)throw Error('approved_motorbike_spawn_unavailable:'+JSON.stringify(attempts));q.vehicle=v;return {type:v.type,attempts};
      });
      const row=await at('fuel',mobile);
      const fuel=await pg.evaluate(async()=>{
        const q=__g15qa,m=await import('/js/v2/world_objects.js');q.unregisterFuel?.();m.registerFuelTank(null);
        const absent=q.world.objects.interactions(q.game.pState.pos).some(p=>p.kind==='v2object:fuel'),v=q.vehicle;
        v.pos.copy(q.game.pState.pos);v.mesh.position.copy(v.pos);v.heading=q.selected.yaw;__hp.mount(v);
        q.refills=0;const before=q.solo.wallet.balance(),callsBefore=q.fuelCalls.length;
        q.unregisterFuel=m.registerFuelTank({vehicleClass:()=>q.game.pState.mounted?.type,missingKm:()=>4.125,refill:km=>{q.refills++;return q.world.ctx.buy('fuel',{objectId:q.selected.id,vehicleClass:q.game.pState.mounted?.type,km,reqId:'g15cf_fuel_'+callsBefore});}});
        return {absent,before,callsBefore,mounted:q.game.pState.mounted?.type};
      });
      await frame();await measure(`${prefix} fuel`);if(!mobile)await measure('pc fuel T3',3);await shot(`${prefix}-fuel`);
      await prompt('v2object:fuel');await pg.locator('.v2-world-panel button').first().click();
      await pg.waitForFunction(()=>__g15qa.refills===1,null,{timeout:30000});
      const after=await pg.evaluate(()=>({refills:__g15qa.refills,calls:__g15qa.fuelCalls,balance:__g15qa.solo.wallet.balance(),status:document.querySelector('.v2-world-error').textContent}));
      if(fuel.absent||after.refills!==1||after.calls.length!==fuel.callsBefore+1||after.balance!==fuel.before)throw Error('fuel_single_delegation_failed:'+JSON.stringify(after));
      await shot(`${prefix}-fuel-menu`);return {row,spawn,fuel,after};
    });
    await step(`${prefix} board`,async()=>{
      const row=await at('ward_board',mobile);await measure(`${prefix} board`);await shot(`${prefix}-ward-board-world`);
      await prompt('v2object:ward_board');await shot(`${prefix}-ward-board`);return {row,text:await pg.locator('.v2-world-panel').innerText()};
    });
  }
  await step('seed event',async()=>{
    await pg.evaluate(()=>{const q=__g15qa;q.world.objects.close();q.world.objects.seating.stand();if(q.game.pState.mounted)q.game.dismountNow();q.phone.closePhone();});await dismissOnboarding();
    const fixture=await pg.evaluate(async()=>{
      const q=__g15qa,clock=await import('/js/shared/v2/clock.js'),street=await import('/js/shared/v2/world/street.js'),m=await import('/js/v2/street_events.js'),map=await import('/js/map2/index.js');
      const now=q.world.ctx.nowMs(),day=clock.gameTime(now).day;
      // Choose an actual occurrence with a published position, and prove it is
      // active at the midpoint. Same fixed G0 seed, no handcrafted event rows.
      const schedule=street.streetScheduleForDay(q.world.ctx.tables,'K3',day);
      const occurrence=schedule.find(e=>m.eventPresentation(q.world.ctx.tables,e,now).position);if(!occurrence)throw Error('seed_has_no_position');
      const hour=(occurrence.startHour+occurrence.endHour)/2,fixtureMs=Math.round(clock.V2_CLOCK_EPOCH_MS+(day+hour/24)*clock.GAME_DAY_S*1000);
      const active=street.streetEventsAt(q.world.ctx.tables,'K3',fixtureMs);if(!active.some(e=>e.id===occurrence.id))throw Error('seed_fixture_not_active');
      const event=m.eventPresentation(q.world.ctx.tables,occurrence,fixtureMs);q.world.events.dispose();q.eventCtx={...q.world.ctx,nowMs:()=>fixtureMs};q.toastClock=0;
      const standing=q.game.world.findFree(event.position.x,event.position.z,.6,40)||[event.position.x,event.position.z];
      __hp.teleport(standing[0],standing[1],0,.25,12);__hp.camOcclusion(true);q.world.meshes.update(true);
      q.qaEvents=m.startStreetEvents(q.eventCtx,{hooks:q.hooks,unregisterLayer:map.unregisterLayer,realNow:()=>q.toastClock});
      return {seed:q.world.ctx.tables.world_v2.streetSeed,realNow:now,fixtureMs,occurrence,active,event,note:'Only injected event clock and toast lifetime frozen for CPU capture; production scheduling unchanged.'};
    });result.activeEvent=fixture;await frame();
    await pg.locator('.v2-event-toast').waitFor({state:'visible',timeout:60000});
    for(const mobile of [false,true]){
      await pg.setViewportSize(mobile?{width:390,height:844}:{width:1280,height:720});await frame();
      await shot(`${mobile?'mobile':'pc'}-event-toast`);
    }
    await pg.locator('.v2-event-toast button').click();
    const directions=await pg.evaluate(async()=>import('/js/map2/index.js').then(m=>m.getMapInfo()));
    await pg.evaluate(()=>{const q=__g15qa;q.toastClock=6001;q.qaEvents.tick();});
    return {fixture,directions};
  });
  await step('objects and event map layers',async()=>{
    for(const mobile of [false,true]){
      await pg.setViewportSize(mobile?{width:390,height:844}:{width:1280,height:720});
      await pg.evaluate(()=>{__g15qa.phone.openPhone('maps');document.getElementById('map2LayerButton')?.click();
        const b=[...document.querySelectorAll('#map2Layers button')].find(b=>b.textContent.includes('Đồ vật phố'));if(!b)throw Error('objects_layer_control_missing');if(b.getAttribute('aria-pressed')==='false')b.click();document.getElementById('map2LayerButton')?.click();});
      await frame();await shot(`${mobile?'mobile':'pc'}-objects-layer`);
      await pg.evaluate(()=>__g15qa.phone.closePhone());
    }
    return pg.evaluate(()=>({event:__g15qa.qaEvents?.status(),map:!!document.getElementById('map2Canvas')}));
  });
  await step('night emission',async()=>{
    await pg.setViewportSize({width:1280,height:720});await at('vending');
    const night=await pg.evaluate(async()=>{
      const q=__g15qa,clock=await import('/js/shared/v2/clock.js'),m=await import('/js/v2/world_meshes.js'+(q.meshRevision?'?g15cf='+q.meshRevision:''));
      q.qaEvents?.dispose();const day=clock.gameTime(q.world.ctx.nowMs()).day,fixtureMs=Math.round(clock.V2_CLOCK_EPOCH_MS+(day+21/24)*clock.GAME_DAY_S*1000);
      q.originalMeshes=q.world.meshes;q.originalMeshes.root.visible=false;
      q.nightMeshes=m.startWorldMeshes({...q.world.ctx,nowMs:()=>fixtureMs},q.game);__hp.setTime(21/24);
      return {fixtureMs,hour:clock.gameHourFloat(fixtureMs),emission:q.nightMeshes.root.children.filter(m=>m.userData.materialClass==='emit').map(m=>({name:m.name,intensity:m.material.emissiveIntensity})),note:'Shared-clock 21:00 fixture for G15 meshes; matching existing sky QA setTime. Original mesh controller remains hidden.'};
    });if(!night.emission.some(e=>e.intensity===1))throw Error('night_emit_missing');await frame();await pg.waitForFunction(()=>document.getElementById('clock')?.textContent.includes('21:00'),null,{timeout:240000,polling:'raf'});await shot('pc-night-vending');
    await pg.evaluate(()=>{const q=__g15qa;q.nightMeshes.dispose();q.originalMeshes.root.visible=true;__hp.setTime(10/24);});return night;
  });
  await step('jobs consumer diagnosis',async()=>{
    return pg.evaluate(async()=>{
      const q=__g15qa,apps=await import('/js/phone/v2_apps.js');
      return {declaration:apps.V2_APPS.find(a=>a.id==='jobs4'),visible:q.phone.visiblePhoneApps(true).map(a=>a.id),jobsBinding:!!q.game.jobs4,soloJobs:!!q.game.v2?.solo?.('jobs4'),v2Enabled:q.game.v2?.getV2Enabled?.()};
    });
  });
  result.rawPageerrors=[...S.pageerrors];result.rawConsoleErrors=[...S.consoleErrors];
  result.pass=result.cases.every(c=>c.pass);write();
  if(process.argv.includes('--hold')){
    S.phase='g15:review hold (same Chromium)';write();
    while(!fs.existsSync(path.join(OUT,'release')))await new Promise(r=>setTimeout(r,2000));
  }
  await step('dispose',async()=>{
    const clean=await pg.evaluate(async()=>{const q=__g15qa;q.phone.closePhone();q.qaEvents?.dispose();q.unregisterFuel?.();q.world.dispose();const b=await import('/js/shared/benches.js');return {benches:b.activeBenches().length,roots:__hp.scene.children.filter(o=>o.name==='g15-street').length,panels:document.querySelectorAll('.v2-world-panel,.v2-event-toast').length};});
    if(clean.benches!==16||clean.roots||clean.panels)throw Error('cleanup_failed');return clean;
  });
  result.pass=result.cases.every(c=>c.pass);write();
}

export async function runInstalledHarness(){
  fs.mkdirSync(out,{recursive:true});
  const original=fs.readFileSync(harness,'utf8');let source=original;
  source=replaceOnce(source,"  S.phase = 'goto';",`  S.g15Warnings=[];\n  pg.on('console',m=>{if(m.type()==='warning')S.g15Warnings.push(m.text().slice(0,700));});\n  fs.writeFileSync(path.join(OUT,'browser.json'),JSON.stringify({cdp:'http://127.0.0.1:9222',oneLaunch:true,pid:process.pid}));\n  S.phase = 'goto';`);
  source=replaceOnce(source,"  S.phase = 'stats';",`  if(!S.fatal)await (${runG15Cases.toString()})({pg,OUT,S,save,fs,path});\n  S.phase = 'stats';`);
  source=replaceOnce(source,'const okShots = S.shots.length === SHOTS','const okShots = S.shots.length >= 15');
  // Preserve raw errors; only the explicitly optional, absent G15d module is
  // expected. This exception never swallows nested imports or missing assets.
  source=replaceOnce(source,'  S.pass = !S.fatal',`  const expectedMissing=S.g15?.boot?.ready?.code==='transit_missing'&&!fs.existsSync(path.join(ROOT,'js/v2/transit.js'));\n  S.expectedTransit404=expectedMissing?S.sameOriginFailed.js.filter(s=>/^\\/js\\/v2\\/transit\\.js 404$/.test(s)):[];\n  const unexpectedJS=S.sameOriginFailed.js.filter(s=>!S.expectedTransit404.includes(s));\n  S.pass = S.g15?.pass===true && !S.fatal`);
  source=replaceOnce(source,'S.sameOriginFailed.js.length === 0 && S.sameOriginFailed.glb','unexpectedJS.length === 0 && S.sameOriginFailed.glb');
  fs.writeFileSync(path.join(out,'harness-provenance.json'),JSON.stringify({harness,sha256:createHash('sha256').update(original).digest('hex'),shooterSha256:createHash('sha256').update(fs.readFileSync(new URL(import.meta.url))).digest('hex'),reuse:'Installed static server, single browser, entry, errors and pixel checks; G15 cases injected before stats.',oneBrowser:true},null,2));
  process.argv=[process.argv[0],harness,'--root',process.cwd(),'--path','/index.html?quality=lite&v2=1&aq=0&labels=0&time=10&timefreeze=1','--name','browser','--out',out,'--shots','0','--frames','0','--title-shot','off','--w','1280','--h','720','--settle-s','2','--ready-timeout-s','600','--timeout-s','3600','--chrome-arg','--remote-debugging-port=9222',...(argv.includes('--hold')?['--hold']:[])];
  const runFile=path.join(out,'harness-run.mjs');fs.writeFileSync(runFile,source);await import(pathToFileURL(runFile).href);
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)await runInstalledHarness();
