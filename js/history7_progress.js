import {HISTORY_VERSION,cleanHistory} from './shared/history7.js';
export const HISTORY_KEY='hp3d.history.solo.v1';
export function createHistoryProgress({storage,owner,remote}){
 let completed=[],identity,tail=Promise.resolve();
 const check=expected=>{if(owner()!==expected)throw Error('account_changed');};
 function run(fn){const expected=owner();const task=tail.then(()=>{check(expected);if(identity!==expected){identity=expected;completed=[];}return fn(expected);});tail=task.catch(()=>{});return task;}
 return {
  read:()=>run(async expected=>{
   if(expected==='solo'){let value;try{value=JSON.parse(storage.getItem(HISTORY_KEY)||'[]');}catch{}completed=cleanHistory(value);}
   else{const r=await remote(undefined,expected);check(expected);if(!r?.ok)throw Error(r?.error||'offline');completed=cleanHistory(r.data?.completed);}
   return completed.slice();
  }),
  begin:id=>run(async expected=>{
   if(expected==='solo')return null;
   const r=await remote({action:'begin',id},expected);check(expected);if(!r?.ok)throw Error(r?.error||'offline');return r.data;
  }),
  finish:(id,lease)=>run(async expected=>{
   if(expected==='solo'){
    const next=cleanHistory([...completed,id]);storage.setItem(HISTORY_KEY,JSON.stringify({version:HISTORY_VERSION,completed:next}));completed=next;
   }else{const r=await remote({action:'finish',id,lease:lease??''},expected);check(expected);if(!r?.ok)throw Error(r?.error||'offline');completed=cleanHistory(r.data?.completed);}
   return completed.slice();
  }),
 };
}
