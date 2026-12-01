import {frontageInput} from '../gfx_xb5b2/frontages.mjs';
import {createDressingState} from '../../../js/gfx/street/context.js';
export {frontageInput};
export function finalizerState(count=2400){
 const state=createDressingState(frontageInput({count:1}).input);
 state.items=Array.from({length:count},(_,i)=>({id:'fixture/'+String(i).padStart(5,'0'),pass:4,kind:'clutter',bucket:'clutter',
  cell:i+':0',pose:{x:i*300+10,y:2,z:10,yaw:0},count:1,extra:{optional:undefined,nested:[i,-0,'x']}}));
 return state;
}
export function envelopeInput(width,reads){
 const original=frontageInput({count:4}).input,S=original.sides[0],far=Array.from({length:2048},()=>({
  get x(){reads.n++;return 100000;},get z(){reads.n++;return 100000;},kind:0}));
 const input={...original,poleI:[...far,{x:3+width/2,z:8.5,kind:0,S}],poleLampI:[],trafoI:[],obstHit:()=>false,onCarriage:()=>false};
 const state=createDressingState(input),id='late-hit',group={id,S,rows:[{id,pass:4,pose:{x:3,y:2,z:8,yaw:0},body:{min:[-width/2,0,0],max:[width/2,.5,.5]}}]};
 return {state,group};
}
