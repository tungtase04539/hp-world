// D9 integration boundary: validate the Supabase token with Auth; never trust an unverified JWT sub.
// HTTP verifies revocation and works with key rotation, anonymous users and linked Google identities.
import fs from 'node:fs';
import {httpError} from '../http/router.js';
import {KICK_REASON} from '../../../js/shared/protocol.js';
export async function supabaseUser(config,token){
  if(typeof token!=='string'||token.length>8192)throw httpError(401,'supabase_auth_required');
  const {url,anonKey}=JSON.parse(fs.readFileSync(config.storage.configFile,'utf8'));
  const r=await fetch(new URL('/auth/v1/user',url),{signal:AbortSignal.timeout(10000),headers:{apikey:anonKey,Authorization:'Bearer '+token}});
  if(!r.ok)throw httpError(401,'supabase_auth_required');
  const user=await r.json();
  if(!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(user.id))throw httpError(401,'supabase_auth_required');
  return user;
}

// One batched read outside the tick: Auth deletion can originate in Supabase, outside game admin.
export async function reconcileSupabaseAccounts(app){
  const sessions=app.get('sessions');
  const ids=[...sessions.byAccount.keys()];
  if(!ids.length)return 0;
  const rows=await app.db.query("SELECT id FROM accounts WHERE id=ANY($1::uuid[]) AND status='active'",[ids]);
  const active=new Set(rows.rows.map(r=>r.id));let removed=0;
  for(const accountId of ids)if(!active.has(accountId)){
    if(app.has('chat'))app.get('chat').eraseAccount(accountId);
    sessions.kick(accountId,KICK_REASON.ACCOUNT_DELETED);
    app.bus.emit('account:deleted',{accountId});removed++;
  }
  return removed;
}
