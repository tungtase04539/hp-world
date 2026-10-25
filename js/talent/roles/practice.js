import {roleStrings} from './strings.js';
// Local free practice has no inventory, wallet, progression, rank or merit API.
export function createRolePractice(definition,{now=()=>performance.now()}={}) {
  let step=0,startedAt=null,ended=false;
  return {
    start(){step=0;ended=false;startedAt=now();return this.state();},
    perform(stepId){
      if(ended||startedAt===null||definition.steps[step]?.id!==stepId) return {ok:false,code:'not_eligible'};
      step++;ended=step===definition.steps.length;return {ok:true,...this.state()};
    },
    state(){return {mode:'practice',label:{vi:'Chơi thử tại máy',en:'Local practice'},roleId:definition.id,
      step,ended,elapsedMs:startedAt===null?0:Math.max(0,now()-startedAt),ranked:false,merit:0,xp:0,money:0};},
    leave(){ended=true;},
  };
}
