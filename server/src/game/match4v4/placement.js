// Shared field data is the sole source of physical match footprints. Penalty
// starts with captains at kick/keep and the six other seats at waiting points;
// LT4V4B owns later order/turn animations and any additional role transitions.
import {TUG,PENALTY} from '../../../../js/shared/match4v4/field.js';
export function standPoint(mode,slot,seat){
  if(mode===2){const p=PENALTY[slot];return seat===0?p.kicker:seat===4?p.keeper:p.waiting[(seat>>2)*3+(seat%4)-1];}
  return TUG[slot].teams[seat>>2][seat%4];
}
export const playRectangle=(mode,slot)=>(mode===2?PENALTY:TUG)[slot].play;
