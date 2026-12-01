import {v2Online,v2Account} from '../net_binding.js';
import {createSession} from '../../net/session.js';
import {resolveServer} from '../../server-config.js';
import {RULE_TABLE_SCHEMAS,validateRuleTable} from '../../shared/v2/index.js';
import {freezeData} from '../../shared/v2/econ.js';
import {composeShopWorldTables} from '../../shared/v2/world/shop_catalog.js';
import {validateRunningTable} from '../../shared/v2/fleet.js';
import {fromInterim} from '../../shared/v2/npc80/convert.js';
import {npcStateAt} from '../../shared/v2/npc_schedule.js';
import {busPlan,ferryPlan} from '../../shared/v2/world/schedule.js';
import {zoneOf} from '../../shared/v2/world/objects.js';
import {loadSoContent} from '../so_http.js';
import {loadV2Story} from '../story_content.js';

export const I1_SHOP_WORLD_VERSION = 'shop-world/1';
export const I1_CONTENT_PACK=null;

const root=new URL('../../../',import.meta.url);
const tableNames=Object.freeze(['economy','shops','fleet','jobs','ranks','houses','furniture','places','needs',
  'fleet_running','foods','transit','transit_geo','world_v2','objects','events','world_copy']);
const failure=(error,status=0)=>({ok:false,data:null,error,status});
const stopped=signal=>{if(signal?.aborted)throw signal.reason??new DOMException('Aborted','AbortError');};

/** A session owns one promise per input, including failures. Producer fetchJson /
 * fetch / loadTables seams all read this cache; global fetch is never replaced. */
// Complete authored catalogs load while the world compiles. A content request
// needs a wider bounded deadline than an interactive authenticated command;
// the five-second command deadline below remains independent.
export function createI1Content({fetch:http=globalThis.fetch,signal,timeoutMs=30000,pack=I1_CONTENT_PACK}={}){
  const files=new Map();let preflight,packRead;
  function pathFor(input){
    const url=new URL(input,root);
    if(url.origin!==root.origin||!url.pathname.startsWith(root.pathname))throw Error('i1_content_path_unavailable');
    const path=url.pathname.slice(root.pathname.length);
    if(!/^(?:content\/[a-zA-Z0-9_./-]+|assets\/v2\/d2-icons)\.json$/.test(path)||path.includes('..'))throw Error(`i1_content_path_unavailable:${path}`);
    return {url,path};
  }
  async function fetchJson(url){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(new Error('timeout')),timeoutMs);
    const combined=signal?AbortSignal.any([signal,controller.signal]):controller.signal;
    try{
      stopped(combined);
      const response=await http(url,{signal:combined,cache:'no-store'});
      stopped(combined);
      if(!response.ok)throw Error(`HTTP ${response.status}`);
      const text=await response.text();stopped(combined);
      return JSON.parse(text);
    }finally{clearTimeout(timer);}
  }
  async function loadPack(){
    try{
      const [json,{readI1Pack}]=await Promise.all([fetchJson(pathFor(pack).url),import('../i1_pack.js')]);
      return readI1Pack(json);
    }
    catch(error){console.warn('[v2] content pack unavailable',error.message);return null;}
  }
  function read(input){
    const {url,path}=pathFor(input);
    if(!files.has(path))files.set(path,(async()=>{
      try{
        const entries=pack?await(packRead??=loadPack()):null;
        stopped(signal);
        const value=entries?.has(path)?entries.get(path):await fetchJson(url);
        entries?.delete(path);
        if(!value||typeof value!=='object')throw Error('invalid_json_document');
        const name=/^content\/v2\/([a-z_]+)\.json$/.exec(path)?.[1];
        if(Object.hasOwn(RULE_TABLE_SCHEMAS,name??'')&&validateRuleTable(name,value)!==true)throw Error('invalid_rule_table');
        return freezeData(value);
      }catch(error){throw new Error(`i1_content_unavailable:${path}:${error.message}`,{cause:error});}
    })());
    return files.get(path);
  }
  const json=async path=>read(path);
  const response=async(input,{signal:callerSignal}={})=>{
    stopped(callerSignal);const value=await read(input);stopped(callerSignal);
    return new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}});
  };
  return Object.freeze({json,response,paths:()=>Object.freeze([...files.keys()].sort()),
    preflight(){return preflight??=(async()=>{
      const values=await Promise.all(tableNames.map(name=>json(`content/v2/${name}.json`)));
      let tables=Object.fromEntries(tableNames.map((name,i)=>[name==='fleet_running'?'running':name,values[i]]));
      const shopWorld=await json('content/v2/shop_world.json');
      tables=composeShopWorldTables(tables,shopWorld);
      if(validateRunningTable(tables.running,tables)!==true)throw Error('i1_content_unavailable:content/v2/fleet_running.json:invalid_running_table');
      for(const [name,check]of [
        ['transit',v=>Array.isArray(v.routes)&&v.routes.length&&v.routes.every(r=>Array.isArray(r.stops)&&r.stops.length)],
        ['transit_geo',v=>Array.isArray(v.zones)&&Array.isArray(v.objects)&&Array.isArray(v.stops)],
        ['world_v2',v=>v.fuel?.classMap&&Array.isArray(v.vending)],
        ['objects',v=>Array.isArray(v.positions)&&v.positions.length],
        ['events',v=>Array.isArray(v.rows)&&Array.isArray(v.positions)],
        ['world_copy',v=>v.ui&&Array.isArray(v.variants)],
        ['furniture',v=>v.cells&&Array.isArray(v.rows)],
        ['places',v=>Array.isArray(v.zones)],
      ])if(!check(tables[name]))throw Error(`i1_content_unavailable:content/v2/${name}.json:invalid_table`);
      tables.events=freezeData({...tables.events,variants:tables.world_copy.variants?.length?tables.world_copy.variants:tables.events.variants});
      for(const route of tables.transit.routes){
        const plan=busPlan(tables,route.id);
        if(plan.ok===false)throw Error('i1_content_unavailable:content/v2/transit_geo.json:'+plan.code);
      }
      const ferry=ferryPlan(tables);
      if(ferry.ok===false)throw Error('i1_content_unavailable:content/v2/transit_geo.json:'+ferry.code);
      if(zoneOf(tables,0,0)?.ok===false)throw Error('i1_content_unavailable:content/v2/transit_geo.json:invalid_zones');
      const [index,anchors,paths,soContent,icons]=await Promise.all([
        json('content/v2/npc_index.json'),json('content/v2/npc80/anchors.json'),json('content/v2/npc80/paths.json'),
        loadSoContent({fetchJson:json,signal}),json('assets/v2/d2-icons.json'),
      ]);
      if(!Array.isArray(index.rows)||index.rows.length!==80)throw Error('i1_content_unavailable:content/v2/npc_index.json:invalid_index');
      const profiles=await Promise.all(index.rows.map(row=>json(row.interimFile)));
      const records=profiles.map((profile,i)=>{
        const row=fromInterim(profile,index.rows[i]);
        if(row.error)throw Error(`i1_content_unavailable:${index.rows[i].interimFile}:${row.error.field}`);
        return row;
      });
      // Exercise the producer's own geometry/schedule boundary before any
      // legacy rig, world object, wallet or DOM producer is touched by I1.
      for(const record of records)for(const block of record.schedule)for(const raining of [false,true]){
        const state=npcStateAt(record,anchors,paths,{day:0,hourFloat:(block.from+block.to)/2},{raining});
        if(state.ok===false)throw Error('i1_content_unavailable:content/v2/npc80/anchors.json,paths.json:'+record.id);
      }
      if(!Array.isArray(icons.icons)||icons.icons.some(row=>typeof row.id!=='string'||typeof row.symbol!=='string')){
        throw Error('i1_content_unavailable:assets/v2/d2-icons.json:invalid_manifest');
      }
      // Conversion validates the complete authored story on a scratch catalog.
      // The existing dot3q lifecycle alone owns the live catalog and picker.
      const story=await loadV2Story({content:{},fetchJson:json});
      stopped(signal);
      return Object.freeze({tables:freezeData(tables),npc:Object.freeze({index,anchors,paths,profiles,records}),soContent,icons,story});
    })();},
  });
}

const sessions=new WeakMap();
// createSession uses http for requests and origin as the exact storage key.
// URL normalization shares equivalent endpoints, never different storage keys.
const sessionScope=config=>{
  try{return JSON.stringify([new URL(config.http).href,String(config.origin)]);}catch{return null;}
};
/** Same createSession/resolveServer pattern as origin.js:54-63. No credential
 * copy/store, private net.qFetch, synthetic STATS or global transport patch. */
export function createI1ClientPorts(game,options={}){
  const net=game.net,controller=new AbortController(),pending=new Set(),online=v2Online(game);
  const http=options.fetch??globalThis.fetch,timeoutMs=options.timeoutMs??5000;
  const sourceConfig=online?(options.config??net?.cfg??resolveServer()):null;
  const usesNetConfig=online&&!options.config&&!!net?.cfg;
  const config=sourceConfig?{...sourceConfig}:null,scope=sessionScope(config);
  // net.cfg.untrusted is a snapshot: trustServer() mid-session only updates the trust list, so re-read it.
  if(config?.untrusted&&usesNetConfig){const live=resolveServer();if(live&&!live.untrusted&&sessionScope(live)===scope)config.untrusted=false;}
  let session=options.session??net?.session,releaseSession=()=>{},stopReason,ownedEntry,leaseCurrent;
  if(online&&!session&&config&&!config.untrusted&&scope&&!options.signal?.aborted){
    const owner=v2Account(game)??null;
    const entries=sessions.get(net)??new Map();
    // An observed host/account/config replacement retires obsolete ports.
    // Explicit ports for still-live scopes retain independent shared leases.
    for(const old of [...entries.values()])for(const current of [...old.members])current();
    let entry=entries.get(scope);
    if(!entry||entry.owner!==owner){
      entry={session:createSession(config),refs:0,scope,owner,members:new Set()};entries.set(scope,entry);
    }
    sessions.set(net,entries);
    entry.refs++;session=entry.session;ownedEntry=entry;
    let released=false;
    releaseSession=()=>{
      if(released)return;released=true;
      entry.members.delete(leaseCurrent);
      if(--entry.refs===0){
        entry.session.dispose();if(entries.get(scope)===entry)entries.delete(scope);
        if(!entries.size&&sessions.get(net)===entries)sessions.delete(net);
      }
    };
  }
  const account=online?(v2Account(game)??session?.account?.id??null):'solo';
  const identity=()=>v2Online(game)===true?(v2Account(game)??session?.account?.id??null):'solo';
  const bindingMatches=()=>(!online||game.net===net)&&v2Online(game)===online&&sessionScope(sourceConfig)===scope&&
    (!usesNetConfig||sessionScope(net.cfg)===scope)&&
    identity()===account&&(!online||session?.account?.id===account);
  const dispose=reason=>{
    if(controller.signal.aborted)return;
    stopReason=reason??'disposed';controller.abort(new Error(stopReason));
    options.signal?.removeEventListener('abort',externalAbort);releaseSession();
  };
  const externalAbort=()=>dispose('aborted');
  options.signal?.addEventListener('abort',externalAbort,{once:true});
  if(options.signal?.aborted)externalAbort();
  function current(){
    if(controller.signal.aborted)return false;
    if(!bindingMatches()){dispose('account_changed');return false;}
    return !controller.signal.aborted;
  }
  if(ownedEntry&&!controller.signal.aborted){leaseCurrent=()=>current();ownedEntry.members.add(leaseCurrent);}
  async function request({method='GET',path,body,binary=false,signal,expectedIdentity,expectedAccount}={}){
    if(!current())return failure(stopReason==='account_changed'?'account_changed':'aborted');
    if((expectedIdentity!==undefined&&expectedIdentity!==account)||(expectedAccount!==undefined&&expectedAccount!==account))return failure('account_changed');
    if(!online||!config||config.untrusted||!session)return failure('unavailable',503);
    if(typeof path!=='string'||!path.startsWith('/')||path.startsWith('//'))return failure('invalid_path',400);
    const timeout=new AbortController(),timer=setTimeout(()=>timeout.abort(new Error('timeout')),timeoutMs);
    const combined=AbortSignal.any([controller.signal,timeout.signal,...(signal?[signal]:[])]);
    const marker={};pending.add(marker);
    let onAbort;
    const aborted=new Promise((_,reject)=>{onAbort=()=>reject(combined.reason??new Error('aborted'));combined.addEventListener('abort',onAbort,{once:true});if(combined.aborted)onAbort();});
    const work=(async()=>{
      const access=await session.accessToken();stopped(combined);
      if(!current())return failure('account_changed');
      const token=typeof access==='string'?access:access?.ok===false?null:access?.token;
      if(!token)return failure(access?.error??'unauthorized',401);
      const response=await http(new URL(path,config.http).href,{method,signal:combined,cache:'no-store',credentials:'omit',
        headers:{authorization:'Bearer '+token,...(body===undefined?{}:{'content-type':'application/json'})},
        ...(body===undefined?{}:{body:JSON.stringify(body)})});
      stopped(combined);if(!current())return failure('account_changed');
      const data=binary&&response.ok?await response.blob():await response.json();
      stopped(combined);if(!current())return failure('account_changed');
      const ok=response.ok&&data?.ok!==false;
      return {ok,data:ok?data:null,error:ok?null:data?.code??data?.error??`http_${response.status}`,status:response.status};
    })();
    try{return await Promise.race([work,aborted]);}
    catch{
      if(!controller.signal.aborted&&!bindingMatches())dispose('account_changed');
      return failure(stopReason==='account_changed'?'account_changed':timeout.signal.aborted?'timeout':combined.aborted?'aborted':'network');
    }
    finally{clearTimeout(timer);combined.removeEventListener('abort',onAbort);pending.delete(marker);}
  }
  const dataCall=async(path,body)=>{
    const result=await request({method:body===undefined?'GET':'POST',path,...(body===undefined?{}:{body})});
    return result.ok?result.data:{ok:false,code:result.error,error:result.error,status:result.status};
  };
  return Object.freeze({request,account,online,identity,current,signal:controller.signal,pending:()=>pending.size,
    worldBuy:(kind,body)=>dataCall('/v1/world/buy',{...body,kind}),
    fleet:body=>dataCall('/v1/fleet',body),needs:()=>request({method:'POST',path:'/v1/v2/needs',body:{action:'state'}}),
    dispose,
  });
}
