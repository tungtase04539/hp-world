import {GEAR_STALL_PALETTE} from '../shared/life2_gear.js';

// Shared massing kit, metres. The kiosk's T0/T1 proxy is four boxes in one draw call:
// low counter in the front half, wood lip, striped-colour roof and a dark open back.
export function stallBoxes({width,depth,height,tier,proxy=false}){
 const {wood,dark,cream,teal}=GEAR_STALL_PALETTE;
 if(proxy&&tier<=1)return [
  [width-.2,1,.7,0,.5,depth/2-.4,teal],
  [width-.1,.08,.8,0,1.04,depth/2-.4,wood],
  [width,.1,depth+.1,0,height-.05,.05,cream],
  [width-.1,height-.2,.06,0,(height-.2)/2,-depth/2+.05,dark]];
 const boxes=[],put=(w,h,d,x,y,z,color)=>boxes.push([w,h,d,x,y,z,color]);
 const front=depth/2-.22,back=-depth/2+.16;
 put(width-.24,.74,.56,0,.43,front-.28,teal);
 put(width-.12,.09,.7,0,.845,front-.23,wood);
 for(const x of [-width/2+.12,width/2-.12])for(const z of [back,front])put(.075,height-.1,.075,x,(height-.1)/2,z,dark);
 put(width-.16,.13,.1,0,height-.16,front,dark);
 put(width-.16,.13,.1,0,height-.16,back,dark);
 for(let i=0;i<12;i++)put(width/12,.055,depth,-width/2+width/24+i*width/12,height-.028,0,i%2?teal:cream);
 put(width-.3,.08,.1,0,.35,back,dark);
 put(width-.3,.08,.1,0,1.05,back,dark);
 return boxes;
}
