// Clear only when the server has definitively rejected the command or returned its receipt.
const definitive=new Set(['bad_request','not_eligible','idempotency_conflict','place_invalid',
 'too_crowded','stock_remaining','not_open','market_far','bag_full','no_ingredients',
 'stall_far','npc_wait','daily_cap','no_food','insufficient_funds']);
export async function settleQuanRequest(body,send,clear){
 let result;try{result=await send(body);}catch{result={ok:false,error:'network'};}
 const uncertain=!result.ok&&!definitive.has(result.error);
 if(!uncertain)clear();
 return {result,uncertain};
}
