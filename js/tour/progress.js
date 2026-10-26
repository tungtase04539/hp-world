// Souvenirs only: these records never authorise gameplay rewards.
export const SOLO_KEY='hp3d.tour.stamps.solo.v1';
export function cleanStamps(value,ids){return [...new Set(Array.isArray(value)?value.filter(x=>ids.has(x)):[])];}
export function createStampBook({ids,storage,remote,owner,emit=()=>{}}){
 let who,stamps=[],loaded=false,tail=Promise.resolve();
 const reset=()=>{const next=owner();if(next!==who){who=next;loaded=false;stamps=[];}};
 async function read(){reset();const expected=who;
  if(loaded)return stamps.slice();
  if(who==='solo'){let raw;try{raw=JSON.parse(storage.getItem(SOLO_KEY)||'[]');}catch{}stamps=cleanStamps(raw,ids);loaded=true;}
  else {const r=await remote(undefined,expected);reset();if(who!==expected)throw Error('account_changed');if(!r?.ok)throw Error(r?.error||'unavailable');stamps=cleanStamps(r.data?.stamps,ids);loaded=true;}
  return stamps.slice();
 }
 function add(id){const requestOwner=owner();const run=tail.then(async()=>{
  if(!ids.has(id))throw Error('unknown_stamp');if(owner()!==requestOwner)throw Error('account_changed');
  await read();const expected=who;let next;
  if(who==='solo'){next=cleanStamps([...stamps,id],ids);storage.setItem(SOLO_KEY,JSON.stringify(next));}
  else {const r=await remote(id,expected);reset();if(who!==expected)throw Error('account_changed');if(!r?.ok)throw Error(r?.error||'unavailable');next=cleanStamps(r.data?.stamps,ids);}
  stamps=next;emit({id,total:stamps.length});return stamps.slice();
 });tail=run.catch(()=>{});return run;}
 return {read:()=>{const run=tail.then(read);tail=run.catch(()=>{});return run;},add};
}
