import fs from 'node:fs';
import {createNpcRel} from '../game/npc_rel.js';
import {createNpcCompletions} from '../game/v2/npc_completions.js';
import {parseBool} from '../game/v2/registry.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
import {isUuid} from '../chat/util.js';
import {httpError} from '../http/router.js';
import {gateActor} from '../http/actor_gate.js';
import {fromInterim} from '../../../js/shared/v2/npc80/convert.js';
import {createStreetShelter} from '../../../js/shared/v2/npc80/shelter.js';
function loadContent(){
 const read=f=>JSON.parse(fs.readFileSync(new URL('../../../'+f,import.meta.url),'utf8'));
 const index=read('content/v2/npc_index.json');
 const records=index.rows.map(row=>{const r=fromInterim(read(row.interimFile),row);if(r.error)throw Error('npc_content_invalid:'+row.id);return r;});
 return {records,anchors:read('content/v2/npc80/anchors.json'),paths:read('content/v2/npc80/paths.json'),
  shelter:createStreetShelter({events:read('content/v2/events.json'),world_v2:read('content/v2/world_v2.json')})};
}
/** G0c invokes this once. Registration does no content/DB IO and resolves services lazily. */
export function register(app,opts={}){
 if((opts.enabled??app.config?.v2?.enabled??parseBool(process.env.V2_ENABLED))!==true)return;
 const now=opts.now??(()=>app.nowMs()),limiter=createKeyedLimiter({rate:4,burst:12,max:20000});
 let service,content,stopped=false,stopPromise;
 const stop=()=>{if(stopPromise)return stopPromise;stopped=true;return stopPromise=completions.stop().then(()=>{service?.stop();});};
 const ensure=()=>{
  if(stopped)throw httpError(503,'service_unavailable');
  content??=opts.content??loadContent();
  return service??=createNpcRel({db:app.db,...content,now,bus:opts.bus??app.get('v2bus'),
   authority:opts.authority??((id,options)=>app.get('quest3Authority').context(id,options)),weather:opts.weather??(ms=>{const w=app.get('worldclock').weather(ms);return w.intensity>.15;}),completions:opts.completions??completions});
 };
 const completions=createNpcCompletions({db:app.db,getNpcRel:ensure,content:()=>{ensure();return content;},now,context:opts.context,log:app.log});
 const state=async id=>{await completions.drain(id);return ensure().state(id);};
 const boundary=fn=>async req=>{
  const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
  const claims=token&&await app.get('auth').verifyAccess(token).catch(()=>null);
  if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
  if(!limiter.take(claims.sub,now()))throw httpError(429,'rate_limited');
  await gateActor(app,claims.sub);
  let result;try{result=await fn(ensure(),claims.sub,req);}catch(e){if(e.status)throw e;throw httpError(503,'service_unavailable');}
  if(result.ok===false)throw httpError(({BAD_REQUEST:400,NO_SESSION:403,NOT_ELIGIBLE:403,INTENT_CONFLICT:409,NPC_TOO_FAR:409,NPC_ASLEEP:409,GIFT_UNAVAILABLE:503})[result.code]??503,result.code);
  return result;
 };
 try {
  app.onStop(stop);
  app.provide('npcRel',Object.freeze({state,talk:(id,i)=>ensure().talk(id,i),gift:(id,i)=>ensure().gift(id,i),trustedCompletion:(id,i)=>ensure().trustedCompletion(id,i),npcState:(...args)=>ensure().npcState(...args),stop}));
  app.http.get('/v1/npc',boundary((s,id)=>state(id)));
  for(const kind of ['talk','gift'])app.http.post('/v1/npc/'+kind,boundary((s,id,req)=>s[kind](id,req.json)),{bodyLimit:1024});
 }catch(e){stop();throw e;}
 return Object.freeze({stop});
}
