// G2/G3/G4/G5/G6 own tasks and scoring; I1b composes their existing ports.
import fs from 'node:fs';
import {randomInt} from 'node:crypto';
import {portPlugins,portJobContext} from '../../../../../js/shared/v2/jobs/port/index.js';
import {createFoodCatalog} from '../../../../../js/shared/v2/jobs/food/catalog.js';
import {createFoodPlugins} from '../../../../../js/shared/v2/jobs/food/index.js';
import {createFoodCounterAdapter} from '../../../../../js/shared/v2/jobs/food/counter.js';
import {createFoodAuthority} from '../../../../../js/shared/v2/jobs/food/authority.js';
import {servicePlugins} from '../../../../../js/shared/v2/jobs/service/index.js';
import {createTransportServer} from '../../jobs4/transport.js';
import {createI1JobWeather} from './weather.js';
import {createI1Collection} from './collection.js';

const apps=new WeakMap();
export function createI1JobComposition(app,{transportPorts={},transportTable}={}){
  if(apps.has(app))return apps.get(app);
  const promise=compose(app,{transportPorts,transportTable});apps.set(app,promise);return promise;
}
async function compose(app,options){
  const cache=new Map(),read=name=>{
    if(!cache.has(name))cache.set(name,JSON.parse(fs.readFileSync(new URL(`../../../../../content/v2/${name}.json`,import.meta.url),'utf8')));
    return cache.get(name);
  };
  const tables=Object.fromEntries(['economy','ranks','jobs','events','shops','foods','recipes','fleet','transit_geo','world_v2','jobs_food'].map(n=>[n,read(n)]));
  const tuning={...tables.jobs_food,talk:read('jobs_food_talk')};
  const catalog=createFoodCatalog({...tables,details:tuning,soFood:read('so/am_thuc')});
  if(catalog?.ok===false)throw Error(catalog.code);
  const food=createFoodPlugins({tables,catalog,tuning});
  if(!Array.isArray(food))throw Error(food?.code??'i1_food_plugins');
  const counter=createFoodCounterAdapter({tables,catalog,plugins:food});
  const now=()=>Math.floor(app.nowMs?.()??Date.now()),get=n=>app.has(n)?app.get(n):null;
  const weather=await createI1JobWeather({now,tables,displayMode:'pho'});
  const collection=createI1Collection(app),transportTable=options.transportTable??read('jobs_transport');
  // Missing physical radius/crane ports remain fail-closed in G5. No guessed
  // geometry, stationary observation or replacement route is supplied here.
  const transport=createTransportServer({...options.transportPorts,tables,transportTable,fleetTables:{...tables,running:read('fleet_running')},
    weatherOf:at=>weather.weatherOf(at),onWeatherFallback:code=>app.log?.warn?.('i1_job_weather_fallback',{code})});
  const plugins=Object.freeze([...Object.values(portPlugins),...food,...transport.plugins,...servicePlugins]);
  const ids=plugins.map(p=>p.id).sort(),ordinary=tables.jobs.rows.filter(r=>!r.seaGated&&!['ca_tau','tour_photo'].includes(r.id)).map(r=>r.id).sort();
  if(new Set(ids).size!==ids.length||JSON.stringify(ids)!==JSON.stringify(ordinary))throw Error('i1_job_catalog');
  const policies=Object.freeze(Object.fromEntries(plugins.map(plugin=>{
    const producer=transport.policies[plugin.id];
    return [plugin.id,Object.freeze({
      async offerContext(q,input){
        const talent=get('talentV2');
        if(!talent?.params)throw Object.assign(Error('service_unavailable'),{status:503});
        // api/talents.js:83 forwards the target object to G19 talentParams;
        // passing its jobId string silently yields the empty parameter set.
        const params=await talent.params(q,input.account,{jobId:input.jobId});
        let extra={};
        if(plugin.group==='port')extra=portJobContext(tables);
        // G4 consumes a schedule-state string (or an omitted value), while
        // rank/pay and G5 retain the full W in the identity context.
        if(plugin.group==='food')extra.weather=weather.weatherOf(input.at).kind??undefined;
        if(plugin.group==='service'){
          const service=get('jobs4Service');
          if(!service)throw Object.assign(Error('service_unavailable'),{status:503});
          const {weather:W,state}=weather.snapshot(input.at);
          extra={...await service.serviceCtx(q,input.account),now:input.at,weatherState:W.kind};
          // G6's catch model consumes G1's existing wind value, never a new
          // wind wage threshold. G2 pay still consumes the same W key/rain.
          if(plugin.id==='ngu_dan_song')extra.weather=state?{...W,state:W.kind,wind:state.wind}:W;
        }
        if(producer?.offerContext)extra={...extra,...await producer.offerContext(q,input)};
        return {talent:params,...extra};
      },
      async accept(q,input){
        // G19 bridge.js:29-30 / migration192: account lock already held by G2.
        // Settled/expired slots do not exclude work. This read precedes every
        // producer hook, including the G5 taxi rental ledger in the SAME q.
        if(await q.one(`SELECT 1 FROM game.talent_work_slots WHERE account_id=$1
          AND settled_source IS NULL AND to_ms>$2 LIMIT 1`,[input.account,input.acceptedAt]))
          throw Object.assign(Error('active_session'),{status:409});
        if(producer?.accept)await producer.accept(q,input);
      },
    })];
  })));
  // G12 has not published food find/taste evidence ports. Never fabricate a
  // verified proof. Explicit trusted producer ports can be installed by owner.
  const proofs={find:(tx,id,input)=>get('foodProofs')?.find?.(tx,id,input)??null,
    taste:(tx,id,input)=>get('foodProofs')?.taste?.(tx,id,input)??null,
    teacherNear:(tx,id,npc)=>get('foodProofs')?.teacherNear?.(tx,id,npc)??false};
  const rawAuthority=createFoodAuthority({tables,catalog,plugins:food,transaction:collection.transaction,proofs,now,rng:()=>randomInt(0x100000000)/0x100000000});
  const foodAuthority=Object.freeze(Object.fromEntries(['confirm','startLesson','finishLesson'].map(method=>[method,async(...args)=>{
    const result=await rawAuthority[method](...args);const {emits:_discarded,...view}=result;return view;
  }])));
  let previousAuthority,installedAuthority,disposed=false;
  const composition=Object.freeze({tables,plugins,policies,catalog,counter,collection,weather,transportTable,foodAuthority,
    context:weather.context,
    async link(){
      if(installedAuthority)return;
      previousAuthority=get('quest3Authority');
      if(!previousAuthority?.context || typeof app.replace!=='function') return;
      installedAuthority=Object.freeze({...previousAuthority,async context(id,...args){
        const ctx=await previousAuthority.context(id,...args);if(!ctx)return ctx;
        const s=get('sessions')?.byAccount?.get(id),e=s?.entity,at=now();
        const observation=s?.state==='active'&&!s.v?.pending&&Number.isFinite(s.lastAcceptT)&&at>=s.lastAcceptT&&at-s.lastAcceptT<=2500&&
          [e?.x,e?.z,e?.spd,e?.yaw].every(Number.isFinite)?{atMs:0,x:e.x,z:e.z,v:e.spd,h:e.yaw}:null;
        return {...ctx,...weather.context(id,ctx),initialObservation:observation};
      }});
      app.replace('quest3Authority',installedAuthority);
      await get('rep')?.refresh?.();
    },
    dispose(){if(disposed)return;disposed=true;weather.dispose();
      if(installedAuthority&&get('quest3Authority')===installedAuthority)app.replace('quest3Authority',previousAuthority);
    },
  });
  app.onStop?.(composition.dispose);
  return composition;
}
