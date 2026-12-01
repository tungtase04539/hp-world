import {jobShifts} from '../../club_cups.js';
import {TOUR_ENTRIES} from '../../../../../js/shared/v2/jobs/service/design.js';

const resolve=value=>typeof value==='function'?value():value;
export function afterCommitOnce(callbacks){
  let used=false;
  return async()=>{if(used)return;used=true;for(const fn of callbacks)await fn();};
}
export async function readI1So(q,account){
  const rows=(await q.query('SELECT entry_id,entry FROM v2_so_entry WHERE account_id=$1',[account])).rows;
  return {entries:Object.fromEntries(rows.map(r=>[r.entry_id,r.entry]))};
}
/** G16 is the sole writer. Never enter so.state() (a new tx) from a producer q. */
export function createI1Collection({so,service}={}){
  const authority=()=>{const s=resolve(so);if(typeof s?.confirm!=='function')throw Error('i1_so_unavailable');return s;};
  const onCatches=async(q,account,catches)=>{
    const callbacks=[];
    for(const c of catches){
      const result=await authority().confirm(account,c.soId,{kind:'catch',weightG:c.weightG},q);
      if(result.afterCommit)callbacks.push(result.afterCommit);
    }
    return callbacks.length?afterCommitOnce(callbacks):undefined;
  };
  async function writeFood(q,account,before,next){
    const callbacks=[],kinds={tim:'find',nem:'taste',hoc:'cook'};
    for(const [id,entry]of Object.entries(next.entries??{}))for(const stamp of Object.keys(kinds)){
      if(!Number.isSafeInteger(entry.stamps?.[stamp])||Number.isSafeInteger(before.entries?.[id]?.stamps?.[stamp]))continue;
      const result=await authority().confirm(account,id,{kind:kinds[stamp],stamp},q);
      if(result.afterCommit)callbacks.push(result.afterCommit);
    }
    return {afterCommit:afterCommitOnce(callbacks)};
  }
  const soProvider=async(q,id)=>{
    const state=await readI1So(q,id),allowed=new Set(TOUR_ENTRIES.map(r=>r.id));
    return Object.values(state.entries).filter(e=>e.state==='confirmed'&&allowed.has(e.id)).map(e=>e.id);
  };
  const fishCatches=async(q,args)=>{
    const s=resolve(service);if(typeof s?.fishCatches!=='function')throw Error('i1_fish_source_unavailable');
    // G6 publishes grams as weightG; G17's fishScore calls the same quantity
    // massG. Read the committed source once; do not fabricate catch identities.
    return (await s.fishCatches(q,args)).map(({weightG,...row})=>({...row,massG:weightG}));
  };
  return Object.freeze({onCatches,writeFood,soProvider,read:readI1So,sources:Object.freeze({jobShifts,fishCatches})});
}
