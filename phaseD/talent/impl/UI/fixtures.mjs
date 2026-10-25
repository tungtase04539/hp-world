import {newSolo} from '../../../../js/talent/ui/model.js';
export function fixture(name='level20') {
 const zero={...newSolo(),serverNow:1793000000000};
 const full={...zero,level:20,xp:5800,nextXp:null,earnedPoints:20,unlockedBranches:['trade','drive','craft','social','river','heritage','sport','arts'],milestones:[1,2,3,4,5,6].map(n=>`story.${n}.3.claimed`)};
 if(name==='level0')return zero;
 if(name==='missingGate')return {...full,milestones:[]};
 if(name==='onePoint')return {...full,level:1,earnedPoints:1,xp:100,nextXp:220};
 if(name==='profile')return {...full,nodes:[1,2,3,4,5].map(t=>`trade.t${t}`),spentPoints:10,primaryRole:'trade',roleTitle:{vi:'Chủ hai quán',en:'Two-counter host'},showRoleIcon:true};
 if(name==='readyRespec')return {...full,nodes:['trade.t1'],spentPoints:1,respec:{id:'00000000-0000-4000-8000-000000000001',requestedAt:full.serverNow-604800000,readyAt:full.serverNow,fee:30000}};
 return full;
}
