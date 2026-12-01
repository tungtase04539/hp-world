// At-least-once administrative worker. DELETE and acknowledgement are idempotent;
// a crash after remote deletion retries as 404. Never log tokens or response bodies.
// One-process exclusion only: other processes still need an idempotent provider.
const authDeletionDrains = new WeakMap();

function deletionOrigin(url,key) {
 try{
  const value=url instanceof URL?url.href:url;
  if(typeof value!=='string'||typeof key!=='string'||!key.trim()||/[\u0000-\u001f\u007f]/.test(key))throw Error();
  const target=new URL(value);
  const authority=value.trim().replaceAll('\\','/').replace(/[\t\r\n]/g,'').replace(/^[a-z][a-z\d+.-]*:\/*/i,'').split(/[/?#]/)[0];
  if(target.protocol!=='https:'||target.username||target.password||authority?.includes('@')||target.href.includes('?')||target.href.includes('#'))throw Error();
  return target.origin;
 }catch{throw Error('Invalid Auth deletion configuration');}
}

export async function drainAuthDeletions(db,{url,key,fetcher=fetch}) {
 const origin=deletionOrigin(url,key),active=authDeletionDrains.get(db);
 if(active){
  if(active.origin!==origin||active.key!==key)throw Error('Invalid Auth deletion configuration');
  return active.promise;
 }
 // Defer the first query until the entry exists, including for synchronous re-entry.
 const promise=Promise.resolve().then(async()=>{
  try{
   const out={done:0,failed:0};
   const rows=(await db.query('SELECT account_id FROM auth_deletions WHERE next_attempt<=now() ORDER BY next_attempt LIMIT 100')).rows;
   for(const {account_id} of rows){
    try{
     const r=await fetcher(origin+'/auth/v1/admin/users/'+encodeURIComponent(account_id),{method:'DELETE',redirect:'error',signal:AbortSignal.timeout(15000),headers:{apikey:key,Authorization:'Bearer '+key}});
     try{
      if((r.status>=300&&r.status<400)||(!r.ok&&r.status!==404))throw Error('Auth deletion failed');
     }finally{
      // Cancellation releases the connection without reading or exposing the body.
      // Legacy injected fetchers may omit body/cancel; cleanup errors are opaque.
      try{await r.body?.cancel?.();}catch{}
     }
     await db.query('DELETE FROM auth_deletions WHERE account_id=$1',[account_id]);out.done++;
    }catch{
     await db.query("UPDATE auth_deletions SET attempts=attempts+1,next_attempt=now()+interval '1 minute' * LEAST(60,power(2,LEAST(attempts,6))) WHERE account_id=$1",[account_id]);
     out.failed++;
    }
   }
   return out;
  }finally{
   authDeletionDrains.delete(db);
  }
 });
 authDeletionDrains.set(db,{origin,key,promise});
 return promise;
}
