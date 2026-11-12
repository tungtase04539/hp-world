// Account-scoped unresolved commands survive phone unmount and page reload.
// Economic/lifecycle retries retain their UUID across reload; never auth tokens or chat.
const memory=new Map(),durable=new Set(['donate','rent','upgrade','buy','transfer','kick','leave','disband_prepare','disband_cancel','disband']);
const key=id=>`hp3d.club.pending.v1:${id}`;
// A temporary HTTP failure can arrive after the command committed. Keep its UUID.
export async function settleClubRequest(body,send,clear){
 let result;try{result=await send(body);}catch{result={ok:false,error:'network'};}
 // The voice service explicitly refused to join; retrying cannot repair an
 // unavailable provider and must not block every subsequent club action.
 const refusedVoice=body.kind==='mic'&&(result.error||result.code)==='voice_unavailable';
 const uncertain=!result.ok&&!refusedVoice&&(result.retryable===true||result.status>=500||['network','timeout','service_unavailable','unavailable','account_changed','offline'].includes(result.error||result.code));
 if(!uncertain)clear();
 return {result,uncertain};
}
export function clubPending(id,storage=globalThis.localStorage){
 if(!id)return null;
 if(memory.has(id))return memory.get(id);
 const raw=storage?.getItem(key(id));if(!raw)return null;
 const body=JSON.parse(raw);
 if(!durable.has(body.kind)||typeof body.reqId!=='string')throw Error('pending_storage');
 memory.set(id,body);return body;
}
export function saveClubPending(id,body,storage=globalThis.localStorage){
 if(!id||clubPending(id,storage))throw Error('pending_request');
 if(durable.has(body.kind)){
  if(!storage)throw Error('pending_storage');
  // Whitelist fields; do not accidentally persist new command metadata.
  const fields={donate:['amount'],rent:['front'],upgrade:[],buy:['item'],transfer:['target'],kick:['target'],leave:[],disband_prepare:[],disband_cancel:[],disband:['token','name']}[body.kind];
  body=Object.fromEntries(['reqId','kind',...fields].map(k=>[k,body[k]]));
  storage.setItem(key(id),JSON.stringify(body));
 }
 memory.set(id,body);return body;
}
export function clearClubPending(id,reqId,storage=globalThis.localStorage){
 if(clubPending(id,storage)?.reqId!==reqId)return;
 storage?.removeItem(key(id));memory.delete(id);
}
export function clubItemLabel(id,en=false){
 const cup=/^cup-(job|fishing|chess|delivery_relay)-([1-3])-title$/.exec(id);
 if(cup){const labels={job:['Thi nghề','Job contest'],fishing:['Câu cá','Fishing'],chess:['Cờ tướng','Xiangqi'],delivery_relay:['Tiếp sức giao hàng','Delivery relay']};return en?`Weekly club cup · ${labels[cup[1]][1]} · Place ${cup[2]}`:`Giải Hội tuần · ${labels[cup[1]][0]} · Hạng ${cup[2]}`;}
 if(/^tournament-[a-f0-9-]+-title$/.test(id))return en?'Club tournament champion':'Vô địch giải Hội';
 const season=/^season-(\d+)-title$/.exec(id);
 return season?(en?`Season ${season[1]} title`:`Danh hiệu mùa ${season[1]}`):id;
}
