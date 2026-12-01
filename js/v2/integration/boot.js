import {v2Binding,v2BindingEnabled,v2NpcAccount} from '../net_binding.js';
import {bindV2Ready} from '../registry.js';
import {on as onGameHook} from '../../gamehooks.js';
import {createI1ClientPorts,createI1Content} from './ports.js';
import {createI1Solo} from './solo.js';
import {createI1ClientJobs,prepareI1JobTables} from './jobs.js';
import {installI1Materials} from './materials.js';
import {createWorldClock} from '../world.js';
import {startI1World} from './world.js';
import {startSo} from '../so_boot.js';
import {loadV2Story} from '../story_content.js';
import {mountNeedsHud} from '../needs_hud.js';
import {installSpecialPlaces} from '../../interior/special/index.js';
import {openPhone,notify as notifyPhone} from '../../phone/registry.js';

const sessions=new WeakMap();
const noop=()=>{};
// Shared with the optional material installer. A function declaration keeps
// the additive boot/materials ESM cycle safe; neither calls it during import.
export function isI1V2Enabled(game){
  return v2BindingEnabled(game);
}

const sameBinding=(a,b)=>a.kind===b.kind&&a.account===b.account;
// NPC receipt leases follow the HUD until the device first joins. Keep that
// identity in the private generation key, without changing the public binding.
const generationKey=game=>{
  const binding=v2Binding(game);
  return {binding,npcAccount:binding.kind==='device'?v2NpcAccount(game):null};
};
const sameGeneration=(a,b)=>sameBinding(a.binding,b.binding)&&a.npcAccount===b.npcAccount;

/** Real enabled composition. The returned promise settles after ports/producers
 * are installed; dot3q alone owns startFirstHour and its interactive dialog. */
export function startI1Client(game,deps={}){
  if(!game||typeof game!=='object')return Promise.reject(Error('i1_input_missing:gameCtx'));
  if(!isI1V2Enabled(game))return Promise.resolve(Object.freeze({enabled:false,dispose:noop}));
  if(sessions.has(game))return sessions.get(game).ensure(true);
  const events=deps.eventTarget??globalThis.window,prior=Object.getOwnPropertyDescriptor(game,'npc80Options');
  const npc80Options=deps.npc80Options??{...game.npc80Options};game.npc80Options=npc80Options;
  let binding,pending,cancel,disposed=false,failed=false,generation=0,offFrame=noop;
  const releases=[];
  const stop=(pageTeardown=false)=>{
    if(disposed)return;disposed=true;cancel?.();if(pageTeardown)game.npc80?.dispose?.();offFrame();
    for(const release of releases.splice(0).reverse())release();
    if(deps.restoreNpc80Options)deps.restoreNpc80Options();
    else if(game.npc80Options===npc80Options){if(prior)Object.defineProperty(game,'npc80Options',prior);else delete game.npc80Options;}
  };
  function ensure(retry=false){
    if(disposed)return Promise.reject(Error('i1_session_unavailable:disposed'));
    const next=generationKey(game);
    if(!pending||!sameGeneration(binding,next)||retry&&failed){
      const token=++generation;cancel?.(Object.assign(Error('v2_generation_rebind'),{code:'v2_rebind'}));
      if(pending)deps.registry?.resetSolo?.();
      binding=next;failed=false;game.npc80Options=npc80Options;delete npc80Options.store;delete npc80Options.http;
      pending=createGeneration(game,{...deps,npc80Options},binding,{
        cancel:fn=>{cancel=fn;},dispose:()=>{if(token===generation)stop();},
        current:()=>{if(!disposed&&!sameGeneration(binding,generationKey(game)))ensure().catch(noop);return !disposed&&token===generation;},
      }).then(value=>{if(token!==generation||!sameGeneration(binding,generationKey(game)))return ensure();return value;},error=>{
        if(token!==generation||!sameGeneration(binding,generationKey(game)))return ensure();failed=true;throw error;
      });
      pending.catch(noop);
    }
    if(!game.net||game.net.mode==='solo'||game.net.online===true)offFrame();
    return pending;
  }
  sessions.set(game,{ensure});
  bindV2Ready(game,()=>ensure(true));
  const listen=(name,fn)=>{events?.addEventListener?.(name,fn);releases.push(()=>events?.removeEventListener?.(name,fn));};
  listen('pagehide',()=>stop(true));listen('hp-game-teardown',()=>stop(true));
  listen('storage',()=>{ensure().catch(noop);});
  releases.push(game.net?.social?.on?.('enabled',()=>{ensure().catch(noop);})??noop);
  // The title screen can settle without a social event (Solo/unreachable).
  // Stop polling after that first decision; later changes use social/readiness.
  if(game.net&&game.net.mode!=='solo'&&game.net.online!==true)offFrame=onGameHook('frame',()=>{ensure().catch(noop);});
  return ensure();
}

function createGeneration(game,deps,key,lifetime){
  const startup=(async()=>{
    const controller=new AbortController(),releases=[],events=deps.eventTarget??globalThis.window;
    const {binding}=key,online=binding.kind==='server',account=binding.account;
    const sameIdentity=()=>sameGeneration(key,generationKey(game));
    let disposed=false,warned=false,solo,ports,hud,world,special,so,jobs,interval,refreshing=false;
    let allowProducers,rejectProducers;
    const producerReady=new Promise((resolve,reject)=>{allowProducers=resolve;rejectProducers=reject;});
    producerReady.catch(noop);
    const content=createI1Content({fetch:deps.fetch,signal:controller.signal});
    const check=()=>{if(disposed||controller.signal.aborted||!sameIdentity())throw Error('i1_session_unavailable:account_changed_or_disposed');};
    const own=(key,value)=>{
      const prior=Object.getOwnPropertyDescriptor(game,key);game[key]=value;
      releases.push(()=>{if(game[key]===value){if(prior)Object.defineProperty(game,key,prior);else delete game[key];}});
      return value;
    };
    function dispose(reason){
      if(disposed)return;disposed=true;controller.abort(reason);rejectProducers(Error('i1_session_unavailable'));
      if(interval!==undefined)(deps.clearInterval??clearInterval)(interval);
      for(const producer of [jobs,so,special,world,hud])try{producer?.dispose();}catch{/* release remaining owners */}
      // NPC80 owns the first-render pool, including story slots. Hand its
      // backend to the next generation; only the page lifetime destroys it.
      try{solo?.dispose();}catch{/* storage failure cannot keep listeners alive */}
      ports?.dispose();for(const release of releases.splice(0).reverse())try{release();}catch{}
    }
    lifetime.cancel(dispose);
    const listen=(target,name,fn)=>{target?.addEventListener?.(name,fn);releases.push(()=>target?.removeEventListener?.(name,fn));};
    try{
      for(const [name,valid]of [['scene',game.scene?.isScene],['camera',game.camera?.isCamera],['renderer',game.renderer],
        ['pState.pos',game.pState?.pos],['surfaceY',typeof game.surfaceY==='function'],['tier',Number.isInteger(game.tier)]]){
        if(!valid)throw Error(`i1_input_missing:game.${name}`);
      }
      const registry=deps.registry;
      if(!registry?.registerSolo)throw Error('i1_input_missing:registry');
      const npcOptions=deps.npc80Options??own('npc80Options',{...game.npc80Options});
      const fetchForGeneration=async(input,options)=>{
        try{await producerReady;check();return await content.response(input,options);}
        catch(error){
          if(npcOptions.fetch!==fetchForGeneration&&!options?.signal?.aborted)return npcOptions.fetch(input,options);
          throw error;
        }
      };
      npcOptions.fetch=fetchForGeneration;
      const loadNpcContent=async()=>{
        try{
          await producerReady;check();
          const {npc,tables}=await content.preflight();
          const events=await content.json('content/v2/events.json');
          return {npc,tables:{events,world_v2:tables.world_v2}};
        }
        catch(error){
          if(npcOptions.loadNpcContent!==loadNpcContent)return npcOptions.loadNpcContent();
          throw error;
        }
      };
      npcOptions.loadNpcContent=loadNpcContent;
      // Cache the producer's live content promise before dot3q can load it.
      // Its public fetchJson seam waits for complete validation and one store.
      if(game.quest3Content)loadV2Story({content:game.quest3Content,fetchJson:async path=>{
        try{await producerReady;check();return await content.json(path);}
        catch(error){
          if(npcOptions.fetch!==fetchForGeneration)return (await npcOptions.fetch(path)).json();
          throw error;
        }
      }}).catch(noop);
      const prepared=await content.preflight();check();
      const jobTables=await prepareI1JobTables(prepared.tables,content,prepared.soContent);check();
      try{
        releases.push((await installI1Materials(game,{signal:controller.signal,warn:deps.warn})).dispose);
      }catch(error){
        check();
        if(/^i1_(?:materials_)?session_unavailable\b/.test(error?.message??''))throw error;
        try{(deps.warn??console.warn)('[v2] materials unavailable',error);}catch{/* optional diagnostics */}
      }
      check();
      const now=deps.now??createWorldClock(game);
      ports=createI1ClientPorts(game,{...deps.ports,fetch:deps.fetch,signal:controller.signal});check();
      if(!online){solo=await createI1Solo({game,registry,tables:prepared.tables,now,storage:deps.storage,eventTarget:events,current:()=>!disposed&&sameIdentity()});check();npcOptions.store=solo.store;}
      else npcOptions.http=ports;
      void game.npc80?.rebind?.();
      own('soOptions',{...game.soOptions,registry,http:ports,content:prepared.soContent,signal:controller.signal,
        ...(solo?{store:solo.store}:{}),now,identity:ports.identity,eventTarget:events,
        ...(deps.storage===undefined?{}:{storage:deps.storage})});
      allowProducers();
      so=startSo(game);await so.ready;check();
      if(solo){const {createSoloGoals}=await import('../solo/goals.js'),{installSoloRoadmap}=await import('../../phone/rep.js');check();own('goals',createSoloGoals({store:solo.store,readFacts:()=>game.v2Origin?.facts?.(),soState:()=>so.state,jobs:prepared.tables.jobs.rows,current:()=>!disposed&&sameIdentity()}));releases.push(installSoloRoadmap(game));}
      // Photo4 is lazy on the default path. Only enabled I1 sessions prepare
      // its existing openPhoto instance, without displaying a second camera.
      const {createPhotoJobHost}=await import('../../jobs4/service/photo_host.js');check();
      let latestJobClock=null;
      const sourceJobClock=deps.jobs?.clock??(()=>performance.now());
      const sampleJobClock=()=>{
        const value=sourceJobClock();
        latestJobClock={value,utc:now()};return value;
      };
      const photoHost=createPhotoJobHost(game,{serviceMount:deps.jobs?.serviceMount,signal:controller.signal,
        current:()=>!disposed&&sameIdentity(),sampleClock:sampleJobClock,latestClock:()=>latestJobClock});
      releases.push(photoHost.dispose);own('photoJobHost',photoHost);
      await photoHost.ready;check();
      jobs=await createI1ClientJobs(game,{...deps.jobs,prepared:jobTables,solo,ports,so,now,signal:controller.signal,
        clock:sampleJobClock,serviceMount:photoHost.serviceMount,
        station:()=>special?.snapshot,stationActions:()=>special?.actions()??[]});check();
      own('jobs4',jobs);
      if(solo){const registered=registry.registerSolo('jobs4',jobs.solo);if(registered!==true)throw Error('i1_solo_registration:jobs4:'+registered.code);}
      const stationListeners=new Set();
      stationListeners.add(detail=>{void jobs.station(detail).catch(()=>{
        try{(deps.warn??console.warn)('[v2] job station unavailable');}catch{/* diagnostics must not escape the event listener */}
      });});
      listen(events,'hp3d:v2:station',event=>{if(!disposed)for(const callback of stationListeners)try{callback(event.detail);}catch{}});
      const uiState=()=>({minigame:game.ui?.isAnyModalOpen?.()??false,dialogue:game.ui?.isDialogueOpen?.()??false,
        currentJob:game.jobs4?.state?.()?.active??null});
      const worldOptions={content:prepared,solo,ports,now,signal:controller.signal,uiState,
        notify:notifyPhone,
        ...(deps.installVehicles?{installVehicles:deps.installVehicles}:{})};
      world=await(deps.startWorld??startI1World)(game,worldOptions);check();
      const lots=state=>Object.fromEntries((state?.places??state?.data?.places??[]).map(row=>[row.id,{...row,
        tempClosed:row.temporaryClosed===true,
        holder:row.holder==='solo'||row.holder===account?'me':row.holder?'other':null}]));
      const shopState=solo?solo.adapters.shop4.state():await ports.request({path:'/v1/shop4'});check();
      special=(deps.installSpecial??installSpecialPlaces)(game,{enabled:true,lotStates:lots(shopState),shopsTable:prepared.tables.shops,
        eventsTable:prepared.tables.events,eventSeed:prepared.tables.world_v2.streetSeed,now,openPhone});
      if(solo)releases.push(solo.adapters.shop4.subscribe(state=>{if(!disposed)special?.setLotStates(lots(state));}));
      hud=(deps.mountNeeds??mountNeedsHud)({tables:prepared.tables,enabled:true,viewerId:account??'solo',tier:game.tier,lite:game.tier<=1,
        solo:solo?.adapters.needs,language:globalThis.document?.documentElement?.lang??'vi',
        ...(deps.storage===undefined?{}:{storage:deps.storage})});
      // Reserve the space below the existing objective, whose position differs
      // on PC/touch. This runs on the existing refresh and resize, never a frame.
      const placeNeeds=()=>{
        if(!hud?.element?.style)return;
        const objective=globalThis.document?.getElementById('hud-objective');
        const rect=objective?.getBoundingClientRect();
        hud.element.style.top=rect?.height?`${Math.max(112,rect.bottom+8)}px`:'';
      };
      listen(events,'resize',placeNeeds);placeNeeds();
      async function refresh(){
        if(disposed)return;
        if(!sameIdentity()||!ports.current()){lifetime.current();return;}
        world.sample?.();
        jobs.sample();
        placeNeeds();
        if(solo){hud?.refresh();return;}
        if(refreshing)return;refreshing=true;
        try{const result=await ports.needs();if(!disposed&&sameIdentity()&&result.ok)hud?.update(result.data);}
        finally{refreshing=false;}
      }
      interval=(deps.setInterval??setInterval)(()=>{void refresh().catch(noop);},1000);
      await refresh();check();
      const client=Object.freeze({enabled:true,solo,ports,world,so,special,hud,jobs,content:prepared,signal:controller.signal,
        binding,generation:Symbol('i1-generation'),current:()=>lifetime.current()&&!disposed&&sameIdentity(),dispose:lifetime.dispose,
        subscribeStations(fn){stationListeners.add(fn);return ()=>stationListeners.delete(fn);},
        updateShopState(state){if(!disposed)special?.setLotStates(lots(state));},
      });
      releases.push(()=>stationListeners.clear());own('i1Client',client);return client;
    }catch(error){
      dispose();if(!warned){warned=true;(deps.warn??console.warn)('[v2] unavailable');}
      throw error;
    }
  })();
  startup.catch(noop);return startup;
}
