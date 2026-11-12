// Observe durable dedupe growth; never TTL-delete a receipt and reopen a paid command.
export async function capacitySnapshot(db){
 const receipts=(await db.query(`SELECT c.relname AS name,GREATEST(c.reltuples,0)::bigint AS estimated_rows,
 pg_total_relation_size(c.oid)::bigint AS bytes FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname IN ('game','public') AND c.relkind='r' AND (c.relname LIKE '%receipt%' OR c.relname IN ('wallet_ledger','race_flag')) ORDER BY c.relname`)).rows;
 const outbox=await db.one(`SELECT (SELECT count(*) FROM auth_deletions)::bigint AS auth_pending,
 (SELECT count(*) FROM storage_deletions)::bigint AS storage_pending,
 (SELECT count(*) FROM auth_deletions WHERE attempts>=5)::bigint AS auth_retries,
 (SELECT count(*) FROM storage_deletions WHERE attempts>=5)::bigint AS storage_retries`);
 return {at:new Date().toISOString(),receipts,outbox,warnings:receipts.filter(r=>Number(r.bytes)>=256*1024**2).map(r=>'receipt_bytes:'+r.name).concat(Number(outbox.auth_retries)>0?['auth_outbox_retries']:[],Number(outbox.storage_retries)>0?['storage_outbox_retries']:[])};
}
// Committed snapshots are deeply frozen, including receipt rows, outbox and warnings.
function freezeSnapshot(value){
 if(value&&typeof value==='object'){
  for(const child of Object.values(value))freezeSnapshot(child);
  Object.freeze(value);
 }
 return value;
}
export function register(app){
 let snapshot=null,pendingSample=null,lastAlert=0;
 const service={snapshot:()=>snapshot,sample(){
  if(pendingSample)return pendingSample;
  pendingSample=(async()=>{
   try{
    const next=freezeSnapshot(await capacitySnapshot(app.db.background||app.db));
    snapshot=next;
    if(next.warnings.length&&Date.now()-lastAlert>=3600000){
     app.bus.emit('alert',{kind:'capacity',text:next.warnings.join(', ')});lastAlert=Date.now();
    }
    return next;
   }finally{pendingSample=null;}
  })();
  return pendingSample;
 }};
 app.provide('capacity',service);
 app.bus.on('start',()=>app.timers.every(60000,'durable_capacity',()=>service.sample()));
}
