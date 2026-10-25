// Invariants are checked here as well as in legacy adapters. No prices or wages.
export function validateRolePlan(roleId,plan) {
  if(!plan || plan.verified!==true || plan.roleId!==roleId) return false;
  if(roleId==='trade') return Array.isArray(plan.stallIds)&&plan.stallIds.length===2 && new Set(plan.stallIds).size===2 &&
    plan.stockScope==='account' && plan.capScope==='account' && plan.npcScope==='account' &&
    plan.dailyCap===18000 && plan.npcIntervalMs>=30000;
  if(roleId==='drive') return plan.ticketCount===4 && Array.isArray(plan.ticketIds)&&plan.ticketIds.length===4&&new Set(plan.ticketIds).size===4&&plan.vehicleEntitlementsVerified===true;
  if(roleId==='craft') return ['meal','handcraft'].includes(plan.activity) &&
    plan.items?.length>0 && plan.items.every(i=>typeof i.itemId==='string'&&Number.isInteger(i.qty)&&i.qty>0) &&
    plan.hostConsent===true && (plan.activity==='handcraft'||plan.portions===4);
  if(roleId==='social') return Number.isInteger(plan.npcGuests)&&plan.npcGuests>=4 && plan.npcGuests<=8 && plan.inviteCooldownMs>=60000 && plan.blockChecked===true;
  if(roleId==='river') return plan.riverVerified===true && plan.boatBound===true && plan.seats===4;
  if(roleId==='heritage') return Number.isFinite(plan.distanceM)&&plan.distanceM>=300&&plan.distanceM<=1000;
  if(roleId==='sport') return ['chess','shuttle','relay'].includes(plan.discipline) && plan.bracketVerified===true && plan.rulesLocked===true;
  if(roleId==='arts') return plan.originalSets>=1 && plan.originalSets<=3 && plan.venueVerified===true && plan.audioOptIn===true;
  return false;
}
