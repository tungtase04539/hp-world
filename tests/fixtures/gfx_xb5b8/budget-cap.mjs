import {world} from '../gfx_xb5b3/pavement.mjs';
import {STREET_RULES} from '../../../js/gfx/street/street_data.js';
export function budgetFixture(){
 const input={...world({count:1,length:60,hour:null,frontages:false}),poleI:[],spans:[]};
 return {input,cells:['0:0'],expectedCells:['0:0'],mutatePlan(plan){
  const cap=STREET_RULES.caps.instances[plan.profile].clutter;
  if(!plan.items.length)throw Error('Mutation fixture requires a profile with clutter');
  return {...plan,items:Array.from({length:cap*2},(_,i)=>({...plan.items[0],id:'cap-mutation/'+i}))};
 }};
}
