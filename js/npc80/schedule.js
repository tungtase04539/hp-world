import {gameTime,gameHourFloat} from '../shared/v2/clock.js';
import {npcStateAt} from '../shared/v2/npc_schedule.js';
/** Online reads the existing synchronized clock. Solo uses the same UTC formula. */
export function npcInstant(game,options={}){
 if(typeof options.now==='function')return options.now();
 if(game?.net?.online){const clock=game.net.weatherClock?.();return Number.isFinite(clock?.now)?clock.now:NaN;}
 return Date.now();
}
export function npcTime(game,options={}){
 const at=npcInstant(game,options);return {...gameTime(at),hourFloat:gameHourFloat(at)};
}
export function npcRain(game,options={}){
 if(typeof options.raining==='function')return options.raining()===true;
 const current=game?.weather?.current;return (current?.precipitation??0)>.15;
}
export function scheduleNpc(record,anchors,paths,game,options={}){
 return npcStateAt(record,anchors,paths,npcTime(game,options),{raining:npcRain(game,options),shelter:options.shelter});
}
