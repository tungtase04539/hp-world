// At-least-once administrative worker. DELETE and acknowledgement are idempotent;
// a crash after remote deletion retries as 404. Never log tokens or response bodies.
export async function drainAuthDeletions(db,{url,key,fetcher=fetch}) {
 const out={done:0,failed:0};
 const rows=(await db.query('SELECT account_id FROM auth_deletions WHERE next_attempt<=now() ORDER BY next_attempt LIMIT 100')).rows;
 for(const {account_id} of rows){
  try{
   const r=await fetcher(new URL('/auth/v1/admin/users/'+account_id,url).href,{method:'DELETE',signal:AbortSignal.timeout(15000),headers:{apikey:key,Authorization:'Bearer '+key}});
   if(!r.ok&&r.status!==404)throw Error('Auth deletion failed');
   await db.query('DELETE FROM auth_deletions WHERE account_id=$1',[account_id]);out.done++;
  }catch{
   await db.query("UPDATE auth_deletions SET attempts=attempts+1,next_attempt=now()+interval '1 minute' * LEAST(60,power(2,LEAST(attempts,6))) WHERE account_id=$1",[account_id]);
   out.failed++;
  }
 }
 return out;
}
