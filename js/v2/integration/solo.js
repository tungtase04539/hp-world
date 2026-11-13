import {v2Online,v2NpcAccount} from '../net_binding.js';
import {initSolo} from '../solo/index.js';
import {createSoloHome,createSoloHomeCostSource} from '../solo/home.js';
import {createSoloFleet} from '../solo/fleet.js';
import {createSoloShop4} from '../solo/shop4.js';
import {createSoloPassive} from '../solo/passive.js';
import {createSoloNeeds} from '../solo/needs.js';
import {createSoloWorld} from '../solo/world.js';
import {createSoloNpcIdentity} from '../solo/npc_identity.js';
import {createLotDemand} from '../../shared/v2/world/shop_demand.js';
import {attachSoloFunds} from '../../interior/solo-shop.js';
import {attachSoloLifeWallet} from '../../life_solo.js';

// These are adapter names, not phone app ids (house -> home, contacts -> npc).
// G16's startSo registers 'so' itself in the same registry. I1f adds jobs later.
export const I1_SOLO_FEATURES=Object.freeze(['wallet','home','fleet','shop4','passive','needs','npc','origin','world']);
const instances=new WeakMap();
const unavailable=()=>({ok:false,code:'session_unavailable'});

// Sampled by needs.state() from boot's existing 1 Hz refresh. Copy coordinates:
// main mutates the same Vector3 and publishes neither speed nor input time.
function needsObservation(game,now,events){
  let previous=null,speed=0,lastActiveMs=now();
  const input=()=>{lastActiveMs=now();};
  const types=['keydown','keyup','pointerdown','pointermove','wheel'];
  for(const type of types)events?.addEventListener?.(type,input,{passive:true});
  return {
    sample(){
      const at=now(),p=game.pState?.pos;
      if(!p||![p.x,p.z,at].every(Number.isFinite)){previous=null;speed=0;}
      else if(!previous||at<previous.at){previous={x:p.x,z:p.z,at};speed=0;}
      else if(at>previous.at){
        const distance=Math.hypot(p.x-previous.x,p.z-previous.z);
        speed=game.pState?.mounted?0:distance*1000/(at-previous.at);
        if(distance>0)lastActiveMs=at;
        previous={x:p.x,z:p.z,at};
      }
      return {speed,lastActiveMs};
    },
    dispose(){for(const type of types)events?.removeEventListener?.(type,input);},
  };
}

export function createI1Solo(options={}){
  const {registry,game=registry,tables,now=Date.now,storage,transportLevel=()=>{
    const ranks=game.v2Origin?.facts?.().ranks??{};
    return tables.jobs.rows.some(row=>row.group==='transport'&&ranks[row.id]==='chu')?10:0;
  }}=options;
  if(!registry?.registerSolo||!game||typeof game!=='object')throw TypeError('i1_solo_registry_required');
  if(registry.enabled?.()!==true||v2Online(game))return Promise.resolve(Object.freeze({enabled:false,dispose(){}}));
  const cached=instances.get(game);
  if(cached?.current())return cached.pending;
  const identity=createSoloNpcIdentity(game),accountId=identity?.accountId;
  const entry={};
  const pending=(async()=>{
    let disposed=false,shared,geometryLease,observation,needs,releaseHome;
    const shopListeners=new Set();
    function dispose(){
      if(disposed)return;disposed=true;options.signal?.removeEventListener('abort',dispose);
      for(const release of [()=>observation?.dispose(),()=>{
        if(registry.enabled?.()===true&&!options.signal?.aborted&&options.current?.()!==false&&identity?.current())needs?.close();
      },()=>releaseHome?.(),()=>geometryLease?.release()])try{release();}catch{}
      shopListeners.clear();if(instances.get(game)===entry)instances.delete(game);
      if(shared?.attached){attachSoloFunds(null);attachSoloLifeWallet(null);}
    }
    const current=()=>{
      if(!disposed&&(registry.enabled?.()!==true||options.signal?.aborted||options.current?.()===false||identity?.current()!==true))dispose();
      return !disposed;
    };
    entry.current=current;
    const check=()=>{if(!current())throw Error('i1_solo_session_unavailable');};
    options.signal?.addEventListener('abort',dispose,{once:true});
    try{
    check();
    // The off branch above never loads D7/map/building data or acquires hooks.
    const {acquireShopGeometry,shopGeometryPositionPorts}=await import('../shop_geometry.js');check();
    geometryLease=acquireShopGeometry(game,{enabled:true,current,signal:options.signal});
    const geometry=geometryLease.ports;
    const explicit=options.position?shopGeometryPositionPorts(options.position):null;
    shared=registry.solo('shop4')?.soloShared??await initSolo({tables,now,storage,registry});check();
    if(!shared.ok)throw Error(`i1_solo_unavailable:${shared.code}`);
    const {store,wallet,bridge}=shared,adapters={};
    function register(name,adapter){
      check();
      const result=registry.registerSolo(name,adapter);
      if(result!==true)throw Error(`i1_solo_registration:${name}:${result.code}`);
      // G0 freezes a facade copy. Retain precisely what every view receives.
      return adapters[name]=registry.solo(name);
    }
    adapters.wallet=registry.solo('wallet')??register('wallet',{store,wallet});
    const checkedWallet={balance:wallet.balance,credit(amount,key){
      const result=wallet.credit(key,amount,'till_collect');
      if(result?.then||result?.ok!==true)throw Error(result?.code??'solo_credit_failed');
      return result;
    }};
    const passive=adapters.passive=registry.solo('passive')??register('passive',createSoloPassive({store,tables,now,wallet:checkedWallet}));
    const home=register('home',createSoloHome({store,wallet,tables,now,storage}));
    const fleet=register('fleet',createSoloFleet({store,wallet,tables,now,transportLevel,passive}));
    // G8 samples command time before requesting position. A wall clock read
    // later in that synchronous command would look like future evidence.
    let commandAt;
    const shopNow=()=>commandAt??now();
    const position=explicit?.position??(()=>{
      const p=game.pState?.pos;
      return geometry.position(()=>p?{x:p.x,z:p.z,at:shopNow(),room:game.interior?.snapshot?.location,
        sidewalk:game.shop4Geometry?.sidewalk?.(p.x,p.z)===true}:null);
    });
    const existingShop=registry.solo('shop4');
    if(existingShop&&existingShop.store!==store)throw Error('i1_solo_shop_store_mismatch');
    const shop=existingShop??createSoloShop4({store,wallet,tables,now:shopNow,passive,position,
      frontDoors:explicit?.frontDoors??geometry.frontDoors,hotspots:explicit?.hotspots??geometry.hotspots,
      capSources:[fleet.capSource],weather:()=>game.weather?.current?.state??'clear',demand:createLotDemand(tables)});
    const publish=state=>{for(const fn of shopListeners)try{fn(state);}catch{}};
    const command=body=>{
      if(!current())return unavailable();
      const previous=commandAt;commandAt=now();
      try{const result=shop.command(body);if(result.ok)publish(result.state);return result;}
      finally{commandAt=previous;}
    };
    if(existingShop)adapters.shop4=existingShop;else register('shop4',{...shop,state(){if(!current())return unavailable();const result=shop.state();publish(result);return result;},
      command,transact:command,subscribe(fn){shopListeners.add(fn);return ()=>shopListeners.delete(fn);}});
    observation=needsObservation(game,now,options.eventTarget??globalThis.window);
    needs=register('needs',createSoloNeeds({store,wallet,tables,now,context:()=>({
      online:current(),bench:game.pState?.sit===true,weather:game.weather?.current ?? null,...observation.sample(),
      ...(options.needsContext?.()??{}),
    })}));
    releaseHome=needs.registerSource('home',createSoloHomeCostSource({tables}));
    register('npc',{store,accountId,current,state:()=>current()?game.npc80?.snapshot?.()??null:null,
      subscribe:fn=>current()?game.npc80?.subscribe?.(state=>{if(current())fn(state);})??(()=>{}):()=>{},
      refresh:()=>current()?game.npc80?.refresh?.():undefined});
    // Delegate to dot3q's existing authority/save and picker. No second origin
    // engine, tutorial wallet or standalone Sổ save is constructed here.
    const origin=()=>game.v2Origin?.current?.()===false?null:game.v2Origin;
    register('origin',{store,current,state:()=>origin()?.state?.()??{available:false,origin:null,reason:'device_origin_not_ready'},
      choose:(...args)=>current()?origin()?.choose?.(...args)??unavailable():unavailable(),
      facts:()=>origin()?.facts?.()??null,originBonus:id=>origin()?.originBonus?.(id)??false});
    const fuel=body=>{
      if(!current())return unavailable();
      const vehicle=game.pState?.mounted,vehicleId=vehicle?.vehicleId??vehicle?.fleetVehicleId??vehicle?.id;
      if(!vehicle||vehicle.type!==body.vehicleClass||!/^vehicle\.[1-9][0-9]{0,8}$/.test(vehicleId??''))return {ok:false,code:'vehicle_not_owned'};
      return fleet.transact({action:'fuel',vehicleId,km:body.km,requestId:body.requestId});
    };
    const emit=(name,body)=>{
      if(current()&&name==='v2.legacy.life.drink')needs.consume({kind:'drink',id:body.itemId,key:'world:'+body.requestId});
    };
    register('world',{store,wallet,...createSoloWorld({tables,store,wallet,nowMs:now,npcAccount:()=>v2NpcAccount(game),
      player:{pos:()=>game.pState?.pos,vehicleClass:()=>game.pState?.mounted?.type},fuel,emit})});
    check();
    const result=Object.freeze({store,wallet,bridge,adapters:Object.freeze(adapters),fuel,emit,current,
      status:shared.status,dispose});
    return result;
    }catch(error){dispose();throw error;}
  })();
  entry.pending=pending;instances.set(game,entry);pending.catch(()=>{if(instances.get(game)===entry)instances.delete(game);});return pending;
}
