import {seeded} from './rng.js';
export function createNpc(seed,seat) {
  const random=seeded((seed ^ Math.imul(seat+1,0x9e3779b9))>>>0); let recovering=false;
  return {beat(stamina,streak) {
    if(stamina<20)recovering=true; if(stamina>=60)recovering=false;
    if(recovering && streak<3)return {brace:true,dt:null};
    if(streak>=3)return {brace:false,dt:null}; // explicit release resets the streak
    const r=random(),sign=random()<.5?-1:1;
    return {brace:false,dt:sign*(r<.15?random()*80:r<.7?81+random()*99:181+random()*100)};
  }};
}
