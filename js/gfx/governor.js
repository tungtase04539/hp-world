export const DEMOTION_KEY = 'hp3d.gfx.profile.v1';
export function readDemotion(storage, gpu) {
  try { const row=JSON.parse(storage.getItem(DEMOTION_KEY));return row?.demoted===true && row.gpu===gpu && Number.isFinite(row.at) ? row : null; }
  catch { return null; }
}
/** Session-only T2M -> T1. Resolution is exhausted before this is considered. */
export function createGovernor({ profile='T1', gpu='', storage, now=Date.now } = {}) {
  let current=typeof profile==='string'?profile:profile.id, since=null, demoted=false, overBudgetAtFloor=false;
  function push({scale,floor,overBudget,cpuBound}) {
    const at=now(), atFloorOver=Number.isFinite(scale)&&Number.isFinite(floor)&&scale<=floor+1e-6&&!!overBudget;
    const exhausted=atFloorOver&&!cpuBound;
    overBudgetAtFloor=current==='T1'&&atFloorOver;
    if(current!=='T2M') { since=null;return current; }
    if(!exhausted){since=null;return current;}
    if(since===null)since=at;
    if(at-since>=10000){
      current='T1';demoted=true;overBudgetAtFloor=true;
      try{storage.setItem(DEMOTION_KEY,JSON.stringify({demoted:true,gpu,at}));}catch{}
    }
    return current;
  }
  return {push,get profile(){return current;},get demoted(){return demoted;},get overBudgetAtFloor(){return overBudgetAtFloor;},get atFloorSince(){return since;}};
}
