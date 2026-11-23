import {v2Online} from '../net_binding.js';
import {createSoloJobs4} from '../solo/jobs4.js';
import {createLocalSoloStore} from '../solo/store.js';
import {createSoloTransportPolicies} from '../solo/transport.js';
import {createSoloTourPhoto} from '../solo/service_tour.js';
import {createSoloPortMixed} from '../solo/port.js';
import {createJobHost} from '../../shared/v2/jobs/host.js';
import {logLimits,eventsHash} from '../../shared/v2/jobs/score_util.js';
import {portPlugins,portJobContext} from '../../shared/v2/jobs/port/index.js';
import {createFoodPlugins} from '../../shared/v2/jobs/food/index.js';
import {createFoodCatalog} from '../../shared/v2/jobs/food/catalog.js';
import {createTransportPlugins} from '../../shared/v2/jobs/transport/index.js';
import {servicePlugins} from '../../shared/v2/jobs/service/index.js';
import {TOUR_ENTRIES} from '../../shared/v2/jobs/service/design.js';
import {rollCatches} from '../../shared/v2/jobs/service/fish_catch.js';
import {openServiceDraft} from '../../shared/v2/jobs/service/entry_gear.js';
import {jobWeather} from '../../shared/v2/jobs/weather_ctx.js';
import {streetEventsAt} from '../../shared/v2/world/street.js';
import {zoneOf} from '../../shared/v2/world/objects.js';
import {createWeatherSchedule,weatherScheduleOptions,WEATHER_EPOCH} from '../../weather.js';
import {createRunner} from '../../jobs4/runner.js';
import {mountPortJob} from '../../jobs4/port/index.js';
import {mountShipLobby} from '../../jobs4/port/ship_lobby.js';
import {mountFoodJob} from '../../jobs4/food/index.js';
import {createFoodPresentation} from '../../jobs4/food/presentation.js';
import {createTraDaPresentation} from '../../jobs4/food/tra_da.js';
import {mountTransportJob} from '../../jobs4/transport/index.js';
import {createV2Kit} from '../../ui/v2kit.js';
import {venuesFor} from '../../shared/v2/jobs/venues.js';

const sessions=new WeakMap();
const fail=(code,status=409)=>{throw Object.assign(Error(code),{status});};
const sync=value=>{if(value?.then){Promise.resolve(value).catch(()=>{});fail('policy_async',500);}return value;};
const profile=tier=>['T0','T1','T2','T3'][tier];
const cardIds=new Set(TOUR_ENTRIES.map(row=>row.id));

/** Load through I1c's session cache, including tables absent from its world set.
 * Boot calls this before starting producers; standalone callers use the same seam. */
export async function prepareI1JobTables(tables,content,soContent){
  const names=['recipes','jobs_food','jobs_food_talk','jobs_food_look','jobs_transport'];
  const values=await Promise.all(names.map(name=>tables[name]??content.json(`content/v2/${name}.json`)));
  const soFood=await content.json('content/v2/so/am_thuc.json');
  const all={...tables,...Object.fromEntries(names.map((name,i)=>[name,values[i]]))};
  const tuning={...all.jobs_food,talk:all.jobs_food_talk};
  const catalog=createFoodCatalog({...all,details:tuning,soFood});
  if(!catalog.byFood)throw Error('i1_jobs_content:'+catalog.code);
  // G16 owns canonical contentRef -> authored row resolution and caches books
  // through I1c's loader. Prepare its async prose before synchronous G2 offers.
  const authored=new Map(await Promise.all((soContent?.catalog?.rows??[])
    .filter(row=>cardIds.has(row.id)||row.page==='am_thuc'||row.page==='ca')
    .map(async row=>[row.id,await soContent.authored(row)])));
  const prose=Object.freeze({get:id=>authored.get(id)??null});
  return Object.freeze({tables:all,tuning,catalog,prose});
}

/** One ordinary engine. Mixed tour uses the producer's existing G2 reservations.
 * No family convenience factory (and therefore no competing jobs engine) runs. */
export function createI1ClientJobs(game,options={}){
  if(sessions.has(game))return sessions.get(game);
  const pending=install(game,options);sessions.set(game,pending);return pending;
}
async function install(game,options){
  const prepared=options.prepared??await prepareI1JobTables(options.tables,options.content,options.so?.content);
  const {tables,catalog,tuning,prose}=prepared,{solo,ports,so,signal}=options;
  const now=options.now??Date.now,clock=options.clock??(()=>performance.now());
  const online=v2Online(game)===true,account=online?ports?.account:'solo';
  if(!online&&(!solo?.store||!solo?.wallet))throw Error('i1_jobs_shared_solo_required');
  if(online&&!ports?.request)throw Error('i1_jobs_http_required');
  let disposed=false,mode,schedule,operationWeather=null,operationWind=null,latest=null,activeRunner=null,stationRoot=null;
  const mounted=new Set(),listeners=new Set(),releases=[];
  const current=()=>!disposed&&!signal?.aborted&&(online?ports.current():solo.current?.()!==false);
  const check=()=>{if(!current())fail('session_unavailable');};
  // Public lifetime flags owned by fish_world.js and kite_hud.js. Neither
  // activity's hold/pose controller is replaced by the jobs host.
  const hobbyActive=()=>options.hobbyActive?.()===true||['hobby-active','kite-active'].some(name=>
    globalThis.document?.body?.classList?.contains(name)===true);
  // Optional host input only. Solo talent currently publishes no active slots;
  // never derive one from its selected primaryRole or persist this read.
  function checkTalentWorkSlot(){
    if(!solo)return;
    const owner=typeof options.talentWorkSlot==='function'?options:game;
    if(typeof owner.talentWorkSlot==='function'&&sync(owner.talentWorkSlot())!=null)fail('work_slot_conflict');
  }
  function weather(at){
    // Same public options as weatherfx.js:59,91-93,122. Never read current,
    // forced/visual interpolation, URL time or precipitation intensity.
    const next=game.dayNight?.mode;
    if(!['fast','vietnam','pho'].includes(next))return jobWeather(null);
    try{
      if(mode!==next){schedule=createWeatherSchedule(weatherScheduleOptions(false,next));mode=next;}
      const sample=schedule.sample(Math.max(WEATHER_EPOCH,at));
      operationWind=sample.wind;
      return jobWeather(sample);
    }catch{return jobWeather(null);}
  }
  function soloVenues(ownership){
    try{
      // Story facts pass their already-read, durability-checked snapshot.
      if(ownership!==undefined)return venuesFor(tables,ownership);
      const shop=solo.store.get('shop4.state'),fleet=solo.store.get('fleet.state');
      const lots=shop?.lots&&typeof shop.lots==='object'&&!Array.isArray(shop.lots)?
        Object.values(shop.lots).filter(lot=>lot?.holder==='solo'):[];
      const vehicles=Array.isArray(fleet?.vehicles)?fleet.vehicles.filter(v=>v&&typeof v.id==='string'&&v.id.length>0&&
        typeof v.kind==='string'&&v.kind.length>0):[];
      return venuesFor(tables,{lots,fleet:{licensed:Number.isSafeInteger(fleet?.licensedAt)&&fleet.licensedAt>=0,vehicles:vehicles.length}});
    }catch{return Object.freeze([]);}
  }
  function context(){
    check();const at=now(),p=game.pState?.pos;
    const observation=options.observeTransport?.()??observeVehicle();
    const position=p&&Number.isFinite(p.x)&&Number.isFinite(p.z)?{x:p.x,z:p.z}:null;
    const zone=position&&zoneOf(tables,position.x,position.z);
    const events=typeof zone==='string'?streetEventsAt(tables,zone,at):[];
    return portJobContext(tables,{canPlay:true,age:'18+',now:at,nowMs:at,
      position,...(options.context?.()??{}),
      ...(solo?{venues:soloVenues()}:{}),
      weather:operationWeather??weather(at),streetEvents:Array.isArray(events)?events:[],prose,
      ...(observation?{initialObservation:{...observation,atMs:0}}:{})});
  }
  function observeVehicle(){
    const v=game.pState?.mounted,p=v?.pos;
    if(!p||![p.x,p.z,v.vel,v.heading].every(Number.isFinite))return null;
    return {x:p.x,z:p.z,v:v.vel,h:v.heading};
  }
  const unlocked=()=>Object.entries(so?.state?.entries??{}).filter(([id,row])=>cardIds.has(id)&&row.state==='confirmed').map(([id])=>id).sort();
  const food=createFoodPlugins({tables,catalog,tuning});
  if(!Array.isArray(food))throw Error('i1_jobs_food:'+food.code);
  const transportPlugins=createTransportPlugins(tables.jobs_transport,{jobs:tables.jobs,...options.transportGeometry});
  if(!Array.isArray(transportPlugins))throw Error('i1_jobs_transport:'+transportPlugins.code);
  const plugins=Object.freeze([...Object.values(portPlugins),...food,...transportPlugins,...servicePlugins]);
  const host=createJobHost({tables,plugins});
  const transportPolicies=solo?createSoloTransportPolicies({wallet:solo.wallet,tables,fleetTables:tables,
    transportTable:tables.jobs_transport,plugins:transportPlugins,
    // One W is captured around the synchronous operation. trustedContext strips
    // kind/key; resampling or inferring kind from rain would split pay/physics.
    weatherOf:()=>operationWeather,onWeatherFallback:options.onWeatherFallback}):{};
  const policies=Object.fromEntries(plugins.map(plugin=>{
    const producer=transportPolicies[plugin.id]??(plugin.group==='food'?{
      offerContext:()=>({weather:operationWeather?.kind??'clear'}),
    }:plugin.group==='service'?{
      offerContext:(_q,input)=>({now:input.at,nowMs:input.at,weatherState:operationWeather?.kind,soUnlocked:unlocked(),
        ...(plugin.id==='ngu_dan_song'&&Number.isFinite(operationWind)?{
          weather:{...operationWeather,state:operationWeather?.kind,wind:operationWind},
        }:{})}),
    }:{});
    const first=options.policies?.[plugin.id];
    return [plugin.id,{
      offerContext(q,input){checkTalentWorkSlot();return {...sync(first?.offerContext?.(q,input)??{}),...sync(producer.offerContext?.(q,input)??{})};},
      accept(q,input){if(hobbyActive())fail('hobby_active');checkTalentWorkSlot();sync(first?.accept?.(q,input));return sync(producer.accept?.(q,input));},
    }];
  }));
  function operation(fn){
    check();const previous=operationWeather,previousWind=operationWind;operationWind=null;operationWeather=weather(now());
    try{return fn(context());}finally{operationWeather=previous;operationWind=previousWind;}
  }
  const engine=solo?createSoloJobs4({store:solo.store,wallet:solo.wallet,tables,plugins,policies,now,
    rng:options.rng??Math.random,onEvent:options.onEvent}):null;
  const confirming=new Map();
  async function afterCommit(result,events){
    if(!so||result.valid!==true)return;
    if(confirming.has(result.taskId))return confirming.get(result.taskId);
    const work=(async()=>{
      // Yield out of the synchronous G2 transaction before G16's async API.
      // Re-read committed state, including on a replay after an interrupted sync.
      await Promise.resolve();check();
      const row=engine.state(account).tasks.find(t=>t.taskId===result.taskId&&t.status==='done');
      if(!row||row.result.valid!==true)return;
      const backend=so.api??so.backend??so,proofs=[];
      if(host.plugin(row.jobId)?.group==='food'){
        // Use G4's actual completed full-recipe verdict. Prep/NPC/seen-only
        // work is not evidence of cooking, finding, tasting or a teacher visit.
        if(eventsHash(events)!==row.eventsHash)return;
        const scored=host.plugin(row.jobId).score(events,row.task);
        const read=await backend.state();check();
        if(read?.ok!==true)fail(read?.error??'so_confirm_unavailable');
        if(scored.valid)for(const order of scored.orders??[]){
          const food=catalog.byFood[order.foodId];
          const stamps=read.data.entries[food?.soId]?.stamps;
          // G4's learning order is find -> taste -> cook. A seen-only import
          // cannot skip those stages, or leave an out-of-order hoc stamp.
          if(food&&order.served&&order.completeRecipe&&Number.isSafeInteger(stamps?.tim)&&stamps.tim>=0&&
            Number.isSafeInteger(stamps.nem)&&stamps.nem>=stamps.tim&&stamps.nem<=row.finishedAt)
            proofs.push([food.soId,{kind:'cook'}]);
        }
      }
      if(row.jobId==='ngu_dan_song'){
        const catches=rollCatches({task:row.task,quality:row.result.quality});
        if(!Array.isArray(catches))fail(catches.code);
        // G16 keeps the maximum mass. Coalesce repeated species in this task.
        const largest=new Map();
        for(const c of catches)largest.set(c.soId,Math.max(largest.get(c.soId)??0,c.weightG));
        for(const [id,weightG]of largest)proofs.push([id,{kind:'catch',weightG}]);
      }
      const receipt='v2.i1.jobs.confirm.'+result.taskId;
      for(const [id,proof]of new Map(proofs)){
        check();if(solo.store.get(receipt)?.[id])continue;
        if(typeof backend.confirm!=='function')fail('so_confirm_unavailable');
        const confirmed=await backend.confirm(id,{...proof,serverConfirmed:true,atMs:row.finishedAt});
        check();if(confirmed?.ok!==true)fail(confirmed?.error??confirmed?.code??'so_confirm_unavailable');
        // Only integration receipt identity lives here; G16 alone writes Sổ.
        solo.store.tx(q=>q.set(receipt,{...q.get(receipt),[id]:true}));
      }
      if(proofs.length)await so.refresh?.();
    })();
    confirming.set(result.taskId,work);
    try{return await work;}finally{confirming.delete(result.taskId);}
  }
  const soloAdapter=engine&&Object.freeze({store:solo.store,
    venues:soloVenues,
    offers:()=>operation(ctx=>engine.offers(account,ctx)),
    accept:(_account,body)=>operation(ctx=>engine.accept(account,body,ctx)),
    async finish(_account,body){
      const result=operation(ctx=>engine.finish(account,body,ctx));
      // G20 alone consumes pendingWallet, also on retry after a failed sync.
      const settled=solo.bridge?.sync();if(settled?.ok===false)options.onError?.(Error(settled.code));
      await afterCommit(result,body.events);
      return result;
    },
    state:()=>operation(ctx=>engine.state(account,ctx)),
  });
  async function call(path,body){
    check();const result=await ports.request({method:body===undefined?'GET':'POST',path,...(body===undefined?{}:{body})});
    check();if(!result.ok)fail(result.error,result.status);return result.data;
  }
  const commands=(base,names)=>Object.freeze(Object.fromEntries(names.map(op=>[op,body=>
    op==='state'?call(base+'/state?'+new URLSearchParams(body)):call(base+'/'+op,body)])));
  const transport=Object.freeze(solo?{
    offers:async()=>({...soloAdapter.state(),jobs:soloAdapter.offers()}),
    accept:async body=>soloAdapter.accept(account,body),finish:async body=>soloAdapter.finish(account,body),
  }:{offers:async()=>{latest=await call('/v1/jobs4');return latest;},
    async accept(body){const accepted=await call('/v1/jobs4/accept',body);
      latest={...latest,tasks:(latest?.tasks??latest?.jobs??[]).map(row=>row.taskId===accepted.taskId?{...row,...accepted,status:'accepted'}:row)};
      return accepted;},
    async finish(body){const result=await call('/v1/jobs4/finish',body);
      if(result.finished)latest={...latest,tasks:(latest?.tasks??latest?.jobs??[]).map(row=>row.taskId===result.taskId?{...row,status:'done',result}:row)};
      return result;},
    group:commands('/v1/jobs4/group',['create','join','leave','start'])});
  const tourEngine=solo&&createSoloTourPhoto({store:solo.store,tables,now,rng:options.rng??Math.random,
    soUnlocked:unlocked,onEvent:options.onEvent});
  const tour=solo?Object.freeze(Object.fromEntries(['create','state','join','leave','start','submit','cancel'].map(op=>[op,body=>
    operation(ctx=>{if(['create','start'].includes(op)&&hobbyActive())fail('hobby_active');
      const result=tourEngine[op](account,body,ctx);solo.bridge?.sync();return result;})]))):
    commands('/v1/jobs4/service/tour',['create','state','join','leave','start','submit','cancel']);
  const mixed=solo&&createSoloPortMixed({engine,store:solo.store,tables,now,rng:options.rng??Math.random,onEvent:options.onEvent});
  const ship=online?commands('/v1/jobs4/port',['create','state','join','leave','start','action','submit','cancel']):
    Object.freeze(Object.fromEntries(['create','state','join','leave','start','action','submit','cancel'].map(op=>[op,body=>
      operation(ctx=>{if(['create','start'].includes(op)&&hobbyActive())fail('hobby_active');
        const result=mixed.shipShift[op](account,body,ctx);solo.bridge?.sync();return result;})])));
  function state(){const value=soloAdapter?soloAdapter.state():latest??{};
    return {...value,active:(value.tasks??value.jobs??[]).find(row=>row.status==='accepted'&&
      (row.expiresAt===undefined||row.expiresAt>now()))??null};}
  let draftStore=solo?.store;
  function runner(jobId){
    check();if(!host.plugin(jobId))fail('unknown_job');
    if(activeRunner&&!activeRunner.snapshot().result)fail('runner_busy');
    activeRunner?.dispose();let ui,viewRoot,transportMount,serviceMount,dead=false,origin=null,capture=null;
    let mountServiceJob;
    const removeStation=()=>{if(viewRoot&&viewRoot===stationRoot){stationRoot.remove();stationRoot=null;}};
    const usesShiftGear=jobId==='chup_anh'||jobId==='ngu_dan_song';
    let draft=null,clockOrigin=null,offset=0;
    const readClock=()=>{
      if(capture!==null)return capture;
      const value=clock();
      if(!usesShiftGear)return value;
      // G6 envelopes use integer elapsed ms. Starting at zero preserves them
      // even when performance.now() has a fractional part.
      clockOrigin??=value;
      return value-clockOrigin+offset;
    };
    let core;
    const recordAt=event=>{capture=origin+event.atMs;try{return core.record(event);}finally{capture=null;}};
    const record=(event,photoId)=>{
      if(!recordAt(event))return false;
      draft?.record(event,photoId);return true;
    };
    const finish=()=>core.finish().catch(error=>{options.onError?.(error);throw error;});
    const close=()=>facade.dispose();
    core=createRunner({host,transport,clock:readClock,limits:logLimits(tables.jobs),
      onResult:result=>{if(result.finished){draft?.clear();removeStation();}for(const fn of listeners)try{fn(result);}catch{}options.onResult?.(result);},
      plugin:{mount({root,task,offer,clock:elapsed}){
        viewRoot=root;
        origin=core.snapshot().startedAt;
        if(!offer.groupId&&usesShiftGear){
          // Online keeps only unfinished UI input on this device, scoped to the
          // authenticated player. G2 alone decides expiry, score and payment.
          draftStore??=createLocalSoloStore({storage:options.storage,key:'hp3d.v2.service.draft.'+account});
          draft=openServiceDraft(draftStore,offer,now(),host.plugin(jobId));
          offset=draft.offset;
          for(const event of draft.data.events)if(!recordAt(event))fail('service_draft_invalid');
        }
        const doc=root?.ownerDocument,lang=doc?.documentElement?.lang==='en'?'en':'vi';
        const kit=createV2Kit({doc,tables,lang,tier:game.tier});
        const common={enabled:true,root,task,kit,tables,lang,tier:game.tier,profile:profile(game.tier),
          signal,clock:{now:elapsed.nowMs,nowMs:elapsed.nowMs}};
        const group=host.plugin(jobId).group;
        if(group==='port')ui=mountPortJob({...common,jobId,scene:game.scene,transport,
          host:{event:record,onEvent:record,result:()=>{void finish().catch(()=>{});},cancel:close}});
        if(group==='food'){
          const presentation=(jobId==='tra_da'?createTraDaPresentation:createFoodPresentation)({...common,
            scene:game.scene,camera:game.camera,renderer:game.renderer,look:tables.jobs_food_look,
            onAction:detail=>root.dispatchEvent(new doc.defaultView.CustomEvent('food-action',{detail}))});
          if(presentation.ok===false)fail(presentation.code);
          try{ui=mountFoodJob(jobId,{...common,catalog,presentation,emit:record,onExit:close});}
          catch(error){presentation.dispose();throw error;}
          if(ui?.ok===false){presentation.dispose();fail(ui.code);}
        }
        if(group==='transport'){
          const extra=transportMount;
          ui=mountTransportJob(root,{...extra,...common,table:tables.jobs_transport,jobs:tables.jobs,
            vehicle:extra.vehicle??{observe:observeVehicle},emit:record,
            onComplete:()=>{void finish().catch(()=>{});},onLeave:close,
            settings:{...extra.settings,tier:game.tier,touch:game.isTouch?.()===true}});
        }
        if(group==='service')ui=mountServiceJob({...serviceMount,...common,
          clock:{...common.clock,...(typeof serviceMount?.clock?.captureToElapsedMs==='function'?{captureToElapsedMs:serviceMount.clock.captureToElapsedMs.bind(serviceMount.clock)}:{})},
          jobId,hobbyActive,prose,draft,
          runner:{record,finish:()=>{void finish().catch(()=>{});},cancel:close}});
        if(ui?.ok===false)fail(ui.code);
        mounted.add(facade);return {dispose(){ui?.dispose();mounted.delete(facade);}};
      }}});
    const facade=Object.freeze({
      async start(offer,args){
        try{check();if(hobbyActive())fail('hobby_active');if(offer.jobId!==jobId)fail('runner_job_mismatch');
          // Check the missing host seam before G2 accepts (and before G5 can
          // charge a rental). G2 has no cancel operation to undo an acceptance.
          if(host.plugin(jobId).group==='transport'){
            transportMount=options.transportMount?.({game,task:offer.task,root:args?.root})??game.jobs4TransportPorts;
            if(!transportMount?.scene?.acquire)fail('transport_scene_port_required');
          }
          if(host.plugin(jobId).group==='service'){
            if(jobId==='ngu_dan_song'&&offer.task?.mode==='rod_net'&&
              !['rod_existing','bait_tin'].every(id=>offer.task.props?.some(prop=>prop.id===id)))fail('service_fishing_gear_required');
            serviceMount=options.serviceMount?.({game,task:offer.task,root:args?.root});
            // G6_SERVICE_CONTRACTS.md:26,42-44 and photo.js:8 require a
            // canonical capture clock/camera. A refusal must precede G2 accept.
            if(jobId==='chup_anh'&&(typeof serviceMount?.clock?.captureToElapsedMs!=='function'||
              typeof serviceMount?.camera?.read!=='function'||typeof serviceMount?.camera?.setPose!=='function'||
              typeof serviceMount?.openCamera!=='function'&&typeof serviceMount?.camera?.capture!=='function'))fail('service_capture_port_required');
            ({mountServiceJob}=await import('../../jobs4/service/index.js'));
            check();
          }
          if(core.snapshot().result){clockOrigin=null;offset=0;draft=null;}
          const accepted=await core.start(offer,args);
          // A close during submission can leave the terminal input saved.
          if(['deliver','complete'].includes(draft?.data.events.at(-1)?.kind))await finish();
          return accepted;
        }catch(error){facade.dispose();throw error;}
      },
      record:core.record,finish:core.finish,
      snapshot(){
        const snapshot=core.snapshot();
        return usesShiftGear&&snapshot.startedAt!==null
          ? Object.freeze({...snapshot,startedAt:clockOrigin+snapshot.startedAt-offset}) : snapshot;
      },
      update(){if(!dead){const elapsed=core.snapshot().elapsedMs;
        if(host.plugin(jobId).group==='food')ui?.update?.(elapsed);else ui?.update?.();}},
      get mount(){return ui;},
      dispose(){if(dead)return;dead=true;core.dispose();removeStation();mounted.delete(facade);if(activeRunner===facade)activeRunner=null;},
    });
    activeRunner=facade;return facade;
  }
  const client=Object.freeze({host,transport,runner});
  const result=Object.freeze({tables,plugins,catalog,client,transport,runner,solo:soloAdapter,
    store:solo?.store,wallet:solo?.wallet,tour,ship,context,state,current,
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
    sample(){for(const handle of mounted)handle.update();},
    mount:async(root,offer)=>{const run=runner(offer.jobId);await run.start(offer,{root});return run;},
    mountShip(root,extra={}){check();
      const lang=root.ownerDocument.documentElement?.lang==='en'?'en':'vi';
      const kit=createV2Kit({doc:root.ownerDocument,tables,lang,tier:game.tier});
      // G3_CLIENT.md: lobby deadlines use absolute UTC, unlike task runners.
      const view=mountShipLobby({...extra,enabled:true,root,kit,lang,transport:ship,accountId:account,signal,clock:{nowMs:now}});
      releases.push(()=>view.dispose());return view;},
    async station(detail){
      check();if(!servicePlugins.some(p=>p.id===detail?.station)||hobbyActive())return false;
      const actual=options.station?.()??game.i1Client?.special?.snapshot;
      const actions=options.stationActions?.()??game.i1Client?.special?.actions?.()??[];
      if(!actual||!actions.length)return false;
      // These IDs are emitted by G23 index.js:110,119,121. actions() already
      // applies G23's proximity/ownership checks; an unrelated nearby action
      // must never authorize a station. Stage actions originate in the hall.
      const actionId=detail.station==='ban_hang_cho'?'sell:'+detail.slotId:
        detail.station==='nghe_si'?detail.markId:detail.station==='chup_anh'?'photo':null;
      const samePlace=actual?.place===detail.place||detail.place==='nha_hat_stage'&&
        actual?.place==='nha_hat_lobby'&&actual.cell==='nhahat_khan_phong';
      if(!samePlace||!actionId||!actions.some(row=>row.id===actionId))return false;
      if(activeRunner&&!activeRunner.snapshot().result)return false;
      const rows=(await transport.offers()).jobs,offer=rows.find(row=>row.jobId===detail.station&&row.available);
      check();if(!offer||activeRunner&&!activeRunner.snapshot().result)return false;
      stationRoot?.remove();stationRoot=globalThis.document.createElement('section');
      stationRoot.style.cssText='position:fixed;inset:0;z-index:100;pointer-events:auto';globalThis.document.body.append(stationRoot);
      const run=runner(offer.jobId);try{await run.start(offer,{root:stationRoot});return true;}catch(error){stationRoot?.remove();throw error;}
    },
    dispose(){if(disposed)return;disposed=true;activeRunner?.dispose();for(const release of releases.splice(0).reverse())release();
      mounted.clear();listeners.clear();stationRoot?.remove();sessions.delete(game);},
  });
  const abort=()=>result.dispose();signal?.addEventListener('abort',abort,{once:true});
  releases.push(()=>signal?.removeEventListener('abort',abort));check();return result;
}
