await import('../net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
const {fixture} = await import('./fixtures/nx26/node.mjs');
const {loadTables} = await import('./harness.mjs');
const {memoryStorage, memoryAlbum} = await import('../../tools/qa/i1d_fixtures.mjs');
const {createI1ClientJobs, prepareI1JobTables} = await import('../../js/v2/integration/jobs.js');
const {createPhotoJobHost} = await import('../../js/jobs4/service/photo_host.js');
const {mount: openBoard} = await import('../../js/phone/jobs4.js');
const {createSoloOrigin} = await import('../../js/v2/solo/origin.js');
const {createQuest3Solo} = await import('../../js/quest3_solo.js');
const {createLocalSoloStore} = await import('../../js/v2/solo/store.js');
const {createSoloWallet} = await import('../../js/v2/solo/wallet.js');
const {createLegacyBridge} = await import('../../js/v2/solo/migrate.js');
const {createSoloServiceRecorder} = await import('../../js/v2/solo/service_records.js');
const {startSo} = await import('../../js/v2/so_boot.js');
const {createV2Registry} = await import('../../js/v2/registry.js');
const {catalog, upload} = await import('./fixtures/nx271/http.mjs');
const {convertTasks} = await import('../../js/shared/v2/story/convert.js');
const {rollCatches} = await import('../../js/shared/v2/jobs/service/fish_catch.js');
const {encodeShot} = await import('../../js/shared/v2/jobs/service/photo_geom.js');
const {eventsHash} = await import('../../js/shared/v2/jobs/score_util.js');
const {busEventForStep} = await import('../../js/shared/v2/story/gates.js');
const {starterItems} = await import('../../js/shared/v2/story/origins.js');
const {V2_CLOCK_EPOCH_MS, GAME_DAY_S, gameHourFloat} = await import('../../js/shared/v2/clock.js');
const {RODS, BAITS, GEAR_STALLS_LIVE} = await import('../../js/shared/life2.js');
const {loadGameClock} = await import('../../js/game_time.js');
await loadGameClock('?v2=1');

const root = new URL('../../', import.meta.url);
const read = path => JSON.parse(readFileSync(new URL(path, root)));
const tables = {...loadTables(undefined, ['economy','ranks','jobs','shops','fleet','fleet_running','foods','events','transit_geo','world_v2']),
  origins: read('content/v2/origin/origins.json'), npc_index: read('content/v2/npc_index.json')};
tables.running = tables.fleet_running;
const prepared = await prepareI1JobTables(tables, {json: read});
export const origins = tables.origins.rows.map(row => row.id);
export const jobs = ['chup_anh', 'ngu_dan_song'];
export const startTime = Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 / 3);
// The real offer gives this daytime apprentice an opera-house background.
export const offerSeed = 2000;
const spots = read('tests/v2/fixtures/g6e_contexts.json').spots;
const manifests = read('content/v2/origin/story_files.json').tasks.map(read);
const tasks = manifests.flatMap(file => {
  const {quests, dialogues} = convertTasks(file, tables);
  return file.templates.flatMap((template, i) => template.steps.flatMap((action, j) => {
    if (!['photo','fish'].includes(action.kind)) return [];
    const quest = quests[i], step = quest.steps.find(s => s.id === template.id.toLowerCase()+'.step'+(j+1));
    assert.ok(step);
    return [{template, quest, step, action, dialogues}];
  }));
});
export const taskMap = tasks.map(({template, quest, step, action}) => ({
  taskId: template.id, questId: quest.id, stepId: step.id, kind: action.kind,
  subject: action.subject ?? null, count: action.count ?? 1,
  jobId: action.kind === 'photo' ? jobs[0] : jobs[1],
  controls: action.kind === 'photo' ? ['offer.accept','pose','camera','Photo4.shutter','deliver'] :
    ['offer.accept','read_water','cast (throw/hook)','retrieve','complete'],
  receipt: action.kind === 'photo' ? ['album.photoId','shot.landmarkId','v2.shift.done.shiftId'] :
    ['catch.taskId','catch.idx','catch.speciesId','catch.weightG','v2.shift.done.shiftId'],
  gate: step.when?.v2Gate ?? 'bus:'+step.fact.bus,
}));
export function evidence(name, value) {
  if (process.env.G13GEAR1_OUT) writeFileSync(join(process.env.G13GEAR1_OUT,name+'.json'), JSON.stringify(value,null,2)+'\n');
}

function soloPlayer(storage, daily, now) {
  const save = createQuest3Solo({storage, now});
  const origin = createSoloOrigin({getState: () => save.state, save: save.save, tables, now});
  save.useV2(origin);
  const {quest, step, dialogues} = daily;
  const progress = () => Object.values(save.state.quests).find(p => p.questId === quest.id);
  return {
    id: 'solo', origin: () => origin.state(), choose: id => origin.choose(id),
    prepareDaily() {
      assert.ok(save.startQuest(quest,{gameHour:Math.floor(gameHourFloat(now())),dialogues}).ok);
      // Isolate dispatch at the authored action after the preceding NPC dialogue.
      const key = Object.keys(save.state.quests).find(k => save.state.quests[k].questId === quest.id);
      assert.ok(save.save({...save.state, quests: {...save.state.quests,[key]:{...progress(),stepId:step.id}}}).ok);
    },
    dispatch(kind, event) {
      const before = structuredClone(progress());
      assert.deepEqual(origin.observeBus([quest],kind,event,event.shiftId),[]);
      assert.deepEqual(progress(),before);
      return {before:before.stepId,after:progress().stepId};
    },
  };
}
const idOf = (row, id) => row.items.find(item => item.id === id)?.count ?? 0;
const originState = row => ({origin:row.origin,items:row.items,bait:idOf(row,'origin.bait')});

// Both authorities run the same phone card, G6 controls and Photo4 pixel-copy
// callback. The Node fixture supplies the DOM, renderer surface and JPEG bytes.
export async function runEntry({originId, jobId, index, server, fault}) {
  return fixture(async f => {
    const photo = jobId === 'chup_anh', mode = server ? 'online' : 'solo';
    const daily = tasks.find(t => t.template.id === (photo?'vp_K1_07':'vp_K3_03'));
    const {game, doc, root: host} = f;
    f.advance(.123);
    const clockZero = f.mono;
    const epoch = fault==='no_offer' && photo ? V2_CLOCK_EPOCH_MS : startTime;
    const now = () => epoch + Math.round(f.mono - clockZero);
    const lang = index % 2 ? 'en' : 'vi';
    doc.documentElement.lang = lang;
    game.pState.pos.set(spots.tam_bac.x,0,spots.tam_bac.z);
    if (fault === 'no_offer' && !photo) game.pState.pos = null;
    const storage = server?.storage ?? memoryStorage(), albumStore = memoryAlbum();
    let player = server ? await server.player({game,daily,now,index}) : soloPlayer(storage,daily,now);
    const {image,tile} = upload(), captures = [], assets = [], emitted = [];
    const {id} = player;
    const fallback = origins.find(o => o !== originId);
    assert.equal((await player.origin()).origin,null);
    await player.choose(originId);
    const before = originState(await player.origin());
    assert.equal(before.origin,originId);
    assert.deepEqual(before.items,starterItems(tables,originId));
    assert.equal(idOf(before,'origin.camera_old'),Number(originId==='sinh_vien'));
    assert.equal(idOf(before,'origin.bamboo_rod'),Number(originId==='dan_chai'));
    assert.equal(before.bait,originId==='dan_chai'?10:0);
    await player.choose(originId);
    assert.equal((await player.choose(fallback)).error,'already_chosen');
    assert.deepEqual(originState(await player.origin()),before);
    if (fault!=='no_offer') await player.prepareDaily();
    game.net = server ? {online:true,cfg:{v2:true},economyAccountId:()=>id} : {online:false};
    const registry = createV2Registry(); registry.init(game);
    const ports = server?.ports(game,id);
    const trace = e => captures.push(e.detail);
    f.events.addEventListener('hp-photo-shot',trace);
    const create = doc.createElement;
    if (!photo) doc.createElement = tag => {
      const el=create(tag); if (tag==='canvas') el.getContext=undefined; return el;
    };
    let api, so, camera, recorder, stopBoard, runner, store, wallet, latestSample, submitted, bootTime;
    const mono = () => f.mono - bootTime;
    const sample = () => {latestSample={value:mono(),utc:now()};return latestSample.value;};
    const signals = () => server ? player.events() : emitted;
    async function load() {
      bootTime=f.mono-120.123;
      if (!server) player=soloPlayer(storage,daily,now);
      store = server ? null : createLocalSoloStore({storage});
      wallet = store && createSoloWallet({store,tables,now});
      if (wallet && !store.get('v2.wallet')) assert.ok(wallet.debit('fixture:empty',wallet.balance()).ok);
      const solo = store && {store,wallet,bridge:createLegacyBridge({storage,store,wallet,now}),current:()=>true};
      game.soOptions={registry,catalog,store,http:ports,now,identity:()=>id,eventTarget:f.events,import:false,
        albumStore,overlay:false,position:()=>game.pState.pos,hour:()=>gameHourFloat(now()),
        weather:()=>({state:'clear',precipitation:0}),setInterval:()=>1,clearInterval(){},
        thumbnail:async blob=>{assert.ok(blob.size>0);return {ok:true,data:{image,tile}};}};
      so=startSo(game); await so.ready;
      camera=createPhotoJobHost(game,{sampleClock:sample,latestClock:()=>latestSample,
        serviceMount:()=>({assets:{acquire(prop){assets.push(prop);return {dispose(){}};}}})});
      assert.equal((await camera.ready).ok,true);
      api=await createI1ClientJobs(game,{prepared,ports,solo,so,now,clock:sample,storage,
        rng:()=>(offerSeed+index)/2**32,
        serviceMount:args=>fault==='camera'&&args.task?.jobId==='chup_anh'?{}:camera.serviceMount(args),
        onEvent:(kind,payload)=>emitted.push({kind,payload})});
      if (store) recorder=createSoloServiceRecorder({jobs:api.solo,store,now});
      const transport = fault !== 'bait' ? api.transport : {...api.transport, async offers() {
        const response = await api.transport.offers();
        return {...response, jobs:response.jobs.map(row => row.jobId === 'ngu_dan_song' && row.task ?
          {...row,task:{...row.task,props:row.task.props.filter(prop => prop.id !== 'bait_tin')}} : row)};
      }};
      game.jobs4={...api,transport,client:{...api.client,runner:j=>(runner=api.client.runner(j))}};
    }
    function close() { stopBoard?.();stopBoard=null;api?.dispose();recorder?.dispose();so?.dispose();camera?.dispose(); }
    async function board() {
      stopBoard=openBoard(host,{game,lang},{tables:prepared.tables,clock:{nowMs:mono}});
      await stopBoard.ready;
      const card=host.querySelector('[data-job-id="'+jobId+'"]');
      assert.ok(card,host.querySelector('.i1-phone-status')?.textContent);
      return card;
    }
    async function state() {
      const result=await api.transport.offers();
      const offer=result.jobs.find(row=>row.jobId===jobId);
      return {result,offer};
    }
    const balance=()=>server?player.balance():wallet.balance();
    const catches=async()=>server?player.catches():recorder.state().todayCatches;
    const photos=async()=>{const r=await so.api.albumList();assert.equal(r.ok,true,r.error);return r.data.photos;};
    async function shutter() {
      await f.turn();await f.shutter();await f.encode();f.photo.hide();await so.whenIdle();
    }
    try {
      await load();
      assert.equal(await balance(),0);
      assert.deepEqual(await catches(),[]);assert.deepEqual(await photos(),[]);
      let earlyPhotoId=null;
      if (photo && originId==='sinh_vien') {
        await game.openPhoto();f.frame();await shutter();
        earlyPhotoId=captures.at(-1).photoId;
        assert.equal((await photos())[0]?.id,earlyPhotoId,so.status+' '+so.error);
        assert.equal(signals().length,0);
      }
      let {result,offer}=await state();
      if(fault==='no_offer'){
        assert.equal(offer.available,false);
        assert.ok(['no_eligible_brief','invalid_position'].includes(offer.reason),offer.reason);
        const card=await board();assert.equal(card.querySelector('[data-action="accept"]'),null);
        assert.equal(result.tasks.some(row=>row.jobId===jobId),false);
        assert.equal(signals().length,0);assert.equal(await balance(),0);
        return {status:'no_offer',reason:offer.reason};
      }
      assert.equal(offer.available,true,offer.reason);
      assert.equal(offer.rank,'hoc_viec');assert.equal(result.earnedToday,0);
      assert.ok(result.jobs.some(r=>r.reason==='sea_closed'));
      const {task,taskId}=offer;
      if (photo) { assert.equal(task.checkinId,'opera');f.nearby(task); }
      else {assert.equal(task.spot.kind,'river');assert.equal(task.boat,null);}
      let card=await board();
      assert.equal(card.dataset.taskId,taskId);
      await card.querySelector('[data-action="accept"]').onclick();
      if ((fault==='bait' && !photo) || (fault==='camera' && photo)) {
        const reason=photo?'service_capture_port_required':'service_fishing_gear_required';
        assert.equal(host.querySelector('.i1-phone-status').firstChild.dataset.error,reason);
        assert.equal((await state()).offer.status,'offered');
        assert.equal(signals().length,0);assert.equal(await balance(),0);
        return {status:'missing_equipment',reason};
      }
      assert.ok(runner.mount,host.querySelector('.i1-phone-status')?.textContent);
      assert.equal(await balance(),0);
      const gear=photo?['camera_dslr_d4']:['rod_existing','bait_tin'];
      assert.ok(gear.every(id=>assets.includes(id)));
      const accepted=(await state()).offer;
      assert.equal(accepted.status,'accepted');
      const acceptAgain=await api.transport.accept({taskId,reqId:0});
      assert.equal(acceptAgain.acceptedAt,accepted.acceptedAt);
      const plan=runner.mount.qaPlan({input:'touch'}),partial=photo?2:4;
      const drive=async a=>{
        f.advance(a.atMs-runner.snapshot().elapsedMs);runner.update();
        const el=host.querySelector(a.selector);assert.ok(el,a.selector);assert.ok(!el.disabled,a.selector);
        if (a.type==='tap') el.click();
        else el.dispatchEvent(Object.assign(new Event(a.type==='pointerDown'?'pointerdown':'pointerup',{cancelable:true}),{pointerId:1}));
        if (a===plan.at(-1)) {
          const journal=store??createLocalSoloStore({storage,key:'hp3d.v2.service.draft.'+id});
          submitted={taskId,reqId:0,events:journal.get('v2.service.draft').events};
        }
        if (photo && a.code==='Space') await shutter();
      };
      if(fault==='incomplete'){
        await drive(plan[0]);
        f.advance(task.durationMs-runner.snapshot().elapsedMs);
        const receipt=await runner.finish();
        assert.equal(receipt.valid,false);assert.equal(await balance(),0);
        assert.deepEqual(await catches(),[]);assert.deepEqual(await photos(),[]);
        assert.equal(signals().length,0);
        return {status:'missing_action',flags:receipt.flags,valid:receipt.valid};
      }
      for (const a of plan.slice(0,partial)) await drive(a);
      assert.equal(runner.snapshot().eventCount,partial);
      assert.equal(signals().length,0);
      assert.deepEqual(await catches(),[]);
      assert.equal(await balance(),0);
      const progress=runner.mount.inspect(),captured=photo?captures.at(-1):null;
      const elapsedOnClose=runner.snapshot().elapsedMs;
      if (photo) {
        assert.equal(progress.attempts,1);assert.equal(progress.selected,1);
        assert.ok((await photos()).some(row=>row.id===captured.photoId));
        assert.equal(captured.landmarkId,task.checkinId);
      } else assert.equal(progress.state.roundIndex,1);
      // Cancel the view and reconstruct all device adapters before taking the same board card.
      host.querySelector('[data-service-action="cancel"]').click();
      assert.ok(runner.mount.inspect().disposed);assert.equal(signals().length,0);
      close(); f.advance(80); await load();
      assert.deepEqual(originState(await player.origin()),before);
      const resumed=(await state()).offer;
      assert.equal(resumed.taskId,taskId);assert.equal(resumed.acceptedAt,accepted.acceptedAt);
      assert.equal(resumed.status,'accepted');assert.deepEqual(resumed.task,task);
      card=await board();await card.querySelector('[data-action="accept"]').onclick();
      assert.ok(runner.mount);assert.equal(runner.snapshot().eventCount,partial);
      const opened=runner.snapshot();
      assert.ok(Math.abs(opened.elapsedMs-elapsedOnClose-80)<1);
      assert.ok(Math.abs(mono()-opened.startedAt-opened.elapsedMs)<1);
      if (photo) {
        assert.equal(runner.mount.inspect().selected,1);
        // Use the restored framing for a second real shutter, then submit the
        // first photo using the restored strip and check its exact scored input.
        await drive({...plan[1],atMs:plan[1].atMs+2000});
        const next = captures.at(-1);
        assert.notEqual(next.photoId,captured.photoId);
        assert.equal(next.landmarkId,task.checkinId);
        assert.equal(runner.mount.inspect().selected,2);
        host.querySelector('[data-service-action="select-1"]').click();
      }
      else assert.deepEqual(runner.mount.inspect().state,{...progress.state,nowMs:progress.state.nowMs+80});
      for (const a of plan.slice(partial)) await drive(a);
      const receipt=await runner.finish();
      assert.equal(receipt.valid,true,JSON.stringify(receipt));assert.equal(receipt.quality,1.25);
      assert.equal(receipt.taskId,taskId);assert.ok(receipt.money>0);
      const event=signals().find(e=>e.kind==='v2.shift.done'&&e.payload.shiftId===taskId);
      assert.equal(event.payload.accountId,id);assert.equal(event.payload.jobId,jobId);
      const booked=(await state()).result.tasks.find(row=>row.taskId===taskId);
      assert.equal(booked.status,'done');assert.equal(booked.result.valid,true);
      const fish=await catches(),album=await photos();
      if (photo) {
        assert.deepEqual(submitted.events.at(-1).payload,{s:1});
        assert.deepEqual(submitted.events.find(e=>e.kind==='shot').payload,encodeShot(captured,1));
        assert.ok(album.some(row=>row.id===captured.photoId));
        assert.deepEqual(fish,[]);
      } else {
        assert.deepEqual(fish.map(({idx,speciesId,weightG})=>({idx,speciesId,weightG})),
          rollCatches({task,quality:receipt.quality}).map(({idx,speciesId,weightG})=>({idx,speciesId,weightG})));
        assert.ok(fish.every(c=>c.taskId===taskId));
        const book=await so.api.state();assert.ok(book.ok,book.error);
        for (const c of fish) assert.ok(book.data.evidence.fishMaxG[c.soId]>=c.weightG);
      }
      const after = originState(await player.origin()), paid=await balance();
      assert.deepEqual(after,before);assert.equal(paid,receipt.money);
      const dispatch=await player.dispatch(event.kind,event.payload);
      assert.equal(dispatch.before,daily.step.id);assert.equal(dispatch.after,daily.step.id);
      for(const {step,action} of tasks.filter(t=>t.action.kind===daily.action.kind))
        assert.equal(busEventForStep(step,event.kind,event.payload,{},tables),null,action.kind);
      const proof=photo?{photoId:captured.photoId,landmarkId:captured.landmarkId,pose:task.brief.poseIndex,
        shot:encodeShot(captured,1)}:{spot:task.spot.id,water:task.spot.water,catches:fish};
      close();await load();
      const reopened=(await state()).result.tasks.find(row=>row.taskId===taskId);
      assert.deepEqual(reopened.result,booked.result);
      const openFish=await catches(),openAlbum=await photos(),openOrigin=originState(await player.origin());
      assert.deepEqual(openFish,fish);assert.deepEqual(openAlbum,album);
      assert.deepEqual(openOrigin,before);
      const journal=store??createLocalSoloStore({storage,key:'hp3d.v2.service.draft.'+id});
      assert.equal(journal.get('v2.service.draft'),null);
      // Both G2 authorities resolve a repeated finish from the stored task.
      if (server) assert.deepEqual(submitted,player.finishBody());
      else assert.equal(eventsHash(submitted.events),reopened.eventsHash);
      const replay=await api.transport.finish(submitted);
      assert.equal(replay.replay,true);assert.equal(replay.taskId,taskId);
      for(const field of ['jobId','valid','quality','money']) assert.equal(replay[field],receipt[field]);
      assert.equal(await balance(),paid);assert.deepEqual(await catches(),fish);
      assert.deepEqual(await photos(),album);
      assert.equal(signals().filter(e=>e.kind==='v2.shift.done').length,1);
      return {mode,player:server?id:'device-'+index+'-'+jobId,origin:originId,jobId,gear,earlyPhotoId,
        before:{wallet:0,...before},after:{wallet:paid,...after},reopened:{wallet:await balance(),...openOrigin,
          taskId:reopened.taskId,photoIds:openAlbum.map(p=>p.id),catchIds:openFish.map(c=>[c.taskId,c.idx])},
        taskId,acceptedAt:accepted.acceptedAt,restoredActions:partial,finishReqId:submitted.reqId,eventsHash:eventsHash(submitted.events),receipt:{...event,...proof},
        quest:{taskId:daily.template.id,questId:daily.quest.id,dispatched:event.kind,receiptId:event.payload.shiftId,
          status:'unregistered_progress',...dispatch,gate:daily.step.when?.v2Gate??'bus:'+daily.step.fact.bus}};
    } finally {close();ports?.dispose();f.events.removeEventListener('hp-photo-shot',trace);}
  });
}

export async function checkNegativeEntries(server) {
  const results = [];
  for (const jobId of jobs) for (const fault of ['camera','bait','no_offer','incomplete']) {
    const row = await runEntry({originId:'van_phong',index:2,jobId,fault,server});
    if (fault === 'no_offer') assert.equal(row.status, 'no_offer');
    else if (fault === 'incomplete') assert.equal(row.status, 'missing_action');
    else if ((fault === 'camera') === (jobId === 'chup_anh')) assert.equal(row.status, 'missing_equipment');
    else assert.equal(row.receipt.payload.valid, true);
    results.push({jobId,fault,...(row.status ? row : {status:'completed',shiftId:row.taskId})});
  }
  evidence(server ? 'online-negative' : 'solo-negative',results);
}

if (import.meta.main) {
  test('Six first-day solo origins complete both apprentice shifts from the phone', async t=>{
    assert.equal(origins.length,6);assert.equal(GEAR_STALLS_LIVE,false);
    for(const row of [RODS,BAITS]) assert.equal(row.find(item=>item.default).price,0);
    const rows=[];
    for(const [index,originId] of origins.entries()) for(const jobId of jobs)
      await t.test(originId+' '+jobId,async()=>rows.push(await runEntry({originId,index,jobId})));
    assert.equal(rows.length,12);evidence('solo',rows);evidence('tasks',taskMap);
  });
  test('Solo distinguishes missing equipment, unavailable offers and unfinished inputs', () => checkNegativeEntries());
}
