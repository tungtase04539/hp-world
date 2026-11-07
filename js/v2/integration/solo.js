import {initSolo} from '../solo/index.js';
import {createSoloHome,createSoloHomeCostSource} from '../solo/home.js';
import {createSoloFleet} from '../solo/fleet.js';
import {createSoloShop4} from '../solo/shop4.js';
import {createSoloPassive} from '../solo/passive.js';
import {createSoloNeeds} from '../solo/needs.js';
import {createSoloWorld} from '../solo/world.js';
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
  if(instances.has(game))return instances.get(game);
  const pending=(async()=>{
    let disposed=false;
    const shared=await initSolo({tables,now,storage,registry});
    if(!shared.ok)throw Error(`i1_solo_unavailable:${shared.code}`);
    const {store,wallet,bridge}=shared,adapters={wallet:registry.solo('wallet')};
    function register(name,adapter){
      const result=registry.registerSolo(name,adapter);
      if(result!==true)throw Error(`i1_solo_registration:${name}:${result.code}`);
      // G0 freezes a facade copy. Retain precisely what every view receives.
      return adapters[name]=registry.solo(name);
    }
    const current=()=>!disposed&&(options.current?.()??true);
    const checkedWallet={balance:wallet.balance,credit(amount,key){
      const result=wallet.credit(key,amount,'till_collect');
      if(result?.then||result?.ok!==true)throw Error(result?.code??'solo_credit_failed');
      return result;
    }};
    const passive=register('passive',createSoloPassive({store,tables,now,wallet:checkedWallet}));
    const home=register('home',createSoloHome({store,wallet,tables,now,storage}));
    const fleet=register('fleet',createSoloFleet({store,wallet,tables,now,transportLevel,passive}));
    const position=options.position??(()=>{
      const p=game.pState?.pos;
      return p?{x:p.x,z:p.z,at:now(),room:game.interior?.snapshot?.location,
        sidewalk:game.shop4Geometry?.sidewalk?.(p.x,p.z)===true}:null;
    });
    const shopListeners=new Set();
    const shop=createSoloShop4({store,wallet,tables,now,passive,position,
      frontDoors:()=>game.shop4Geometry?.frontDoors?.()??[],hotspots:()=>game.shop4Geometry?.hotspots?.()??tables.places?.cartHotspots??[],
      capSources:[fleet.capSource],weather:()=>game.weather?.current?.state??'clear'});
    const publish=state=>{for(const fn of shopListeners)try{fn(state);}catch{}};
    const command=body=>{
      if(!current())return unavailable();
      const result=shop.command(body);if(result.ok)publish(result.state);return result;
    };
    register('shop4',{...shop,state(){if(!current())return unavailable();const result=shop.state();publish(result);return result;},
      command,transact:command,subscribe(fn){shopListeners.add(fn);return ()=>shopListeners.delete(fn);}});
    const observation=needsObservation(game,now,options.eventTarget??globalThis.window);
    const needs=register('needs',createSoloNeeds({store,wallet,tables,now,context:()=>({
      online:current(),bench:game.pState?.sit===true,...observation.sample(),
      ...(options.needsContext?.()??{}),
    })}));
    const releaseHome=needs.registerSource('home',createSoloHomeCostSource({tables}));
    register('npc',{store,current,state:()=>game.npc80?.snapshot?.()??null,
      subscribe:fn=>game.npc80?.subscribe?.(fn)??(()=>{}),refresh:()=>game.npc80?.refresh?.()});
    // Delegate to dot3q's existing authority/save and picker. No second origin
    // engine, tutorial wallet or standalone Sổ save is constructed here.
    register('origin',{store,current,state:()=>game.v2Origin?.state?.()??null,
      choose:(...args)=>current()?game.v2Origin?.choose?.(...args)??unavailable():unavailable(),
      facts:()=>game.v2Origin?.facts?.()??null,originBonus:id=>game.v2Origin?.originBonus?.(id)??false});
    const fuel=body=>{
      if(!current())return unavailable();
      const vehicle=game.pState?.mounted,vehicleId=vehicle?.vehicleId??vehicle?.fleetVehicleId??vehicle?.id;
      if(!vehicle||vehicle.type!==body.vehicleClass||!/^vehicle\.[1-9][0-9]{0,8}$/.test(vehicleId??''))return {ok:false,code:'vehicle_not_owned'};
      return fleet.transact({action:'fuel',vehicleId,km:body.km,requestId:body.requestId});
    };
    const emit=(name,body)=>{
      if(current()&&name==='v2.legacy.life.drink')needs.consume({kind:'drink',id:body.itemId,key:'world:'+body.requestId});
    };
    register('world',{store,wallet,...createSoloWorld({tables,store,wallet,nowMs:now,
      player:{pos:()=>game.pState?.pos,vehicleClass:()=>game.pState?.mounted?.type},fuel,emit})});
    const result=Object.freeze({store,wallet,bridge,adapters:Object.freeze(adapters),fuel,emit,current,
      status:shared.status,dispose(){if(disposed)return;observation.dispose();needs.close();releaseHome();shopListeners.clear();disposed=true;
        if(shared.attached){attachSoloFunds(null);attachSoloLifeWallet(null);}
      }});
    return result;
  })();
  instances.set(game,pending);return pending;
}
