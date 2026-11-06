// G15c: reuse the installed hp-box runner, one browser for every case/navigation.
// CPU render counters and images are functional evidence, never an FPS claim.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const argv=process.argv.slice(2),value=(key,fallback)=>{const i=argv.indexOf(`--${key}`);return i<0?fallback:argv[i+1];};
const out=path.resolve(value('out','/work/evidence/g15c'));
fs.mkdirSync(out,{recursive:true});
const harness='/opt/box/game-shot.mjs',original=fs.readFileSync(harness,'utf8');
const replaceOnce=(text,anchor,replacement)=>{
  if(text.split(anchor).length!==2)throw Error(`installed_harness_anchor_changed:${anchor.slice(0,64)}`);
  return text.replace(anchor,replacement);
};

export async function runG15Cases({pg,origin,OUT,S,save,fs,path,skipOff=false,selectRoot=async base=>{globalThis.__g15ServeBase=base;}}) {
  await pg.setViewportSize({width:960,height:540});
  const result=S.g15={cases:[],measurements:[],screenshots:[],limitations:[],oneBrowser:true};
  const write=()=>{save();fs.writeFileSync(path.join(OUT,'g15.json'),JSON.stringify(result,null,2));};
  const step=async(name,run)=>{
    S.phase=`g15:${name}`;write();
    try{const evidence=await run();result.cases.push({name,pass:true,evidence});}
    catch(e){result.cases.push({name,pass:false,error:String(e.stack||e).slice(0,2000)});}
    write();
  };
  const frame=()=>pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const shot=async(name)=>{
    await pg.evaluate(()=>{
      // Complete/close actual onboarding controls; never hide a screenshot
      // obstruction with CSS or count the origin/story picker as world proof.
      for(const id of ['v2-story-scene','v2-story-book']){const el=document.getElementById(id);if(el&&!el.hidden)el.querySelector('button')?.click();}
      document.querySelector('[data-coach="resident.later"]')?.click();
      if(document.querySelector('.v2-origin-layer'))throw Error('screenshot_origin_obstruction');
      for(const id of ['v2-story-scene','v2-story-book']){const el=document.getElementById(id);if(el&&!el.hidden&&el.getClientRects().length)throw Error('screenshot_story_obstruction:'+id);}
    });
    const file=path.join(OUT,`${name}.png`);await pg.screenshot({path:file,timeout:180000});
    S.shots.push({file});result.screenshots.push(file);write();return file;
  };
  async function measure(name,profile=1) {
    const row=await pg.evaluate(async({name,profile})=>{
      const q=window.__g15qa,hp=window.__hp,renderer=hp.renderer;
      let extra=null,meshes=q.world.meshes;
      if(profile>=2){const m=await import('/js/v2/world_meshes.js');extra=m.startWorldMeshes({...q.world.ctx,tier:profile},q.game);meshes=extra;}
      const main=q.world.meshes.root,root=meshes.root,oldTarget=renderer.getRenderTarget(),oldVisible=main.visible;
      try{
        main.visible=false;root.visible=false;renderer.setRenderTarget(null);renderer.render(hp.scene,hp.camera);
        const baseline={...renderer.info.render};root.visible=true;renderer.render(hp.scene,hp.camera);const withStreet={...renderer.info.render};
        return {name,profile:profile>=2?'T3':'T1',actualDeviceTier:hp.tier,gpu:hp.gpu,viewport:{width:innerWidth,height:innerHeight},position:{...q.game.pState.pos},camera:{position:hp.camera.position.toArray(),quaternion:hp.camera.quaternion.toArray()},baseline,withStreet,deltaCalls:withStreet.calls-baseline.calls,deltaTriangles:withStreet.triangles-baseline.triangles,owned:meshes.stats(),gfxShare:{streetFraction:.15,totalCalls:profile>=2?650:180,streetCalls:profile>=2?97.5:27},note:'Same synchronous scene/camera pair; direct renderer main pass. SwiftShader CPU, no frame-time/GPU acceptance.'};
      }finally{renderer.setRenderTarget(oldTarget);main.visible=oldVisible;extra?.dispose();}
    },{name,profile});result.measurements.push(row);write();return row;
  }
  const at=async(kind,zone='K3')=>{
    const row=await pg.evaluate(({kind,zone})=>{
      const q=window.__g15qa; q.world.objects.close();q.world.objects.seating.stand();if(q.game.pState.mounted)q.game.dismountNow?.();
      const row=q.world.ctx.tables.objects.positions.find(r=>r.kind===kind&&r.zone===zone);
      if(!row)throw Error(`qa_object_missing:${kind}:${zone}`);
      const socket=q.world.ctx.tables.transit_geo.objects.find(r=>r.id===row.id).interaction;
      window.__hp.teleport(socket.x,socket.z,row.yaw,.18,kind==='fuel'?19:8);window.__hp.camOcclusion(false);q.world.meshes.update(true);
      q.selected=row;return row;
    },{kind,zone});await frame();return row;
  };
  const usePrompt=kind=>pg.evaluate(async kind=>{
    const q=window.__g15qa,p=q.hooks.interactions(q.game.pState.pos,q.game).find(p=>p.kind===kind);
    if(!p)throw Error(`qa_prompt_missing:${kind}`);await p.run(q.game);return {kind:p.kind,label:p.label};
  },kind);
  await step('manual boot from real frame ctx',async()=>{
    const boot=await pg.evaluate(async()=>{
      const hooks=await import('/js/gamehooks.js');
      const game=await new Promise(resolve=>{const off=hooks.on('frame',(_dt,_time,ctx)=>{off();resolve(ctx);});});
      if(!game?.scene||!game.ui||!game.surfaceY)throw Error('real_frame_ctx_unavailable');
      await game.prepareV2Story?.();
      for(let i=0;i<100&&!game.v2Origin?.state()?.origin&&!document.querySelector('.v2-origin-footer button');i++)await new Promise(r=>setTimeout(r,100));
      document.querySelector('.v2-origin-footer button')?.click();
      await new Promise(r=>setTimeout(r,100));document.querySelector('.v2-origin-confirm button')?.click();
      for(let i=0;i<100&&document.querySelector('.v2-origin-layer');i++)await new Promise(r=>setTimeout(r,100));
      if(document.querySelector('.v2-origin-layer'))throw Error('origin_picker_not_completed');
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));
      document.querySelector('[data-coach="resident.later"]')?.click();
      for(let i=0;i<6&&game.ui.isAnyModalOpen();i++)game.ui.closeTopModal();
      for(const d of document.querySelectorAll('dialog.demo-dialog[open]'))d.close();
      const solo=await import('/js/v2/solo/index.js').then(m=>m.initSolo());if(!solo.ok)throw Error(solo.code||'shared_solo_unavailable');
      const phone=await import('/js/phone/registry.js'),needs=[],fuelCalls=[];
      game.worldV2Ports={solo:{store:solo.store,wallet:solo.wallet},emit:(...e)=>needs.push(e),fuel:async body=>{fuelCalls.push(body);return {ok:true,replay:false};},
        uiState:()=>({minigame:!document.getElementById('minigame').classList.contains('hidden'),dialogue:game.ui.isDialogueOpen(),currentJob:null}),notify:notice=>phone.notify(notice),view:{}};
      const {startWorldV2}=await import('/js/v2/world.js'),world=await startWorldV2(game);
      const q=window.__g15qa={game,hooks,solo,phone,world,needs,fuelCalls,selected:null};
      q.ready=await world.ready;const benches=await import('/js/shared/benches.js');
      return {enabled:world.enabled,ready:q.ready,benchSites:benches.activeBenches().length,ctxKeys:Object.keys(world.ctx),walletBalance:solo.wallet.balance(),binding:'gamehooks.on(frame): real gameCtx; G20 initSolo shared cached store/wallet',fuel:'Injected fake G9; no live fuel money/tank authority',needs:'Recording injected sink; no numeric effects',uiState:'Real minigame/dialogue; currentJob null (no active job)'};
    });
    if(!boot.enabled||boot.benchSites!==82)throw Error('manual_boot_assertion');result.boot=boot;
    result.limitations.push('No online server/auth adapter; online benches16..81 blocked by fixed server BENCHES. Fuel is a fake G9 boundary. Transit absence expected.');
    await frame();return boot;
  });
  await step('K3 extended stone bench',async()=>{
    const state=await pg.evaluate(async()=>{
      const q=window.__g15qa,b=await import('/js/shared/benches.js'),index=b.activeBenches().findIndex((r,i)=>i>=16&&r.id.includes('bench.k3.'));
      if(index<16)throw Error('K3_extended_bench_missing');const p=b.benchSeatWorld(index,0),row=b.activeBenches()[index];
      __hp.teleport(p.x,p.z,row.yaw,.18,6);__hp.camOcclusion(false);q.world.meshes.update(true);
      const prompt=q.hooks.interactions(q.game.pState.pos,q.game).find(p=>p.kind==='v2bench');if(!prompt)throw Error('bench_prompt_missing');
      await prompt.run(q.game);return {index,pose:q.world.objects.seating.state(),prompt:prompt.label};
    });if(!state.pose)throw Error('seat_not_applied');await frame();await measure('K3 bench');await shot('pc-k3-bench');return state;
  });
  await step('K3 tea purchase through shared wallet',async()=>{
    const row=await at('tea_stall');await measure('K3 tea');await measure('K3 tea full geometry',3);
    await usePrompt('v2object:tea_stall');
    const purchase=await pg.evaluate(async()=>{
      const q=__g15qa,before=q.solo.wallet.balance(),buttons=[...document.querySelectorAll('.v2-world-panel button')],order=buttons.find(b=>b.textContent.includes('đ'));
      if(!order)throw Error('tea_order_missing');order.click();await new Promise(r=>setTimeout(r,25));
      return {before,after:q.solo.wallet.balance(),status:document.querySelector('.v2-world-error').textContent,needs:q.needs.length};
    });if(!(purchase.after<purchase.before&&purchase.needs===1))throw Error('tea_wallet_or_sink_assertion');await shot('pc-k3-tea');return {row,purchase};
  });
  await step('vending menu and purchase',async()=>{
    const row=await at('vending');await usePrompt('v2object:vending');
    const purchase=await pg.evaluate(async()=>{const q=__g15qa,before=q.solo.wallet.balance();document.querySelector('.v2-world-panel button').click();await new Promise(r=>setTimeout(r,25));return {before,after:q.solo.wallet.balance(),status:document.querySelector('.v2-world-error').textContent,buttons:[...document.querySelectorAll('.v2-world-panel button')].map(b=>b.textContent)};});
    if(!(purchase.after<purchase.before))throw Error('vending_debit_assertion');await measure('K3 vending');await shot('pc-vending');return {row,purchase};
  });
  await step('fuel forecourt absent/present provider and one delegated call',async()=>{
    const row=await at('fuel');const fuel=await pg.evaluate(async()=>{
      const q=__g15qa,m=await import('/js/v2/world_objects.js');m.registerFuelTank(null);
      const absent=q.world.objects.interactions(q.game.pState.pos).some(p=>p.kind==='v2object:fuel');
      const vehicle=q.game.vehicles.find(v=>v.type==='motorbike'&&!v.mounted)||q.game.vehicleApi.spawnApproved('motorbike');if(!vehicle)throw Error('approved_motorbike_unavailable');
      __hp.mount(vehicle);q.vehicle=vehicle;
      // Keep the actual approved vehicle/player at the authored pump socket.
      vehicle.pos.x=q.game.pState.pos.x;vehicle.pos.z=q.game.pState.pos.z;
      let refills=0;const before=q.solo.wallet.balance();
      q.unregisterFuel=m.registerFuelTank({vehicleClass:()=>q.game.pState.mounted?.type,missingKm:()=>4.125,refill:async km=>{refills++;return q.world.ctx.buy('fuel',{objectId:q.selected.id,vehicleClass:q.game.pState.mounted?.type,km,reqId:'qa_fuel_1234'});}});
      const prompt=q.world.objects.interactions(q.game.pState.pos).find(p=>p.kind==='v2object:fuel');if(!prompt)throw Error('fuel_prompt_missing');prompt.run(q.game);
      document.querySelector('.v2-world-panel button').click();await new Promise(r=>setTimeout(r,25));
      return {absentPrompt:absent,refills,g9Calls:q.fuelCalls,before,after:q.solo.wallet.balance(),status:document.querySelector('.v2-world-error').textContent,authority:'fake G9 port, real G15a location/class eligibility, zero G15 wallet debit'};
    });if(fuel.absentPrompt||fuel.refills!==1||fuel.g9Calls.length!==1||fuel.before!==fuel.after)throw Error('fuel_single_path_assertion');await frame();await measure('K3 fuel');await measure('K3 fuel full geometry',3);await shot('pc-fuel');return {row,fuel};
  });
  await step('ward board active/today copy and consumer links',async()=>{
    const row=await at('ward_board');await usePrompt('v2object:ward_board');
    const panel=await pg.locator('.v2-world-panel').innerText();await shot('pc-ward-board');return {row,panel};
  });
  await step('mobile390x844 tea and board',async()=>{
    await pg.setViewportSize({width:390,height:844});const row=await at('tea_stall');await usePrompt('v2object:tea_stall');await shot('mobile-tea');
    const controls=await pg.evaluate(()=>[...document.querySelectorAll('.v2-world-panel button')].filter(b=>!b.disabled).map(b=>({text:b.textContent,width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height})));
    if(controls.some(b=>b.width<44||b.height<44))throw Error('mobile_control_below44');await at('ward_board');await usePrompt('v2object:ward_board');await shot('mobile-ward-board');return {row,controls};
  });
  await step('active event actual seed marker toast and directions',async()=>{
    await pg.setViewportSize({width:960,height:540});
    const event=await pg.evaluate(async()=>{
      const q=__g15qa;q.world.objects.close();q.world.objects.seating.stand();
      let event=q.world.events.active().find(e=>e.position),eventCtx=q.world.ctx;
      if(!event){
        const clock=await import('/js/shared/v2/clock.js'),street=await import('/js/shared/v2/world/street.js');
        const now=q.world.ctx.nowMs(),day=clock.gameTime(now).day,occurrence=street.streetScheduleForDay(q.world.ctx.tables,'K3',day)[0];
        const fixtureMs=Math.ceil(clock.V2_CLOCK_EPOCH_MS+(day*24+occurrence.startHour+.25)*clock.GAME_DAY_S/24*1000);
        eventCtx={...q.world.ctx,nowMs:()=>fixtureMs};
        const presentation=await import('/js/v2/street_events.js');event=presentation.eventPresentation(q.world.ctx.tables,occurrence,fixtureMs);
        q.eventFixture={reason:'No active event at current real instant; freeze an actual G0 occurrence on this game day using shared epoch/day length.',fixtureMs,realNowMs:now};
      }
      __hp.teleport(event.position.x,event.position.z,0,.22,12);q.world.meshes.update(true);
      // Restart only this owned presentation to observe the first relevant toast
      // at the real current schedule; no clock/scheduler/position fabrication.
      q.world.events.dispose();const m=await import('/js/v2/street_events.js'),map=await import('/js/map2/index.js');
      // Hold only the injected presentation timer for the CPU screenshot. The
      // production clock/schedule stays real; unit fixtures verify6s/120s.
      q.toastClock=0;q.qaEvents=m.startStreetEvents(eventCtx,{hooks:q.hooks,unregisterLayer:map.unregisterLayer,realNow:()=>q.toastClock});return {event,clockFixture:q.eventFixture||null};
    });await frame();
    // Capture in one evaluate/screenshot turn: six-second lifetime is real time.
    const toast=await pg.locator('.v2-event-toast').innerText({timeout:10000});await shot('pc-event-toast');
    const directions=await pg.evaluate(async()=>{const q=__g15qa,event=q.qaEvents.active().find(e=>e.position);const button=document.querySelector('.v2-event-toast button');if(!button)throw Error('event_direction_button_missing');button.click();const map=await import('/js/map2/index.js');return {event,route:map.getMapInfo()};});
    result.activeEvent=event;return {event,toast,directions};
  });
  await step('objects layer circle markers and event diamonds',async()=>{
    await pg.evaluate(()=>{__g15qa.phone.openPhone('maps');document.getElementById('map2LayerButton')?.click();const b=[...document.querySelectorAll('#map2Layers button')].find(b=>b.textContent.includes('Đồ vật phố'));if(!b)throw Error('objects_layer_control_missing');if(b.getAttribute('aria-pressed')==='false')b.click();});
    await frame();await shot('pc-objects-layer');
    const desktop=await pg.evaluate(()=>[...document.querySelectorAll('#map2Layers button')].map(b=>({text:b.textContent,on:b.getAttribute('aria-pressed'),height:b.getBoundingClientRect().height})));
    await pg.setViewportSize({width:390,height:844});await frame();await shot('mobile-objects-layer');return {desktop};
  });
  await step('live existing diagnostics snapshot',async()=>{
    const snapshot=await pg.evaluate(()=>{const hp=__hp;return {diag:hp.diag(),traffic:hp.traffic.check(),trafficStats:hp.traffic.stats(),npc4:hp.npc4?.check(),boats:hp.vehicles.map(v=>[v.type,Math.round(v.pos.x),Math.round(v.pos.z),+hp.gh(v.pos.x,v.pos.z).toFixed(2),v.land]),tier:hp.tier,gpu:hp.gpu};});
    fs.writeFileSync(path.join(OUT,'diag-live.json'),JSON.stringify(snapshot,null,2));return {diagProblems:snapshot.diag.length,traffic:snapshot.traffic};
  });
  await step('world disposal restores16 benches and removes owned resources',async()=>{
    const cleanup=await pg.evaluate(async()=>{const q=__g15qa;q.phone.closePhone();q.qaEvents?.dispose();q.unregisterFuel?.();q.world.dispose();const b=await import('/js/shared/benches.js');return {benches:b.activeBenches().length,roots:__hp.scene.children.filter(o=>o.name==='g15-street').length,panels:document.querySelectorAll('.v2-world-panel,.v2-event-toast').length,styles:[...document.querySelectorAll('link')].filter(l=>l.href.endsWith('/css/v2/world.css')).length};});
    if(cleanup.benches!==16||cleanup.roots||cleanup.panels||cleanup.styles)throw Error(`cleanup_failed:${JSON.stringify(cleanup)}`);return cleanup;
  });
  const offNavigate=async(base)=>{
    await selectRoot(base);S.g15Phase=base?'base-off':'final-off';
    await pg.setViewportSize({width:640,height:360});
    await pg.goto(`${origin}/index.html?quality=lite&qa=1&aq=0&labels=0&time=10&timefreeze=1`,{waitUntil:'domcontentloaded',timeout:180000});
    await pg.evaluate(()=>document.getElementById('bootLoopRetry')?.click());
    await pg.waitForFunction(()=>!!window.__hp?.teleport,null,{timeout:180000});
    await pg.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:180000});
    // No imports or G15 adapter calls on either flag-off page.
    await pg.evaluate(()=>{document.querySelector('#appearanceChoice [data-gender="male"]')?.click();const b=document.getElementById('mpSolo')||document.getElementById('startBtn');b?.click();});
    await pg.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:120000});
    await frame();return {phase:S.g15Phase,v2Requests:[...new Set(S.g15Requests.filter(r=>r.phase===S.g15Phase&&r.path.startsWith('/js/v2/')).map(r=>r.path))].sort(),newWorldRequests:S.g15Requests.filter(r=>r.phase===S.g15Phase&&/^\/js\/v2\/(world(?:_objects|_meshes)?|street_events|solo\/world)\.js$/.test(r.path))};
  };
  if(!skipOff)await step('flag-off navigation final, no manual v2 import',async()=>{const proof=await offNavigate(false);result.flagOff=proof;await shot('flag-off-final');return proof;});
  if(!skipOff&&fs.existsSync('/work/g15c-base/index.html'))await step('same-session inherited flag-off comparison',async()=>{
    const proof=await offNavigate(true);result.flagOffBase=proof;result.flagOffDelta=result.flagOff.v2Requests.filter(p=>!proof.v2Requests.includes(p));await shot('flag-off-base');return proof;
  });
  await selectRoot(false);
  result.rawPageerrors=[...S.pageerrors];result.rawConsoleErrors=[...S.consoleErrors];
  result.pass=result.cases.every(c=>c.pass);write();
  if(process.argv.includes('--hold')){
    S.phase='g15:review hold (one browser alive)';write();
    for(let i=0;i<600&&!fs.existsSync(path.join(OUT,'release'));i++)await new Promise(r=>setTimeout(r,2000));
  }
}

export async function runInstalledHarness(){
let source=original;
source=replaceOnce(source,'let f = path.join(ROOT, rel);',`const servingRoot=globalThis.__g15ServeBase?'/work/g15c-base':ROOT;\n  let f=path.join(servingRoot,rel);\n  if(globalThis.__g15ServeBase&&/^assets(?:_lite)?\\//.test(rel)&&!fs.existsSync(f))f=path.join(ROOT,rel);`);
source=replaceOnce(source,"if (f !== ROOT && !f.startsWith(ROOT + path.sep))", "if (f !== ROOT && !f.startsWith(ROOT + path.sep) && f !== servingRoot && !f.startsWith(servingRoot + path.sep))");
source=replaceOnce(source,"  S.phase = 'goto';",`  S.g15Requests=[];S.g15Phase='v2';S.g15Warnings=[];\n  pg.on('request',r=>S.g15Requests.push({phase:S.g15Phase,path:new URL(r.url()).pathname}));\n  pg.on('console',m=>{if(m.type()==='warning')S.g15Warnings.push(m.text().slice(0,500));});\n  fs.writeFileSync(path.join(OUT,'browser.json'),JSON.stringify({cdp:'http://127.0.0.1:9222',oneLaunch:true,pid:process.pid}));\n  S.phase = 'goto';`);
source=replaceOnce(source,"  S.phase = 'stats';",`  await (${runG15Cases.toString()})({pg,origin,OUT,S,save,fs,path});\n  S.phase = 'stats';`);
source=replaceOnce(source,'const okShots = S.shots.length === SHOTS', 'const okShots = S.shots.length >= SHOTS');
// Keep every raw404. Only the contractually absent exact transit module is
// expected, and only when the boot adapter identified transit_missing.
source=replaceOnce(source,'  S.pass = !S.fatal',`  const expectedMissing=S.g15?.boot?.ready?.code==='transit_missing'&&!fs.existsSync(path.join(ROOT,'js/v2/transit.js'));\n  S.expectedTransit404=expectedMissing?S.sameOriginFailed.js.filter(s=>/^\\/js\\/v2\\/transit\\.js 404$/.test(s)):[];\n  const unexpectedJS=S.sameOriginFailed.js.filter(s=>!S.expectedTransit404.includes(s));\n  S.pass = S.g15?.pass===true && !S.fatal`);
source=replaceOnce(source,'S.sameOriginFailed.js.length === 0 && S.sameOriginFailed.glb', 'unexpectedJS.length === 0 && S.sameOriginFailed.glb');
fs.writeFileSync(path.join(out,'harness-provenance.json'),JSON.stringify({harness,sha256:createHash('sha256').update(original).digest('hex'),reuse:'Exact installed runner with checked unique anchors: same browser/static server/entry/errors/pixel checks; G15 cases, baseline root, expected exact transit404.',oneBrowser:true},null,2));
process.argv=[process.argv[0],harness,'--root',process.cwd(),'--path','/index.html?quality=lite&v2=1&aq=0&labels=0','--name','browser','--out',out,'--shots','0','--frames','0','--title-shot','off','--w','960','--h','540','--settle-s','2','--ready-timeout-s','600','--timeout-s','2700','--chrome-arg','--remote-debugging-port=9222',...(argv.includes('--hold')?['--hold']:[])];
const runFile=path.join(out,'harness-run.mjs');fs.writeFileSync(runFile,source);
await import(pathToFileURL(runFile).href);
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)await runInstalledHarness();
