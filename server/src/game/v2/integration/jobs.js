import fs from 'node:fs';
import {AsyncLocalStorage} from 'node:async_hooks';
import {portPlugins,portJobContext} from '../../../../../js/shared/v2/jobs/port/index.js';
import {servicePlugins} from '../../../../../js/shared/v2/jobs/service/index.js';
import {createTransportServer} from '../../jobs4/transport.js';
import {zoneOf} from '../../../../../js/shared/v2/world/objects.js';
import {streetEventsAt,streetModifiers} from '../../../../../js/shared/v2/world/street.js';
import {createI1JobWeather} from './weather.js';
import {createI1FoodPorts} from './providers.js';
import {readVenues} from '../venues.js';
import {readDeviceKey} from './device_key.js';

const read=name=>JSON.parse(fs.readFileSync(new URL('../../../../../content/v2/'+name+'.json',import.meta.url),'utf8'));
const fail=code=>{throw Object.assign(Error(code),{status:409});};

// G19 exposes only params, not a batch API. Read its eight raw input sets in
// one statement, through the caller's q. G19 still owns snapshot/param rules.
// Match only its published read statements; unfamiliar SQL uses q unchanged.
// Keep time-dependent rows raw: each G19 call applies its OWN day/season/ms
// arguments (including future-row exclusion), with no rounded or frozen clock.
const talentSets=['talent_accounts','talent_nodes','talent_unlocks','talent_daily',
  'talent_respecs','talent_rank_floors','talent_activity_intervals','v2_talent_free_respec'];
const talentSql='SELECT '+talentSets.map((name,i)=>`COALESCE((SELECT jsonb_agg(to_jsonb(t)${
  i===1?' ORDER BY node_id':i===2?' ORDER BY milestone_id':''}) FROM
  (SELECT * FROM game.${name} WHERE account_id=$1${i===4?' ORDER BY applied_at DESC LIMIT 1':
    i===6?" AND category='group_bonus' AND group_bonus_xp>0 AND completed_at>$2":''}) t),'[]'::jsonb) AS ${name}`).join(',\n');
const talentReads=new Map([
  ['SELECT * FROM game.talent_accounts WHERE account_id=$1',s=>s.talent_accounts],
  ['SELECT node_id FROM game.talent_nodes WHERE account_id=$1 ORDER BY node_id',s=>
    s.talent_nodes.map(({node_id})=>({node_id}))],
  ['SELECT milestone_id FROM game.talent_unlocks WHERE account_id=$1 ORDER BY milestone_id',s=>
    s.talent_unlocks.map(({milestone_id})=>({milestone_id}))],
  ['SELECT * FROM game.talent_daily WHERE account_id=$1 AND vn_day=$2',(s,p)=>s.talent_daily.filter(r=>r.vn_day===p[1])],
  ['SELECT applied_at FROM game.talent_respecs WHERE account_id=$1 ORDER BY applied_at DESC LIMIT 1',s=>
    s.talent_respecs.map(({applied_at})=>({applied_at}))],
  ['SELECT * FROM game.talent_rank_floors WHERE account_id=$1 AND season_id=$2',(s,p)=>s.talent_rank_floors.filter(r=>r.season_id===p[1])],
  ["SELECT segments,completed_at FROM game.talent_activity_intervals WHERE account_id=$1 AND category='group_bonus' AND group_bonus_xp>0 AND completed_at>$2 AND completed_at<=$3 ORDER BY completed_at DESC LIMIT 1",(s,p)=>
    s.talent_activity_intervals.filter(r=>r.completed_at>p[1]&&r.completed_at<=p[2]).sort((a,b)=>b.completed_at-a.completed_at).slice(0,1)
      .map(({segments,completed_at})=>({segments,completed_at}))],
  ['SELECT used_at FROM game.v2_talent_free_respec WHERE account_id=$1',s=>s.v2_talent_free_respec.map(({used_at})=>({used_at}))],
]);
function talentReader(q,account){
  // Created before G19 samples now(). Its later 15s bonus windows are subsets
  // of this read; do not scan the account's entire co-play award history.
  const since=Date.now()-15000;let pending;
  const load=()=>pending??=q.one(talentSql,[account,since]);
  const call=async(kind,sql,params)=>{
    const select=talentReads.get(sql);
    if(!select||params?.[0]!==account)return q[kind](sql,params);
    const rows=structuredClone(select(await load(),params));
    return kind==='one'?(rows[0]??null):{rows,rowCount:rows.length};
  };
  return {...q,one:(...args)=>call('one',...args),query:(...args)=>call('query',...args)};
}
export async function createI1JobComposition(app,options={}){
  const get=name=>app.has(name)?app.get(name):null,now=()=>Math.floor(app.nowMs?.()??Date.now());
  const food=options.food??createI1FoodPorts(app),tables={...food.tables,...options.tables};
  for(const name of ['fleet','jobs_transport','transit_geo','world_v2','events'])tables[name]??=read(name);
  const weather=options.weather??await createI1JobWeather({onFallback:code=>app.log?.warn?.('i1 job weather fallback',{code})});
  const scope=new AsyncLocalStorage();
  const offerState=(q,account)=>{
    const request=scope.getStore();if(!request)return null;
    let accounts=request.offers.get(q);if(!accounts)request.offers.set(q,accounts=new Map());
    let state=accounts.get(account);
    if(!state)accounts.set(account,state={q:talentReader(q,account),params:new Map()});
    return state;
  };
  // One immutable schedule snapshot per HTTP operation, including group members.
  // G2 projects policy input; no account/global weather cache can survive a request.
  const snapshot=at=>{const request=scope.getStore();return request?(request.snapshot??=weather.snapshot(at)):weather.snapshot(at);};
  const weatherOf=at=>snapshot(at).weather;
  const transport=createTransportServer({tables,transportTable:tables.jobs_transport,fleetTables:tables,
    ...options.transportPorts,weatherOf,onWeatherFallback:options.onWeatherFallback});
  const port=Object.values(portPlugins).map(p=>Object.freeze({...p,
    makeTask:(seed,rank,ctx)=>p.makeTask(seed,rank,portJobContext(tables,ctx))}));
  // G4's published context accepts a string. Derive it from the same W used
  // by G2 modifiers; humid must retain the existing food 'heat' vocabulary.
  const foodPlugins=food.plugins.map(p=>Object.freeze({...p,
    makeTask:(seed,rank,ctx)=>p.makeTask(seed,rank,{...ctx,weather:ctx.weather?.key??ctx.weather?.kind??'clear'})}));
  // G6 consumes schedule state/wind; retain W for rank and pass the SAME sample's
  // fields to its scorer. I1 introduces no wind threshold or weather clock.
  const services=servicePlugins.map(p=>Object.freeze({...p,makeTask:(seed,rank,ctx)=>{
    const {i1Schedule,...rest}=ctx;
    return p.makeTask(seed,rank,{...rest,nowMs:ctx.nowMs??ctx.now,
      weather:{...ctx.weather,state:ctx.weather?.kind??'clear',wind:i1Schedule?.wind??0}});
  }}));
  const plugins=Object.freeze([...port,...foodPlugins,...transport.plugins,...services]);
  const eligible=tables.jobs.rows.filter(r=>!r.seaGated).map(r=>r.id).sort();
  if(plugins.map(p=>p.id).sort().join('|')!==eligible.join('|'))throw Error('i1_plugin_catalog');
  const policies=Object.freeze(Object.fromEntries(plugins.map(plugin=>[plugin.id,Object.freeze({
    async offerContext(q,input){
      const talent=get('talentV2');if(!talent)fail('i1_talent_unavailable');
      // api/talents.js:83 forwards the actual G19 {jobId} target signature.
      const state=offerState(q,input.account),params=()=>talent.params(state?.q??q,input.account,{jobId:input.jobId});
      if(state&&!state.params.has(input.jobId))state.params.set(input.jobId,params());
      const first={talent:await (state?state.params.get(input.jobId):params())};
      const extra=await transport.policies[plugin.id]?.offerContext?.(q,input)??{};
      const sampled=snapshot(input.at);
      if(plugin.group==='service'){
        const service=get('jobs4Service');if(!service)fail('i1_service_unavailable');
        Object.assign(extra,await service.serviceCtx(q,input.account),{now:input.at,nowMs:input.at,i1Schedule:{wind:sampled.state?.wind??0}});
      }
      if(plugin.group==='transport'){
        const s=get('sessions')?.byAccount?.get(input.account),e=s?.entity,at=now();
        if(s?.state==='active'&&!s.v?.pending&&Number.isFinite(s.lastAcceptT)&&at>=s.lastAcceptT&&at-s.lastAcceptT<=2500&&
            [e?.x,e?.z,e?.spd,e?.yaw].every(Number.isFinite))extra.initialObservation={atMs:0,x:e.x,z:e.z,v:e.spd,h:e.yaw};
      }
      return {...first,weather:sampled.weather,...extra};
    },
    async accept(q,input){
      // G19's published workSlots has no read-only guard. Migration192 documents
      // this exclusion table; the G2 account lock is already held on both paths.
      if(await q.one('SELECT 1 FROM game.talent_work_slots WHERE account_id=$1 AND settled_source IS NULL AND to_ms>$2',
        [input.account,input.acceptedAt]))fail('work_slot_conflict');
      await transport.policies[plugin.id]?.accept?.(q,input);
    },
  })])));
  const events=(position,at)=>{
    const zone=zoneOf(tables,position?.x,position?.z);if(typeof zone!=='string')return [];
    const result=streetEventsAt(tables,zone,at);if(!Array.isArray(result))throw Error('i1_street_events');return result;
  };
  const context=Object.assign(async(_account,ctx)=>({weather:weatherOf(now()),streetEvents:events(ctx.position,now())}),{
    // api/jobs4 uses this optional lifetime wrapper; its authority result still
    // has exactly the two documented keys and cannot replace position or age.
    run:work=>scope.run({offers:new WeakMap()},work),
  });
  const mixedContexts=new WeakMap(),mixedPlaytime=new WeakMap(),mixedWeather=new WeakMap();
  const session=id=>get('social')?.sessionOf(id)??get('sessions')?.byAccount?.get(id);
  const deviceReads=new WeakMap();
  const pending=s=>{
    if(!deviceReads.has(s))deviceReads.set(s,Promise.resolve().then(async()=>{
      if(s.deviceId!==undefined)return;
      let key=null;
      try{key=await readDeviceKey(app.db,s.accountId);}
      catch{try{app.log?.warn?.('i1_device_key_read_failed');}catch{}}
      s.deviceId=key;
    }));
    return deviceReads.get(s);
  };
  // READY announces a Session once. Takeover/RESUME reuse both its key and
  // pending read; a reader before READY can start that same read itself.
  const offDeviceJoin=app.bus?.on?.('player:join',({session:s}={})=>{
    if(s&&s.deviceId===undefined)void pending(s);
  });
  if(offDeviceJoin)app.onStop(offDeviceJoin);
  const prime=()=>{
    for(const s of get('sessions')?.byAccount?.values()??[]){
      if(s.state==='active'&&s.deviceId===undefined)void pending(s);
    }
  };
  // During registration I1's host services remain lazy until start. A late
  // composition on an already-started app must catch up immediately instead.
  if(app.stop===null&&app.bus?.once)app.onStop(app.bus.once('start',prime));
  else prime();
  const mixed={tables,weatherOf,authority:{
    async context(id){
      const s=session(id),ctx=await get('quest3Authority')?.context(id);
      if(!s||session(id)!==s)return null;
      mixedContexts.set(s,ctx);return ctx;
    },
    async contextInTx(q,id){
      const s=session(id),ctx=s&&mixedContexts.get(s);
      if(s?.state!=='active'||!ctx||![s.entity?.x,s.entity?.z].every(Number.isFinite))return null;
      if(!mixedWeather.has(q))mixedWeather.set(q,snapshot(now()));
      const sampled=mixedWeather.get(q);
      return {...ctx,venues:await readVenues(q,id,tables),position:{x:s.entity.x,z:s.entity.z},weather:sampled.weather,
        weatherState:sampled.weather.kind??'clear'};
    },
    sessionOf:session,deviceIdOf:async id=>{
      const s=session(id);if(!s)return null;
      await pending(s);return session(id)===s?(s.deviceId??null):null;
    },
  },playtime:{
    async usedTodayS(id){
      const s=session(id),used=await get('playtime')?.usedTodayS(id);
      if(!s||session(id)!==s)return undefined;
      mixedPlaytime.set(s,used);return used;
    },
    usedTodaySInTx(_q,id){const s=session(id);return s&&mixedPlaytime.get(s);},
  },eventModifiers:({accountId,jobId,now:at})=>streetModifiers(tables,events(session(accountId)?.entity,at),jobId)};
  return Object.freeze({tables,plugins,policies,context,weather,weatherOf,food,mixed});
}
