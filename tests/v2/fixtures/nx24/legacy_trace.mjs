import {createSoloAdapter,commandBody,SOLO_KEY} from '../../../../js/talent/ui/model.js';
import {SOLO_SAVE_KEY} from '../../../../js/quest3_solo_tutorial.js';
import {catalog,claims,memory,talent,seeded,progress} from './solo.mjs';

export async function legacyTrace(options) {
 const trace=[];
 for(const kind of ['fresh','legacy','v2','forged','saved-v2','practice','quota','reset']){
  const initial=talent(),storage=kind==='fresh'?memory():seeded([
   progress(kind==='v2'?claims.find(c=>c.chapter==='ch1').lastQuestId:'story.1.3')]);
  if(kind==='forged'){
   const box=JSON.parse(storage.data.get(SOLO_SAVE_KEY));box.checksum='00000000';storage.data.set(SOLO_SAVE_KEY,JSON.stringify(box));
  }
  if(kind==='saved-v2')storage.data.set(SOLO_KEY,JSON.stringify(talent({nodes:['trade.t1'],spentPoints:1,
   milestones:['v2.chapter.1.done','v2.chapter.2.done'],unlockedBranches:['trade','social']})));
  if(kind==='quota')storage.setItem=()=>{throw Error('quota');};
  const adapter=createSoloAdapter(storage,catalog,initial,options),states=[await adapter.state()];
  if(kind==='practice')states.push(await adapter.practice());
  const s=await adapter.state();
  const commands=[];
  for(const [i,[command,payload]] of [['choose_branch',{branchId:'craft'}],['learn',{nodeId:'trade.t1'}],
   ['learn',{nodeId:'trade.t2'}],['set_primary',{branchId:'trade'}],['set_icon',{visible:false}],['respec_apply',{}]].entries()){
   const current=await adapter.state();
   commands.push(await adapter.command(commandBody(current,command,payload,`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`)));
  }
  if(kind==='reset')storage.data.set(SOLO_KEY,JSON.stringify(talent({revision:12})));
  states.push(s,await adapter.state());
  trace.push({kind,states,commands,reads:storage.reads,writes:storage.writes,stored:[...storage.data]});
 }
 return trace;
}
