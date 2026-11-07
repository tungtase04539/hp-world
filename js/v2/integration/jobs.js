import {createJobHost} from '../../shared/v2/jobs/host.js';
import {logLimits} from '../../shared/v2/jobs/score_util.js';
import {createRunner} from '../../jobs4/runner.js';
import {createV2Kit} from '../../ui/v2kit.js';
import {portPlugins,portJobContext} from '../../shared/v2/jobs/port/index.js';
import {createFoodCatalog} from '../../shared/v2/jobs/food/catalog.js';
import {createFoodPlugins} from '../../shared/v2/jobs/food/index.js';
import {createTransportPlugins} from '../../shared/v2/jobs/transport/index.js';
import {servicePlugins} from '../../shared/v2/jobs/service/index.js';
import {createSoloTransportPolicies} from '../solo/transport.js';
import {createSoloJobs4} from '../solo/jobs4.js';
import {createSoloTourPhoto} from '../solo/service_tour.js';
import {mountPortJob} from '../../jobs4/port/index.js';
import {mountShipLobby} from '../../jobs4/port/ship_lobby.js';
import {mountFoodJob} from '../../jobs4/food/index.js';
import {createFoodPresentation} from '../../jobs4/food/presentation.js';
import {mountTransportJob} from '../../jobs4/transport/index.js';
import {mountServiceJob} from '../../jobs4/service/index.js';
import {createWeatherSchedule,weatherScheduleOptions} from '../../weather.js';
import * as gameClock from '../../shared/v2/clock.js';
import {jobWeather} from '../../shared/v2/jobs/weather_ctx.js';
import {streetEventsAt} from '../../shared/v2/world/street.js';
import {zoneOf} from '../../shared/v2/world/objects.js';
import {FOOD_STAMPS} from '../../shared/v2/so.js';

const sessions=new WeakMap();
const noop=()=>{};
const fail=code=>{throw Error(code);};
const sync=value=>{
  if(typeof value?.then==='function'){Promise.resolve(value).catch(noop);fail('policy_async');}
  return value;
};
const need=value=>{if(!value||value.ok===false)throw Error(value?.code??'i1_jobs_content_required');return value;};
const unwrap=result=>{
  if(result?.ok===false)throw Object.assign(Error(result.error??result.code??'service_unavailable'),{status:result.status});
  return result?.data??result;
};
const profileOf=tier=>['T0','T1','T2','T3'][tier];

// All hooks run under the engine's SAME synchronous q. Guard first; producer
// offer keys win. Never let Object.assign swallow a producer's thenable.
function composePolicy(guard,extra,producer){
  const hooks=[guard,extra,producer].filter(Boolean),policy={};
  if(hooks.some(p=>p.offerContext))policy.offerContext=(q,input)=>{
    const facts={};
    for(const p of hooks)if(p.offerContext)Object.assign(facts,sync(p.offerContext(q,input)));
    return facts;
  };
  if(hooks.some(p=>p.accept))policy.accept=(q,input)=>{
    for(const p of hooks)if(p.accept)sync(p.accept(q,input));
  };
  return Object.freeze(policy);
}

async function loadInputs(options){
  const read=options.loadJson;
  if(typeof read!=='function')throw Error('i1_jobs_content_loader_required');
  const names=['jobs_transport','foods','recipes','jobs_food','jobs_food_talk','jobs_food_look','so/am_thuc'];
  const rows=await Promise.all(names.map(async name=>[name,need(await read(`content/v2/${name}.json`))]));
  return Object.fromEntries(rows);
}

function weatherSource(game,options,online){
  if(options.weatherOf)return options.weatherOf;
  let key,schedule;
  return at=>{
    // Same options as weatherfx.js:59,93; never current/rendered, force(),
    // URL time or the seekable dayNight.t. Solo reads the device wall clock.
    const display=game.dayNight?.mode??'pho';
    const clock=online?game.net?.weatherClock?.():undefined;
    const next=weatherScheduleOptions(online,display,clock,gameClock);
    const nextKey=JSON.stringify({...next,gameClock:undefined});
    if(key!==nextKey){schedule=createWeatherSchedule(next);key=nextKey;}
    return {kind:schedule.sample(at).state};
  };
}

/** One authority for the four ordinary families, sharing I1c's exact G20
 * store/wallet. Online constructs only a client host and uses authenticated
 * I1 HTTP ports. Opening a phone view never constructs another authority. */
export function createI1ClientJobs(game,options={}){
  if(!game||typeof game!=='object')return Promise.reject(TypeError('i1_jobs_game_required'));
  if(sessions.has(game))return sessions.get(game);
  const startup=(async()=>{
    const online=game.net?.online===true,solo=options.solo;
    const store=solo?.store,wallet=solo?.wallet,ports=options.ports;
    if(!online&&(!store||!wallet))throw Error('i1_jobs_shared_solo_required');
    if(online&&typeof ports?.request!=='function')throw Error('i1_jobs_http_required');
    const inputs=await loadInputs(options);
    const tables=Object.freeze({...options.content?.tables,...options.tables,
      foods:inputs.foods,recipes:inputs.recipes,jobs_food:inputs.jobs_food,jobs_transport:inputs.jobs_transport});
    if(!tables.jobs||!tables.economy||!tables.ranks||!tables.fleet||!tables.running)throw Error('i1_jobs_tables_required');
    const catalog=need(createFoodCatalog({foods:inputs.foods,recipes:inputs.recipes,shops:tables.shops,
      details:inputs.jobs_food,soFood:inputs['so/am_thuc']}));
    const food=need(createFoodPlugins({tables,catalog,tuning:{...inputs.jobs_food,talk:inputs.jobs_food_talk}}));
    const geometry=options.transportPorts??game.jobs4Ports?.transport??{};
    const transportPlugins=createTransportPlugins(inputs.jobs_transport,{jobs:tables.jobs,
      ...(geometry.potholeRadiusM===undefined?{}:{potholeRadiusM:geometry.potholeRadiusM}),
      ...(geometry.loadingDurationS===undefined?{}:{loadingDurationS:geometry.loadingDurationS}),
      ...(geometry.port?{port:geometry.port}:{})});
    const plugins=Object.freeze([...Object.values(portPlugins),...food,...transportPlugins,...servicePlugins]);
    const expected=tables.jobs.rows.filter(r=>['port','food','transport','service'].includes(r.group)&&r.id!=='ngu_dan_bien').map(r=>r.id).sort();
    if(JSON.stringify(plugins.map(p=>p.id).sort())!==JSON.stringify(expected))throw Error('i1_jobs_plugin_catalog_mismatch');
    const host=createJobHost({tables,plugins});
    const now=options.now??Date.now,rng=options.rng??Math.random,source=weatherSource(game,options,online);
    let disposed=false,operation=null,activeRunner=null;
    const lifetimes=new Set();
    const emitFact=(name,payload)=>{
      try{const pending=options.onEvent?.(name,payload);if(pending?.catch)pending.catch(error=>options.onError?.(error));}
      catch(error){options.onError?.(error);}
    };
    const hobbyActive=options.hobbyActive??(()=>game.kite?.active?.()===true||
      globalThis.document?.body?.classList?.contains('hobby-active')===true);
    const current=()=>!disposed&&!options.signal?.aborted&&(ports?.current?.()??true)&&!!game.net?.online===online;
    const check=()=>{if(!current())throw Error('i1_jobs_session_unavailable');};
    const unlocked=()=>{
      // G16's public DTO uses an entry map. Food cards need all three stamps
      // (so.js:59); a seen import is never an unlocked service card.
      const state=options.so?.state;
      return Object.values(state?.entries??{}).filter(e=>e.state==='confirmed'&&
        (e.page!=='am_thuc'||FOOD_STAMPS.every(k=>Number.isFinite(e.stamps?.[k])))).map(e=>e.id).sort();
    };
    const proseRows=new Map();
    if(options.so?.content)await Promise.all(options.so.content.catalog.rows.filter(r=>r.contentRef).map(async row=>{
      const authored=await options.so.content.authored(row);if(authored)proseRows.set(row.id,authored);
    }));
    const prose=options.prose??Object.freeze({get:id=>proseRows.get(id)});
    function snapshot(){
      check();const at=Math.floor(now()),base=sync(options.context?.()??{});
      const pos=sync(options.position?.()??base.position??game.pState?.pos);
      const position=pos&&Number.isFinite(pos.x)&&Number.isFinite(pos.z)?{x:pos.x,z:pos.z}:null;
      const mounted=game.pState?.mounted;
      const vehicle=base.vehicle??(mounted?.kind||mounted?.type?{kind:mounted.kind??mounted.type}:null);
      let weather;
      try{weather=jobWeather(sync(source(at)));}catch{weather=jobWeather(null);options.onWeatherFallback?.('error');}
      const zone=position&&zoneOf(tables,position.x,position.z);
      const events=typeof zone==='string'?streetEventsAt(tables,zone,at):[];
      const observed=sync(geometry.observe?.()??base.initialObservation);
      const observation=observed??(mounted&&[mounted.pos?.x,mounted.pos?.z,mounted.vel,mounted.heading].every(Number.isFinite)
        ?{atMs:0,x:mounted.pos.x,z:mounted.pos.z,v:mounted.vel,h:mounted.heading}:undefined);
      return {at,...portJobContext(tables,{...base,canPlay:base.canPlay??true,
        age:base.age??game.net?.ageBandOf?.()??'18+',position,vehicle,weather,
        streetEvents:Array.isArray(events)?events:[],now:at,nowMs:at,
        weatherState:weather.kind,soUnlocked:unlocked(),
        prose,
        ...(observation?{initialObservation:observation}:{}),
      })};
    }
    function within(fn){
      const previous=operation;operation=snapshot();
      try{return sync(fn(operation));}finally{operation=previous;}
    }
    const producer=online?{}:createSoloTransportPolicies({wallet,tables,fleetTables:tables,
      transportTable:inputs.jobs_transport,plugins:transportPlugins,...geometry,
      // WEATHER_SAME_VALUE (G5_INTEGRATION): closed over this synchronous
      // operation, shared with authority ctx; no account/global weather cache.
      weatherOf:()=>operation?.weather??jobWeather(null),onWeatherFallback:options.onWeatherFallback});
    const policies=Object.freeze(Object.fromEntries(plugins.map(p=>{
      const family=p.group??tables.jobs.rows.find(j=>j.id===p.id)?.group;
      const facts=family==='food'?{offerContext:()=>({weather:operation.weather.kind??undefined})}:
        family==='service'?{offerContext:()=>({now:operation.at,soUnlocked:unlocked()})}:undefined;
      return [p.id,composePolicy(options.workSlotPolicy,options.policies?.[p.id],producer[p.id]??facts)];
    })));
    const engine=online?null:createSoloJobs4({store,wallet,tables,plugins,policies,now,rng,flags:options.flags,onEvent:emitFact});
    const tour=online?null:createSoloTourPhoto({store,tables,now,rng,onEvent:emitFact,soUnlocked:unlocked});
    const accountCheck=account=>{if(account!=='solo')throw Error('account_changed');};
    const settlePending=result=>{
      // Use G20's one bridge and retry channel. Never mint another wage receipt.
      if(result?.finished===true)solo.bridge.sync();
      return result;
    };
    const adapter=online?null:Object.freeze({store,engine,
      offers(account='solo'){accountCheck(account);return within(ctx=>engine.offers(account,ctx));},
      accept(account,body){accountCheck(account);return within(ctx=>engine.accept(account,body,ctx));},
      finish(account,body){accountCheck(account);return within(ctx=>settlePending(engine.finish(account,body,ctx)));},
      state(account='solo'){accountCheck(account);return within(ctx=>{
        const state=engine.state(account,ctx);return Object.freeze({...state,active:state.tasks.find(t=>t.status==='accepted'&&t.expiresAt>ctx.at)??null});
      });},
    });
    let lastState=null;
    const remote=async(path,body)=>{
      check();const result=await ports.request({method:body===undefined?'GET':'POST',path,...(body===undefined?{}:{body})});
      check();return unwrap(result);
    };
    const transport=Object.freeze(online?{
      offers:async()=>{lastState=await remote('/v1/jobs4');return lastState;},
      accept:body=>remote('/v1/jobs4/accept',body),finish:body=>remote('/v1/jobs4/finish',body),
      group:Object.freeze(Object.fromEntries(['create','join','leave','start'].map(op=>[op,body=>remote('/v1/jobs4/group/'+op,body)]))),
    }:{
      offers:async()=>within(ctx=>({...engine.state('solo',ctx),jobs:engine.offers('solo',ctx)})),
      accept:async body=>adapter.accept('solo',body),finish:async body=>adapter.finish('solo',body),
    });
    const mixedRemote=(path,ops)=>Object.freeze(Object.fromEntries(ops.map(op=>[op,body=>op==='state'
      ?remote(path+'/state?'+new URLSearchParams(body)):remote(path+'/'+op,body)])));
    const mixed=Object.freeze({
      // G3's solo ship controller is enclosed in createSoloPortJobs4, which
      // also creates an engine. Await a standalone producer factory; do not
      // duplicate ship rules or create the prohibited second authority here.
      ship:online?mixedRemote('/v1/jobs4/port',['create','join','leave','start','action','submit','cancel','state']):null,
      tour:online?mixedRemote('/v1/jobs4/service/tour',['create','join','leave','start','submit','cancel','state']):Object.freeze({store,
        ...Object.fromEntries(['create','join','leave','start','submit','cancel','state'].map(op=>[op,async body=>within(ctx=>{
          const result=tour[op]('solo',body,ctx);solo.bridge.sync();return result;
        })])),
      }),
    });

    function runner(jobId,runnerOptions={}){
      check();if(!host.plugin(jobId))throw Error('jobs4_plugin_unavailable');
      const family=tables.jobs.rows.find(j=>j.id===jobId)?.group;
      const read=runnerOptions.clock?.nowMs?.bind(runnerOptions.clock)??runnerOptions.clock?.now?.bind(runnerOptions.clock)??
        (()=>globalThis.performance?.now?.()??now());
      let ui=null,presentation=null,origin=0,capture=null,lastClock=0,dead=false,closed=false,g2;
      const close=()=>{if(!closed){closed=true;runnerOptions.onClose?.();}};
      const clock={nowMs:()=>capture??(lastClock=read())};
      const finish=()=>g2.finish().catch(error=>{(runnerOptions.onError??options.onError)?.(error);return {error:error.message};});
      const cancel=()=>handle.dispose();
      const plugin={mount({root,task,offer,ctx,record,clock:elapsed}){
        origin=lastClock;
        if(!root)return null;
        const extra={...game.jobs4Ports,...options.mountPorts,...runnerOptions.mountPorts,...ctx.jobs4Ports};
        const kit=runnerOptions.kit??createV2Kit({doc:root.ownerDocument,tables,lang:ctx.lang??'vi',tier:game.tier});
        const emit=event=>{
          check();if(!Number.isFinite(event?.atMs))throw Error('i1_jobs_event_clock');
          capture=origin+event.atMs;
          try{if(!record(event))throw Error('i1_jobs_event_rejected');return true;}finally{capture=null;}
        };
        const common={...extra,enabled:true,root,jobId,task,tables,kit,tier:game.tier,profile:profileOf(game.tier),
          lang:ctx.lang??'vi',signal:options.signal,clock:{now:elapsed.nowMs,nowMs:elapsed.nowMs}};
        if(family==='port')ui=mountPortJob({...common,scene:extra.port?.scene??game.scene,
          camera:extra.port?.camera,input:extra.port?.input,
          host:{submit:{taskId:offer.taskId,reqId:65535},event:emit,onEvent:emit,result:finish,cancel}});
        if(family==='food'){
          presentation=need(createFoodPresentation({...common,scene:game.scene,camera:game.camera,renderer:game.renderer,
            look:inputs.jobs_food_look,clock:{now:elapsed.nowMs},
            onAction:intent=>root.dispatchEvent(new root.ownerDocument.defaultView.CustomEvent('food-action',{detail:intent}))}));
          try{ui=need(mountFoodJob(jobId,{...common,catalog,presentation,emit,onExit:cancel}));}
          catch(error){presentation.dispose();throw error;}
        }
        if(family==='transport')ui=mountTransportJob(root,{...common,...geometry,
          ...extra.transport,task,kit,lang:common.lang,clock:common.clock,table:inputs.jobs_transport,jobs:tables.jobs,
          emit,onComplete:finish,onLeave:cancel});
        if(family==='service')ui=need(mountServiceJob({...common,...extra.service,enabled:true,jobId,task,kit,
          hobbyActive:extra.hobbyActive??hobbyActive,
          runner:{record:emit,finish,cancel}}));
        if(!ui)throw Error('i1_jobs_mount_unavailable');
        return {dispose(){try{ui?.dispose?.();}finally{presentation?.dispose();}}};
      }};
      g2=createRunner({host,plugin,transport,clock,limits:logLimits(tables.jobs),onResult:result=>{
        if(result?.finished){lifetimes.delete(handle);if(activeRunner===handle)activeRunner=null;}
        (runnerOptions.onResult??options.onResult)?.(result);
        if(result?.finished)close();
      }});
      const handle=Object.freeze({
        async start(offer,opts={}){
          check();if(dead||activeRunner)throw Error('runner_busy');
          if(hobbyActive()===true)throw Error('hobby_active');
          closed=false;lifetimes.add(handle);activeRunner=handle;
          try{const result=await g2.start(offer,opts);check();return result;}
          catch(error){if(activeRunner===handle)activeRunner=null;handle.dispose();throw error;}
        },
        record:event=>{check();return !dead&&g2.record(event);},finish:async(...args)=>{check();return g2.finish(...args);},snapshot:g2.snapshot,
        update(...args){check();
          if(args.length)ui?.update?.(...args);
          else if(family==='food')ui?.update?.(g2.snapshot().elapsedMs);
          else ui?.update?.();
        },
        get mount(){return ui;},
        dispose(){if(dead)return;dead=true;try{g2.dispose();}finally{lifetimes.delete(handle);if(activeRunner===handle)activeRunner=null;close();}},
      });
      lifetimes.add(handle);return handle;
    }
    function mount(jobId,{offer,root,...rest}={}){
      if(jobId==='ca_tau'){
        check();if(!mixed.ship)throw Error('i1_jobs_solo_ship_producer_gap');
        const ui=mountShipLobby({...rest,enabled:true,root,transport:mixed.ship,accountId:ports.account,
          clock:{nowMs:now},kit:rest.kit??createV2Kit({doc:root.ownerDocument,tables,tier:game.tier,lang:rest.lang??'vi'})});
        lifetimes.add(ui);return ui;
      }
      const run=runner(jobId,rest),ready=run.start(offer,{root,ctx:rest.ctx??{}});
      ready.catch(()=>run.dispose());return Object.freeze({ready,runner:run,update:run.update,dispose:run.dispose});
    }
    let facade;
    function dispose(){
      if(disposed)return;disposed=true;options.signal?.removeEventListener('abort',dispose);
      for(const resource of [...lifetimes])try{resource.dispose();}catch{}lifetimes.clear();
      if(game.jobs4===facade)delete game.jobs4;
    }
    facade={store,wallet,engine,host,tables,plugins,policies,catalog,transport,adapter,tour,mixed,runner,mount,
      state:()=>online?lastState:adapter.state(),context:()=>snapshot(),
      update(){if(current())activeRunner?.update();},
      station:async detail=>{
        check();if(!['nghe_si','chup_anh','ban_hang_cho'].includes(detail?.station))throw Error('i1_jobs_station_invalid');
        const live=options.stationSnapshot?.();
        const expected=detail.station==='nghe_si'?{place:'nha_hat_stage',cell:'nhahat_khan_phong',action:detail.markId}:
          detail.station==='chup_anh'?{place:'nha_hat_lobby',cell:'nhahat_sanh',action:'photo'}:
          {place:'cho_sat_hall',cell:live?.cell,action:'sell:'+detail.slotId};
        // G23 actions() already checks the real cell/position/ownership and its
        // interaction radius (special/index.js:249-250). Event coordinates and
        // a fabricated mark alone never authorize launching a station.
        if(!live||detail.place!==expected.place||live.cell!==expected.cell||
          !options.stationActions?.().some(a=>a.id===expected.action)||
          !Number.isFinite(live.player?.x)||!Number.isFinite(live.player?.z))throw Error('i1_jobs_station_stale');
        const response=await transport.offers();check();
        const offer=response.jobs.find(row=>row.jobId===detail.station&&row.available);
        if(!offer)throw Error('i1_jobs_station_unavailable');
        // UI and position remain G23's live producer ports, never event-supplied
        // coordinates. Default host opens the same game jobs adapter.
        let root=options.stationRoot?.(),owned=false;
        if(!root){
          const doc=globalThis.document;if(!doc?.body)throw Error('i1_jobs_station_root_required');
          root=doc.createElement('section');root.setAttribute('aria-label',doc.documentElement?.lang==='en'?'Jobs':'Việc làm');
          Object.assign(root.style,{position:'fixed',inset:'0',zIndex:'1000',background:'var(--paper, #fff8ee)'});
          doc.body.append(root);owned=true;
        }
        try{return mount(detail.station,{root,offer,onClose:()=>{if(owned)root.remove();}});}
        catch(error){if(owned)root.remove();throw error;}
      },
      dispose,current,
    };
    facade.client=facade;Object.freeze(facade);check();
    if(!online){
      const registry=options.registry;
      if(!registry?.registerSolo||registry.registerSolo('jobs4',adapter)!==true)throw Error('i1_jobs_registry_unavailable');
    }
    options.signal?.addEventListener('abort',dispose,{once:true});
    check();game.jobs4=facade;return facade;
  })();
  sessions.set(game,startup);startup.catch(noop);return startup;
}
