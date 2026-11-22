import {crowdStandingClips,standingGesture} from '../npc_standing.js';

export function cityStandingClips(source){
  const clips=crowdStandingClips(source),phone=source.animations.find(c=>c.name==='Phone');
  if(phone&&clips.length)clips.push(standingGesture(phone,clips[0]));
  return clips;
}
