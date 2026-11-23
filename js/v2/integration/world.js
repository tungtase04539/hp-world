import {createWorldBootstrap} from '../world.js';
import {createVehicleState} from '../vehicle_state.js';
import {registerFuelTank} from '../world_objects.js';
import {mountFuelChip} from '../../jobs4/transport/fuel_chip.js';
import {installTransportVehicles} from '../vehicle_kit.js';
import {acquireVehicleTemplate} from '../../vehicles.js';
import {on} from '../../gamehooks.js';
import {purchaseEligibility,zoneOf} from '../../shared/v2/world/objects.js';

const installations=new WeakMap();
const worldPortBindings=new WeakMap();
const fail=code=>({ok:false,code});
const fuelTanks=[];
const attempt=(errors,release)=>{try{release();}catch(error){errors.push(error);}};

/** G15 low-tier concrete/metal/soft/glass use the identical aSurface shader.
 * Sign/emit can also share: the sign's black emissive colour keeps it unlit.
 * Keep their material ownership/uniforms; share only the compiled program.
 * childadded covers streamed cells before rendering, without another frame hook.
 */
export function shareI1StreetPrograms(meshes,tier){
  if(tier>1)return meshes;
  const share=object=>{
    const material=object?.material;
    if(material&&/^g15-surface-(concrete|metal|soft|glass)$/.test(material.customProgramCacheKey())&&
      !material.transparent&&!material.map){
      material.customProgramCacheKey=()=> 'g15-surface-opaque';
      material.needsUpdate=true;
    }
    if(material&&/^g15-surface-(sign|emit)$/.test(material.customProgramCacheKey())&&material.map){
      if(material.customProgramCacheKey()==='g15-surface-sign'){
        material.emissiveMap=material.map;
        const compile=material.onBeforeCompile;
        material.onBeforeCompile=shader=>{
          compile(shader);
          shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vColor.rgb;');
        };
      }
      material.customProgramCacheKey=()=> 'g15-surface-atlas';
      material.needsUpdate=true;
    }
  };
  meshes.root.traverse(share);
  const added=event=>share(event.child);
  meshes.root.addEventListener('childadded',added);
  return {...meshes,dispose(){meshes.root.removeEventListener('childadded',added);meshes.dispose();}};
}

/** Adapt the actual safe-spawn API. This port deliberately exposes approved
 * spawning only; arbitrary requested poses never reach the private engine. */
export function installI1Vehicles(game){
  const api=game.vehicleApi;
  if(typeof api?.spawnApproved!=='function')throw Error('i1_input_missing:game.vehicleApi.spawnApproved');
  if(typeof api.remove!=='function')throw Error('i1_input_missing:game.vehicleApi.remove');
  if(typeof game.dismountNow!=='function')throw Error('i1_input_missing:game.dismountNow');
  let entry=installations.get(api);
  if(!entry){
    const profile=({0:'T0',1:'T1',2:'T2',3:'T3'})[game.tier];
    if(!profile)throw Error('i1_input_missing:game.tier');
    const kit=installTransportVehicles({acquireVehicleTemplate,profile,spawn:kind=>api.spawnApproved(kind)});
    entry={kit,profile,consumers:new Set()};installations.set(api,entry);
  }
  const owned=new Set(),consumer={},shared=entry.kit;
  let dead=false,released=false;
  entry.consumers.add(consumer);
  function release(){
    if(released)return;released=true;
    entry.consumers.delete(consumer);
    if(!entry.consumers.size){
      try{shared.release();}
      finally{if(installations.get(api)===entry)installations.delete(api);}
    }
  }
  function removeOwned(v,errors){
    attempt(errors,()=>shared.observe(v,{}));
    attempt(errors,()=>{if(v.mounted)game.dismountNow();});
    attempt(errors,()=>shared.detachTrailer(v));
    // The engine owns geometry and instance-buffer disposal.
    attempt(errors,()=>api.remove(v));
  }
  function spawn(...args){
    if(dead||released)throw Error('I1 vehicle installation released');
    const v=shared.spawn(...args);
    if(v&&dead){
      // scene.add may synchronously tear down this owner before spawn returns.
      const error=Error('I1 vehicle installation released'),errors=[];
      removeOwned(v,errors);
      if(errors.length)throw new AggregateError([error,...errors],'I1 vehicle installation released during spawn',{cause:error});
      throw error;
    }
    if(v)owned.add(v);return v;
  }
  const observe=(v,options)=>!dead&&shared.observe(v,options);
  // Each acquisition owns its vehicles and registration reference. Exposing a
  // scoped kit also prevents kit.release()/spawn() from bypassing that lifetime.
  const kit=Object.freeze({...shared,spawn,observe,release});
  const port=Object.freeze({kit,profile:entry.profile,
    spawnApproved(kind,options={}){
      const p=game.pState.pos,v=kit.spawn(kind,p.x,p.z,game.pState.yaw??0,options);
      if(v){v.transport.previous={x:v.pos.x,z:v.pos.z,heading:v.heading};owned.add(v);}
      return v;
    },
    observe,
    dispose(){
      if(dead)return;dead=true;
      const errors=[];
      for(const v of owned)removeOwned(v,errors);
      owned.clear();
      attempt(errors,release);
      if(errors.length)throw new AggregateError(errors,'I1 vehicle teardown failed');
    },
  });
  return port;
}

/** G15 contract ports plus G5e's one authoritative fuel path. No integration
 * frame listener: the host samples running observations at most once/second. */
export async function startI1World(game,{content,solo,ports,now,signal,uiState,notify,view,
  installVehicles=installI1Vehicles,document:doc=globalThis.document,loadModules,loadCandles=()=>import('../candle_decor.js')}={}){
  const {tables,icons}=content,releases=[],cleanupErrors=[];let dead=false,world,vehicle,chip,chipHost,kit;
  const current=()=>!dead&&!signal?.aborted&&ports.current();
  const buy=(kind,body)=>current()?(solo?solo.adapters.world.buy(kind,body):ports.worldBuy(kind,body)):Promise.resolve(fail('session_unavailable'));
  const exact=Object.freeze({buy,solo:solo?Object.freeze({store:solo.store,wallet:solo.wallet}):null,
    fuel:solo?.fuel,emit:solo?.emit,uiState,notify,view:view??Object.freeze({})});
  if(!current())throw Error('i1_session_unavailable');
  const old=Object.getOwnPropertyDescriptor(game,'worldV2Ports');game.worldV2Ports=exact;
  const binding={old,dead:false};worldPortBindings.set(exact,binding);
  const restore=()=>{
    binding.dead=true;
    if(game.worldV2Ports!==exact)return;
    let prior=old;
    while(worldPortBindings.get(prior?.value)?.dead)prior=worldPortBindings.get(prior.value).old;
    if(prior)Object.defineProperty(game,'worldV2Ports',prior);else delete game.worldV2Ports;
  };
  function dispose(){
    if(dead)return;dead=true;
    attempt(cleanupErrors,()=>signal?.removeEventListener('abort',abort));
    for(const release of releases.splice(0).reverse())attempt(cleanupErrors,release);
    if(cleanupErrors.length)throw new AggregateError([...cleanupErrors],'I1 world teardown failed');
  }
  // Abort listeners cannot throw into EventTarget. Keep the errors for a
  // pending startup rejection, and report them after every disposer ran.
  const abort=()=>{try{dispose();}catch(error){console.warn('[I1] dispose_failed',error);}};
  const own=release=>{if(dead)attempt(cleanupErrors,release);else releases.push(release);};
  own(restore);
  try{
    signal?.addEventListener('abort',abort,{once:true});
    kit=installVehicles(game);
    own(()=>kit?.dispose());
    if(!current())throw Error('i1_session_unavailable');
    // R2: identical wrapper to world.js:188-189, with the factory's public
    // deps.loadTables seam bound to I1's validated session cache (world.js:138).
    // deps.loadModules substitutes only the solo factory to retain ONE G15
    // adapter. All graphics, hook and map modules remain the actual producers.
    const bootstrap=createWorldBootstrap({loadTables:async()=>tables,loadIcons:async()=>icons,clock:()=>now,
      loadModules:loadModules??(async()=>{
        const modules=await Promise.all([import('../world_objects.js'),import('../street_events.js'),import('../world_meshes.js'),
          import('../solo/world.js'),import('../../gamehooks.js'),import('../../map2/index.js'),import('../../phone/registry.js')]);
        const meshModule=modules[2];
        modules[2]={...meshModule,startWorldMeshes:(ctx,host)=>shareI1StreetPrograms(meshModule.startWorldMeshes(ctx,host,{batchLowTier:true}),ctx.tier)};
        if(solo)modules[3]={createSoloWorld:()=>solo.adapters.world};
        return modules;
      })});
    const startWorldV2=gameCtx=>bootstrap(gameCtx);
    world=await startWorldV2(game);
    let restoreStreetNews=()=>{};
    own(()=>{try{restoreStreetNews();}finally{world?.dispose();}});
    if(!current())throw Error('i1_session_unavailable');
    if(world.enabled&&typeof world.events?.active==='function'){
      const {streetNewsRows}=await import('../../phone/street_news.js');
      if(!current())throw Error('i1_session_unavailable');
      const oldNews=Object.getOwnPropertyDescriptor(game,'v2StreetNews');
      const streetNews=Object.freeze({version:1,
        rows(limit){
          try{
            if(!current())return [];
            const nowMs=world.ctx.nowMs(),position=world.ctx.player.pos();
            const playerZone=zoneOf(world.ctx.tables,position.x,position.z);
            const language=(doc??globalThis.document)?.documentElement?.lang==='en'?'en':'vi';
            const zoneName=id=>{
              const name=world.ctx.tables.transit_geo.zones.find(zone=>zone.id===id)?.name;
              return typeof name==='string'?name:name?.[language]??name?.vi??id;
            };
            return streetNewsRows(world.events.active(),{playerZone,zoneName,nowMs,limit});
          }catch{return [];}
        },
        directions(position){try{return current()?world.ctx.map.setDestination(position):[];}catch{return [];}}
      });
      const getNews=()=>streetNews,newsBinding={old:oldNews,dead:false};
      // Read-only descriptors use getter identity for the same lifetime chain
      // as worldV2Ports, so overlapping sessions cannot revive a dead owner.
      worldPortBindings.set(getNews,newsBinding);
      restoreStreetNews=()=>{
        newsBinding.dead=true;
        if(game.v2StreetNews!==streetNews)return;
        let prior=oldNews;
        while(worldPortBindings.get(prior?.get)?.dead)prior=worldPortBindings.get(prior.get).old;
        if(prior)Object.defineProperty(game,'v2StreetNews',prior);else delete game.v2StreetNews;
      };
      Object.defineProperty(game,'v2StreetNews',{configurable:true,enumerable:true,get:getNews});
    }
    if(world.enabled&&typeof world.events?.active==='function'&&typeof game.scene?.add==='function'){
      const {startCandleDecor}=await loadCandles();
      if(!current())throw Error('i1_session_unavailable');
      const candles=startCandleDecor(world.ctx,game,{active:()=>world.events.active(),hooks:{on},alive:current});
      own(()=>candles.dispose());
    }
    const backend={transact:body=>current()?(solo?solo.adapters.fleet.transact(body):ports.fleet(body)):fail('session_unavailable'),
      refill:body=>{
        const snap=vehicle.snapshot(),selected=snap?.authoritative,p=game.pState?.pos;
        if(!selected||selected.id!==body.vehicleId||!p)return fail('no_vehicle');
        const stations=tables.objects.positions.filter(row=>row.kind==='fuel').sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z));
        const station=stations.find(row=>purchaseEligibility(tables,{kind:'fuel',objectId:row.id,vehicleClass:selected.kind,km:body.km,reqId:body.requestId},
          {x:p.x,z:p.z,vehicleClass:game.pState.mounted?.type},now()).ok);
        if(!station)return fail('fuel_station_unavailable');
        // Preserve the full G9 DTO here. G15's generic normalizeWorldBuy strips
        // vehicle/use/fuel fields, so its presentation DTO cannot reconcile G5e.
        return exact.buy('fuel',{objectId:station.id,vehicleClass:selected.kind,km:body.km,reqId:body.requestId});
      }};
    vehicle=createVehicleState({backend,tables,clock:now,
      state:solo?solo.adapters.fleet.state():undefined,onChange:snapshot=>{
        if(!current())return;
        if(chipHost)chipHost.hidden=!snapshot;
        if(snapshot)chip?.update(snapshot);
      }});
    own(()=>vehicle.dispose());
    if(!current())throw Error('i1_session_unavailable');
    const tank=vehicle.fuelTank;
    fuelTanks.push(tank);
    own(()=>{
      const index=fuelTanks.indexOf(tank),active=fuelTanks.at(-1)===tank;
      if(index>=0)fuelTanks.splice(index,1);
      if(active)registerFuelTank(fuelTanks.at(-1)??null);
    });
    registerFuelTank(tank);
    if(doc?.createElement&&doc.body){
      chipHost=doc.createElement('div');own(()=>chipHost.remove());
      chipHost.className='v2-fuel-host';chipHost.hidden=true;doc.body.appendChild(chipHost);
      chip=mountFuelChip(chipHost,{onRefill:()=>vehicle.fuelTank.refill(vehicle.fuelTank.missingKm()),onRepair:()=>vehicle.repair()});
      own(()=>chip.dispose());
    }
    async function mount(v){
      if(!current())return;
      if(!v){void vehicle.dismount();return;}
      const state=solo?solo.adapters.fleet.state():await ports.fleet();
      if(!current())return;
      if(state?.ok===false)return;
      vehicle.reconcile(state);
      vehicle.select(v,{vehicleId:v.vehicleId??v.fleetVehicleId??v.id});
    }
    own(on('mount',v=>{void mount(v).catch(()=>{});}));
    await mount(game.pState?.mounted);
    const transit=await world.ready;
    if(!current())throw Error('i1_session_unavailable');
    if(transit?.available===false)throw Error(`i1_input_missing:${transit.code}`);
    return Object.freeze({world,vehicle,vehicles:kit,ports:exact,
      sample(){if(current()&&game.pState?.mounted)void Promise.resolve(vehicle.update({position:game.pState.mounted.pos??game.pState.pos,atMs:now(),driving:true})).catch(()=>{});},dispose});
  }catch(error){
    try{dispose();}catch{/* collected only after all releases have run */}
    if(cleanupErrors.length)throw new AggregateError([error,...cleanupErrors],'I1 world initialization failed',{cause:error});
    throw error;
  }
}
