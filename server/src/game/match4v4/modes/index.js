/* Mode interface for LT4V4B:
 * default {id, modeId, inputs:Set, create({seed,seats,slot,startAt,rules}) ->
 * {input(seat,kind,a,b,tJudge,meta), tick(now), snapshot()->i32[<=24],
 * drainEvents()->[{to:'all'|'team0'|'team1'|seat,vals}], phase(),
 * result()->null|{winner,score:[r,b],perSeat:[stats]}, toNpc(seat),toHuman(seat)}}.
 * No sockets, database, wall clock, or talent parameters. Snapshot contains no
 * hidden choices. Optional modules are loaded only under their explicit flag.
 */
import tug from './tug.js';
export async function loadMode(id,{penalty=false,log=null}={}) {
  if(id===1)return tug;
  if(id!==2||!penalty)return null;
  try { const m=(await import('./penalty.js')).default;return m?.modeId===2?m:null; }
  catch(e){log?.warn?.('match4v4 penalty unavailable',{error:e.code||e.message});return null;}
}
