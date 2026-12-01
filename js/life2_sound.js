import {createHobbySfx} from './audio/hobby_sfx.js';

const CUES=Object.freeze({bite:'sfx-bite-plop',hook:'strike',catch:'sfx-splash-catch',miss:'sfx-line-snap',stamp:'stamp'});
export function createHobbySound(options={}){
 const sfx=createHobbySfx(options);
 return {play(kind){sfx.play(CUES[kind]);},fish(active,reelRate,tension){sfx.setFish(active,reelRate,tension);},
  destroy(){sfx.stopLoops();sfx.destroy();}};
}
