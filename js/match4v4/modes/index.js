import tug from './tug.js';
import { lt4v4PenaltyEnabled } from '../flag.js';
/* Client mode contract (LT4V4B): default {id, modeId, install?(env), uninstall?(),
 * create(env,start) -> {tick(vals,serverMs),event(vals),key(e)->boolean,
 * frame(dt,serverNow),hud()->descriptor,tutorialSteps()->tableKeys,dispose()}.
 * install is called once per stage lifetime, uninstall when that stage is freed.
 * env={ctx,match:net.match,field,content,tier,isTouch,scene,camera,rig}.
 * start owns mySeat (-1 for spectators), netIds, npcMask, slot and matchRef.
 * HUD descriptor uses content keys/numbers, never arbitrary rendered strings.
 * install may return {participant(start,seat,instance)->pose|null}. The pose
 * {x,y,z,yaw,sit} freezes the local participant and anchors NPC labels; null
 * allows movement. It is read after frame so a mode can change its placement.
 * No placement is implied by a slot or modeId in the shared client.
 * All gameplay keys (including Space/Shift) go to instance.key; common lobby,
 * help/chat/leave keys and local countdown practice are handled by the client.
 * hud() returns {mode,r,b,remaining,timeKey?,statusKey?,vars?,popup?,controls?}.
 * Non-tug modes get common score/time/status and their own controls, with no
 * tug ring/stamina/caller. Each control {key,action,value?,hold?} uses a hud.json
 * content key and dispatches instance.input(action,event,value) on activation.
 * Tug retains its existing richer descriptor. registry injection in createClient
 * accepts the same objects for contract fixtures; production uses createRegistry.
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
