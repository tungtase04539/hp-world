import {createWorldBootstrap} from '../world.js';
import {createVehicleState} from '../vehicle_state.js';
import {registerFuelTank} from '../world_objects.js';
import {mountFuelChip} from '../../jobs4/transport/fuel_chip.js';
import {installTransportVehicles} from '../vehicle_kit.js';
import {registerVehicleTemplate} from '../../vehicles.js';
import {on} from '../../gamehooks.js';
import {purchaseEligibility} from '../../shared/v2/world/objects.js';

const installations=new WeakMap();
const fail=code=>({ok:false,code});
let activeFuelTank=null;

/** Adapt the actual safe-spawn API. This port deliberately exposes approved
 * spawning only; arbitrary requested poses never reach the private engine. */
export function installI1Vehicles(game){
  const api=game.vehicleApi;
  if(typeof api?.spawnApproved!=='function')throw Error('i1_input_missing:game.vehicleApi.spawnApproved');
  if(typeof api.remove!=='function')throw Error('i1_input_missing:game.vehicleApi.remove');
  if(typeof game.dismountNow!=='function')throw Error('i1_input_missing:game.dismountNow');
  if(installations.has(api))return installations.get(api);
  const owned=new Set(),profile=({0:'T0',1:'T1',2:'T2',3:'T3'})[game.tier];
  if(!profile)throw Error('i1_input_missing:game.tier');
  const kit=installTransportVehicles({registerVehicleTemplate,profile,spawn:kind=>api.spawnApproved(kind)});
  const port=Object.freeze({kit,profile,
    spawnApproved(kind,options={}){
      const p=game.pState.pos,v=kit.spawn(kind,p.x,p.z,game.pState.yaw??0,options);
      if(v){v.transport.previous={x:v.pos.x,z:v.pos.z,heading:v.heading};owned.add(v);}
      return v;
    },
    observe:kit.observe,
    dispose(){
      for(const v of owned){
        kit.observe(v,{});
        if(v.mounted)game.dismountNow();
        kit.detachTrailer(v);
        // vehicles.remove owns economyGeometryOwned disposal, including the
        // G5b instance-buffer release registered on that geometry.
        if(!v.mounted)api.remove(v);
      }
      owned.clear();
    },
  });
  installations.set(api,port);return port;
}

/** G15 contract ports plus G5e's one authoritative fuel path. No integration
 * frame listener: the host samples running observations at most once/second. */
export async function startI1World(game,{content,solo,ports,now,signal,uiState,notify,view,
  installVehicles=installI1Vehicles,document:doc=globalThis.document,loadModules}={}){
  const {tables,icons}=content,releases=[];let dead=false,world,vehicle,chip,chipHost,kit;
  const current=()=>!dead&&!signal?.aborted&&ports.current();
  const buy=(kind,body)=>current()?(solo?solo.adapters.world.buy(kind,body):ports.worldBuy(kind,body)):Promise.resolve(fail('session_unavailable'));
  const exact=Object.freeze({buy,solo:solo?Object.freeze({store:solo.store,wallet:solo.wallet}):null,
    fuel:solo?.fuel,emit:solo?.emit,uiState,notify,view:view??Object.freeze({})});
  const old=Object.getOwnPropertyDescriptor(game,'worldV2Ports');game.worldV2Ports=exact;
  const restore=()=>{if(game.worldV2Ports===exact){if(old)Object.defineProperty(game,'worldV2Ports',old);else delete game.worldV2Ports;}};
  function dispose(){
    if(dead)return;dead=true;signal?.removeEventListener('abort',dispose);
    world?.dispose();vehicle?.dispose();chip?.dispose();chipHost?.remove();
    for(const release of releases.splice(0).reverse())try{release();}catch{/* finish releasing other producers */}
    kit?.dispose();restore();
  }
  signal?.addEventListener('abort',dispose,{once:true});
  try{
    kit=installVehicles(game);
    // R2: identical wrapper to world.js:188-189, with the factory's public
    // deps.loadTables seam bound to I1's validated session cache (world.js:138).
    // deps.loadModules substitutes only the solo factory to retain ONE G15
    // adapter. All graphics, hook and map modules remain the actual producers.
    const bootstrap=createWorldBootstrap({loadTables:async()=>tables,loadIcons:async()=>icons,clock:()=>now,
      loadModules:loadModules??(async()=>{
        const modules=await Promise.all([import('../world_objects.js'),import('../street_events.js'),import('../world_meshes.js'),
          import('../solo/world.js'),import('../../gamehooks.js'),import('../../map2/index.js'),import('../../phone/registry.js')]);
        if(solo)modules[3]={createSoloWorld:()=>solo.adapters.world};
        return modules;
      })});
    const startWorldV2=gameCtx=>bootstrap(gameCtx);
    world=await startWorldV2(game);
    if(!current()){world.dispose();throw Error('i1_session_unavailable');}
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
    activeFuelTank=vehicle.fuelTank;registerFuelTank(activeFuelTank);
    releases.push(()=>{if(activeFuelTank===vehicle.fuelTank){activeFuelTank=null;registerFuelTank(null);}});
    if(doc?.createElement&&doc.body){
      chipHost=doc.createElement('div');chipHost.className='v2-fuel-host';chipHost.hidden=true;doc.body.appendChild(chipHost);
      chip=mountFuelChip(chipHost,{onRefill:()=>vehicle.fuelTank.refill(vehicle.fuelTank.missingKm()),onRepair:()=>vehicle.repair()});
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
    releases.push(on('mount',v=>{void mount(v).catch(()=>{});}));
    await mount(game.pState?.mounted);
    const transit=await world.ready;
    if(!current())throw Error('i1_session_unavailable');
    if(transit?.available===false)throw Error(`i1_input_missing:${transit.code}`);
    return Object.freeze({world,vehicle,vehicles:kit,ports:exact,
      sample(){if(current()&&game.pState?.mounted)void Promise.resolve(vehicle.update({position:game.pState.mounted.pos??game.pState.pos,atMs:now(),driving:true})).catch(()=>{});},dispose});
  }catch(error){dispose();throw error;}
}
