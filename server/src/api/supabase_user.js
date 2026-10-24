// D9 integration boundary: validate the Supabase token with Auth; never trust an unverified JWT sub.
// HTTP verifies revocation and works with key rotation, anonymous users and linked Google identities.
import fs from 'node:fs';
import crypto from 'node:crypto';
const cache=new Map();
import {httpError} from '../http/router.js';
import {KICK_REASON} from '../../../js/shared/protocol.js';
export function checkLoadTest(body,env=process.env.NODE_ENV){if(body.loadTest && env==='production')throw httpError(403,'load_test_disabled');}
export async function supabaseUser(config,token,{fresh=false}={}){
  if(typeof token!=='string'||token.length>8192)throw httpError(401,'supabase_auth_required');
  const hash=crypto.createHash('sha256').update(token).digest('hex');
  const hit=cache.get(hash);if(!fresh && hit && hit.until>Date.now())return hit.user;
  const {url,anonKey}=JSON.parse(fs.readFileSync(config.storage.configFile,'utf8'));
  const r=await fetch(new URL('/auth/v1/user',url),{signal:AbortSignal.timeout(10000),headers:{apikey:anonKey,Authorization:'Bearer '+token}});
  if(!r.ok)throw httpError(401,'supabase_auth_required');
  const user=await r.json();
  if(!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(user.id))throw httpError(401,'supabase_auth_required');
  if(cache.size>=2000)cache.delete(cache.keys().next().value);
  cache.set(hash,{user,until:Date.now()+5000});
  return user;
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
