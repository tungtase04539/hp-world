// D9 integration boundary: validate the Supabase token with Auth; never trust an unverified JWT sub.
// HTTP verifies revocation and works with key rotation, anonymous users and linked Google identities.
import fs from 'node:fs';
import crypto from 'node:crypto';
const cache=new Map();
// Only live verifications retain generations; both maps are bounded independently.
const pending=new Map();
let verifying=0;
import {httpError} from '../http/router.js';
import {KICK_REASON} from '../../../js/shared/protocol.js';
export function checkLoadTest(body,env=process.env.NODE_ENV){if(body.loadTest && env==='production')throw httpError(403,'load_test_disabled');}
function identityNamespace(config,token){
  try{
    const {url,anonKey}=JSON.parse(fs.readFileSync(config.storage.configFile,'utf8'));
    if(typeof url!=='string'||!url.trim()||typeof anonKey!=='string'||!anonKey.trim())throw new Error();
    const endpoint=new URL('/auth/v1/user',url);
    if(!['https:','http:'].includes(endpoint.protocol)||endpoint.username||endpoint.password)throw new Error();
    // Length-delimited serialization avoids ambiguous joins; no credential is a map key.
    const hash=crypto.createHash('sha256').update(JSON.stringify([endpoint.origin,anonKey,token])).digest('hex');
    return {endpoint,anonKey,hash};
  }catch{throw new Error('supabase_auth_unavailable');}
}
function invalidateIdentity(hash){
  cache.delete(hash);
  const state=pending.get(hash);
  if(state)state.version++;
}
export async function supabaseUser(config,token,{fresh=false}={}){
  if(typeof token!=='string'||!token.length||token.length>8192)throw httpError(401,'supabase_auth_required');
  const {endpoint,anonKey,hash}=identityNamespace(config,token);
  const hit=cache.get(hash);if(!fresh && hit && hit.until>Date.now())return structuredClone(hit.user);
  if(hit && hit.until<=Date.now())cache.delete(hash);
  if(verifying>=2000){
    if(fresh)invalidateIdentity(hash);
    throw new Error('supabase_auth_unavailable');
  }
  let state=pending.get(hash);
  if(!state){state={version:0,count:0};pending.set(hash,state);}
  const version=++state.version;
  state.count++;verifying++;
  const authRequired=httpError(401,'supabase_auth_required');
  try{
    const r=await fetch(endpoint,{redirect:'error',signal:AbortSignal.timeout(10000),headers:{apikey:anonKey,Authorization:'Bearer '+token}});
    if(!r.ok)throw authRequired;
    const user=await r.json();
    if(!user||typeof user.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id))throw authRequired;
    const snapshot=structuredClone(user);
    // A failed fresh call invalidates every older request, even if it resolves later.
    if(state.version===version){
      cache.delete(hash);
      if(cache.size>=2000)cache.delete(cache.keys().next().value);
      cache.set(hash,{user:snapshot,until:Date.now()+5000});
    }
    return user;
  }catch(error){
    if(fresh)invalidateIdentity(hash);
    // Only our own validation error carries the public 401 contract.
    throw error===authRequired ? authRequired : new Error('supabase_auth_unavailable');
  }finally{
    verifying--;
    if(--state.count===0)pending.delete(hash);
  }
}

// One batched read outside the tick: Auth deletion can originate in Supabase, outside game admin.
export async function reconcileSupabaseAccounts(app){
  const sessions=app.get('sessions');
  const ids=[...sessions.byAccount.keys()];
  if(!ids.length)return 0;
  const rows=await (app.db.background || app.db).query("SELECT id,status FROM accounts WHERE id=ANY($1::uuid[])",[ids]);
  const active=new Map(rows.rows.map(r=>[r.id,r.status]));let removed=0;
  for(const accountId of ids)if(!active.has(accountId)||active.get(accountId)==='deleted'){
    if(app.has('chat'))app.get('chat').eraseAccount(accountId);
    sessions.kick(accountId,KICK_REASON.ACCOUNT_DELETED);
    app.bus.emit('account:deleted',{accountId});removed++;
  }
  for(const accountId of ids)if(active.get(accountId)==='banned')sessions.kick(accountId,KICK_REASON.ADMIN);
  return removed;
}
