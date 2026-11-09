import {assertSoloStore} from '../../shared/v2/index.js';
import {ruleError,ruleFunction} from '../../shared/v2/econ.js';
import {createFoodAuthority} from '../../shared/v2/jobs/food/authority.js';

const synchronous=value=>{
  if(typeof value?.then==='function'){
    Promise.resolve(value).catch(()=>{});
    throw Object.assign(new Error('synchronous_transaction_required'),{code:'unavailable'});
  }
  return value;
};
export const createSoloFood=ruleFunction(({store,tables,catalog,plugins,rng,now,so}={})=>{
  const valid=assertSoloStore(store);if(valid!==true)return valid;
  if(!['read','write'].every(key=>typeof so?.[key]==='function')||
    !['find','taste','teacherNear'].every(key=>typeof so?.proofs?.[key]==='function'))return ruleError('unavailable');
  const available=()=>{try{return typeof store.status!=='function'||synchronous(store.status())?.persistent===true;}catch{return false;}};
  const required=value=>{if(value?.ok===false)throw Object.assign(Error(value.code),{code:value.code});return value;};
  if(!available())return ruleError('unavailable');
  const key='v2.food.solo';
  const authority=createFoodAuthority({tables,catalog,plugins,rng,now,
    transaction:(account,fn)=>{
     if(!available())throw Object.assign(Error('unavailable'),{code:'unavailable'});
     const result=synchronous(store.tx(q=>{
      const load=()=>{
        const current=synchronous(q.get(key));
        if(current===undefined)return {version:1,receipts:{}};
        if(current?.version!==1||!current.receipts||typeof current.receipts!=='object'||Array.isArray(current.receipts))throw Object.assign(Error('invalid_receipts'),{code:'unavailable'});
        return current;
      };
      const tx={
        proofFind:(account,input)=>synchronous(so.proofs.find(q,account,input)),
        proofTaste:(account,input)=>synchronous(so.proofs.taste(q,account,input)),
        proofTeacherNear:(account,npcId)=>synchronous(so.proofs.teacherNear(q,account,npcId)),
        readSo:()=>synchronous(so.read(q)),
        writeSo:state=>synchronous(so.write(q,state)),
        readReceipt:id=>load().receipts[id],
        writeReceipt:(id,receipt)=>{
          const data=structuredClone(load());data.receipts[id]=structuredClone(receipt);return synchronous(q.set(key,data));
        }
      };
      const result=synchronous(fn(tx));
      // Session validity can change inside an injected port. Recheck G16 before
      // leaving q, and persistence again after G0 has attempted its commit.
      required(synchronous(so.read(q)));
      return result;
     }));
     if(!available())throw Object.assign(Error('unavailable'),{code:'unavailable'});
     return result;
    },
    // tx carries no guessed Sổ storage API. All proof/storage adapters close
    // over the exact q of this same store transaction, including rollback.
    proofs:{
      find:(tx,account,input)=>tx.proofFind(account,input),
      taste:(tx,account,input)=>tx.proofTaste(account,input),
      teacherNear:(tx,account,npcId)=>tx.proofTeacherNear(account,npcId)
    }
  });
  if(authority?.ok===false)return authority;
  return Object.freeze({confirm:Object.freeze(body=>authority.confirm('solo',body)),
    startLesson:Object.freeze(body=>authority.startLesson('solo',body)),
    finishLesson:Object.freeze(body=>authority.finishLesson('solo',body))});
});
