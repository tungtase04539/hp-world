// Trusted service output only. These fields are NEVER accepted in an intent.
export function validStepEvidence(step,fact,position,{npc=false}={}) {
  if(fact?.verified!==true||fact.kind!==step.kind||!Number.isSafeInteger(fact.completedCount)||fact.completedCount<(step.quantity??1))return false;
  if(npc&&fact.practiceNpc!==true)return false;
  if(step.kind==='inventory') {
    if(!Array.isArray(fact.items)||!fact.items.length||fact.items.some(i=>typeof i.itemId!=='string'||!i.itemId.length||i.itemId.length>160||!Number.isSafeInteger(i.qty)||i.qty<1))return false;
    if(new Set(fact.items.map(i=>i.itemId)).size!==fact.items.length)return false;
    if(step.id==='mission.dinner.step.1'&&fact.items.length!==4)return false;
    return fact.items.reduce((sum,i)=>sum+i.qty,0)>=(step.quantity??1);
  }
  if(step.kind==='checkpoint')return fact.routeVerified===true&&fact.epoch===position.epoch&&fact.room===position.room&&
    ['walk','road','water'].includes(fact.mode)&&(!step.mode||fact.mode===step.mode)&&
    Number.isFinite(fact.speedMps)&&Number.isFinite(fact.maxSpeedMps)&&fact.speedMps>=0&&fact.maxSpeedMps>0&&fact.speedMps<=fact.maxSpeedMps;
  if(step.kind==='act')return fact.timingVerified===true&&fact.inventoryVerified===true;
  return step.kind==='photo'&&fact.originalInGame===true;
}
