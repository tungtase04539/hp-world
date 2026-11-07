// G16 is the only Sổ store and emitter. Every write below uses the caller's q.
import {createHash} from 'node:crypto';

export function i1AfterCommit(callbacks){
  let sent=false;
  return async()=>{if(sent)return;sent=true;for(const fn of new Set(callbacks))await fn();};
}
const stampKinds={tim:'find',nem:'taste',hoc:'cook'};
const receiptId=key=>{
  const h=createHash('sha256').update('i1:food:'+key).digest('hex');
  return h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-a'+h.slice(17,20)+'-'+h.slice(20,32);
};
const required=app=>{if(!app.has('so'))throw Object.assign(Error('service_unavailable'),{status:503});return app.get('so');};
export function createI1Collection(app){
  async function read(q,accountId){
    const rows=(await q.query('SELECT entry_id,entry FROM v2_so_entry WHERE account_id=$1 ORDER BY entry_id',[accountId])).rows;
    return {entries:Object.fromEntries(rows.map(r=>[r.entry_id,r.entry]))};
  }
  async function write(q,accountId,next){
    const before=await read(q,accountId),callbacks=[];
    for(const [id,entry]of Object.entries(next?.entries??{})){
      if(!id.startsWith('so.am_thuc.'))continue;
      for(const [stamp,kind]of Object.entries(stampKinds))if(entry.stamps?.[stamp]!==undefined&&before.entries[id]?.stamps?.[stamp]===undefined){
        const result=await required(app).confirm(accountId,id,{kind,stamp},q);
        if(result?.afterCommit)callbacks.push(result.afterCommit);
      }
    }
    return {afterCommit:i1AfterCommit(callbacks)};
  }
  async function onCatches(q,accountId,catches){
    const callbacks=[];
    for(const c of catches){
      const result=await required(app).confirm(accountId,c.soId,{kind:'catch',weightG:c.weightG},q);
      if(result?.afterCommit)callbacks.push(result.afterCommit);
    }
    return i1AfterCommit(callbacks);
  }
  // G4 receipts/lessons share G16's existing opaque receipt table, with a
  // deterministic namespace; no additional Sổ or recipe persistence is created.
  async function transaction(accountId,work){
    return app.db.tx(async q=>{
      if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[accountId]))throw Error('not_eligible');
      return work({q,readSo:()=>read(q,accountId),writeSo:state=>write(q,accountId,state),
        readReceipt:async key=>(await q.one('SELECT result FROM v2_so_receipt WHERE account_id=$1 AND request_id=$2',[accountId,receiptId(key)]))?.result,
        writeReceipt:async(key,result)=>{
          const fingerprint=createHash('sha256').update(JSON.stringify(result)).digest('hex');
          await q.query('INSERT INTO v2_so_receipt(account_id,request_id,fingerprint,result) VALUES($1,$2,$3,$4) ON CONFLICT(account_id,request_id) DO UPDATE SET fingerprint=EXCLUDED.fingerprint,result=EXCLUDED.result',[accountId,receiptId(key),fingerprint,result]);
        },
      });
    });
  }
  async function soProvider(q,id){
    return (await q.query(`SELECT entry_id FROM v2_so_entry WHERE account_id=$1 AND entry->>'state'='confirmed'
      AND (entry_id LIKE 'so.cong_trinh.%' OR entry_id LIKE 'so.stories.%') ORDER BY entry_id`,[id])).rows.map(r=>r.entry_id);
  }
  return Object.freeze({read,write,transaction,onCatches,soProvider,
    repSources:Object.freeze({collector:q=>required(app).collector(q)}),
    cupSources:Object.freeze({fishCatches:(q,args)=>{
      if(!app.has('jobs4Service'))throw Object.assign(Error('service_unavailable'),{status:503});
      return app.get('jobs4Service').fishCatches(q,args);
    }}),
  });
}
