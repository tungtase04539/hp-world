// Ownership is committed before uploading. Account deletion and upload serialize on the account key lock.
// A crash leaves a pending row or a deletion job, which the next server drains.
export function privateImages(app,storage){
  const db=app.db.background || app.db;
  let sweeping=null;
  const svc={
    async put(accountId,id,bytes){
      if(!(bytes instanceof Uint8Array))throw new TypeError('Invalid image bytes');
      // Own the caller's byte range before any asynchronous DB or storage work.
      bytes=Buffer.from(bytes);
      await db.tx(async q=>{
        await q.query('SELECT pg_advisory_xact_lock(72420009)');
        const used=await q.one('SELECT count(*) AS n,COALESCE(sum(bytes),0) AS bytes FROM (SELECT bytes FROM private_images UNION ALL SELECT bytes FROM storage_deletions) storage_usage');
        if(Number(used.n)>=10000 || Number(used.bytes)+bytes.length>10*1024**3) { const e=new Error('storage_full');e.status=507;e.code='storage_full';throw e; }
        if(Number(used.n)>=8000 || Number(used.bytes)+bytes.length>=8*1024**3) app.bus?.emit('alert',{kind:'storage',text:'Private Storage usage >=80%'});
        await q.query('INSERT INTO private_images(id,account_id,bytes) VALUES($1,$2,$3)',[id,accountId,bytes.length]);
      });
      try{
        await db.tx(async q=>{
          const account=await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR KEY SHARE",[accountId]);
          const image=await q.one('SELECT id FROM private_images WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,accountId]);
          if(!account||!image)throw new Error('Image owner unavailable');
          await storage.put(id,bytes);
          await q.query("UPDATE private_images SET status='ready' WHERE id=$1",[id]);
        });
      }catch(e){await db.query('DELETE FROM private_images WHERE id=$1',[id]).catch(()=>{});throw e;}
    },
    async sweep(){
      if(sweeping)return sweeping;
      sweeping=(async()=>{
      await db.query("DELETE FROM private_images WHERE status='pending' AND created_at<now()-interval '1 minute'");
      const rows=(await db.query('SELECT id FROM storage_deletions WHERE next_attempt<=now() ORDER BY next_attempt LIMIT 20')).rows;
      for(const {id} of rows){
        try{await storage.remove(id);await db.query('DELETE FROM storage_deletions WHERE id=$1',[id]);}
        catch{await db.query("UPDATE storage_deletions SET attempts=attempts+1,next_attempt=now()+interval '1 minute' WHERE id=$1",[id]);}
      }
      })();
      try{return await sweeping;}finally{sweeping=null;}
    },
    async signed(id){
      const row=await db.one("SELECT id FROM private_images WHERE id=$1 AND status='ready'",[id]);
      if(!row)throw new Error('Image unavailable');return storage.signed(id);
    },
  };
  app.timers.every(5000,'private_image_cleanup',()=>svc.sweep());
  return svc;
}
