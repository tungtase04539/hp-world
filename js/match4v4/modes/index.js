import tug from './tug.js';
import { lt4v4PenaltyEnabled } from '../flag.js';
/* Client mode contract (LT4V4B): default {id, modeId, install?(env), uninstall?(),
 * create(env,start) -> {tick(vals,serverMs),event(vals),key(e)->boolean,
 * frame(dt,serverNow),hud()->descriptor,tutorialSteps()->tableKeys,dispose()}.
 * install is called once per stage lifetime, uninstall when that stage is freed.
 * env={ctx,match:net.match,field,content,tier,isTouch,scene,camera,rig}.
 * start owns mySeat (-1 for spectators), netIds, npcMask, slot and matchRef.
 * HUD descriptor uses content keys/numbers, never arbitrary rendered strings.
 * A null export means unavailable; no penalty edge is requested with its flag off.
 */
export async function createRegistry(search='') {
  const modes=[tug];
  if(lt4v4PenaltyEnabled(search)){
    const {default:penalty}=await import('./penalty.js');
    if(penalty)modes.push(penalty);
  }
  return modes;
}
export function checkMode(mode) {
  return !!mode&&typeof mode.id==='string'&&Number.isInteger(mode.modeId)&&typeof mode.create==='function';
}
