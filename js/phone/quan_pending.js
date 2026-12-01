// Clear only when the server has definitively rejected the command or returned its receipt.
const definitive=new Set(['bad_request','not_eligible','idempotency_conflict','place_invalid',
 'too_crowded','stock_remaining','not_open','market_far','bag_full','no_ingredients',
 'stall_far','npc_wait','daily_cap','no_food','insufficient_funds']);
// A null classification means the envelope is malformed. Success needs no error metadata.
function envelopeUncertain(result){
 if(result===null||typeof result!=='object'||Array.isArray(result)||!Object.hasOwn(result,'ok'))return null;
 const ok=result.ok;
 if(typeof ok!=='boolean')return null;
 if(ok)return false;
 if(!Object.hasOwn(result,'error'))return 'error' in result?null:true;
 const error=result.error;
 return typeof error==='string'?!definitive.has(error):null;
}
export async function settleQuanRequest(body,send,clear){
 let result,uncertain;
 try{result=await send(body);uncertain=envelopeUncertain(result);}catch{uncertain=null;}
 if(uncertain===null){result={ok:false,error:'network'};uncertain=true;}
 if(!uncertain)clear();
 return {result,uncertain};
}
