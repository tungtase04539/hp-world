// Eight activity authorities. Evidence is produced by injected trusted services,
// never copied from the intent. A generic {passed:true} is insufficient.
const controllers={
  trade:{service:'quan',phases:['registering','packing','handing_over'],accept:(s,e)=>
    s.plan.stallIds.includes(e.stallId)&&e.sharedAccountBudget===true&&typeof e.orderId==='string'},
  drive:{service:'jobs3',phases:['dispatching','boarding','dropping_off'],accept:(s,e,id)=>
    s.assignments[e.ticketId]===id&&e.vehicleEntitlement===true&&e.seatVerified===true&&e.baselinePinned===true},
  craft:{service:'talent_role',phases:['preparing','cooking','plating','serving'],accept:(s,e)=>
    typeof e.recipeId==='string'&&Number.isFinite(e.timingErrorMs)&&Number.isFinite(e.windowMs)&&
    e.windowMs>0&&Math.abs(e.timingErrorMs)<=e.windowMs&&e.recipeVerified===true},
  social:{service:'talent_role',phases:['welcoming','seating','resolving'],accept:(s,e)=>
    Number.isInteger(e.requests)&&e.requests>=4&&Number.isInteger(e.fulfilled)&&e.fulfilled<=e.requests&&
    e.fulfilled/e.requests>=0.75&&e.presetVerified===true},
  river:{service:'vehicles',phases:['boarding','underway','docking'],accept:(s,e)=>
    e.waterVerified===true&&e.seatVerified===true&&Number.isInteger(e.epoch)&&e.boundOwner===s.ownerId},
  heritage:{service:'life',phases:['gathering','walking','observing'],accept:(s,e)=>
    e.observationVerified===true&&Array.isArray(e.presentMembers)&&
    s.members.every(m=>e.presentMembers.includes(m.accountId))},
  sport:{service:'life',phases:['drawing','semifinals','final','awarding'],accept:(s,e)=>
    typeof e.matchId==='string'&&e.discipline===s.plan.discipline&&e.rulesLocked===true&&e.bracketVerified===true},
  arts:{service:'talent_role',phases:['rehearsing','performing','closing'],accept:(s,e)=>
    Number.isInteger(e.cues)&&e.cues>=4&&Number.isInteger(e.hits)&&e.hits<=e.cues&&
    e.hits/e.cues>=0.7&&e.originalSetVerified===true},
};
export const roleControllers=Object.freeze(controllers);
const proofFields=['service','entityId','verified','passed','activeSeconds','fromMs','toMs','stallId','orderId','sharedAccountBudget',
  'ticketId','vehicleEntitlement','seatVerified','baselinePinned','recipeId','timingErrorMs','windowMs','recipeVerified',
  'requests','fulfilled','presetVerified','waterVerified','epoch','boundOwner','observationVerified','matchId',
  'discipline','rulesLocked','bracketVerified','cues','hits','originalSetVerified'];
export function compactRoleEvidence(instance,evidence) {
  const proof={};
  for(const key of proofFields) {
    const value=evidence[key];
    if(typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value)||typeof value==='string'&&value.length<=160) proof[key]=value;
  }
  if(Array.isArray(evidence.presentMembers)) proof.presentMembers=instance.members.map(m=>m.accountId).filter(id=>evidence.presentMembers.includes(id));
  return proof;
}
export function acceptRoleEvidence(instance,evidence,accountId) {
  const controller=controllers[instance.roleId];
  if(!controller||evidence?.service!==controller.service||!controller.accept(instance,evidence,accountId)) return false;
  instance.activityPhase=controller.phases[instance.roleId==='drive'?(instance.memberSteps[accountId]?.length??0):instance.steps.length]??'done';
  return true;
}
