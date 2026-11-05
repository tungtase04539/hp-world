import { definePlugin } from '../../../js/shared/v2/jobs_api.js';
export const dummyPlugin=definePlugin({id:'banh_mi_que',group:'food',roles:['cook'],makeTask:(seed,rank)=>({seed,rank,durationS:240,target:seed%7}),score:(events,task)=>({quality:events.every(e=>e.value===task.target)?1.3:.7,valid:true,flags:[]}),minDurationS:task=>task.durationS});
export const goodEvents=task=>[0,60010,120040,180020,240000].map(atMs=>({atMs,reactionMs:180,value:task.target}));
