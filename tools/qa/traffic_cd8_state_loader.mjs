// Add an untimed SHA256 over exact numeric state at minute checkpoints and
// the final frame. The trusted tour file is byte-identical on disk.
import {pathToFileURL} from 'node:url';
const main=process.env.CD8_STATE_TOUR_MAIN&&pathToFileURL(process.env.CD8_STATE_TOUR_MAIN).href;
export async function load(url,context,next){
  const result=await next(url,context);
  if(url!==main)return result;
  let source=Buffer.from(result.source).toString('utf8');
  const once=(a,b)=>{if(source.split(a).length!==2)throw Error('Trusted state-tour site moved: '+a);source=source.replace(a,b);};
  once('const frames=minutes*60*20;let overlaps=0,nonFinite=0;',`const cd8state=createHash('sha256');
const scalars=value=>Object.fromEntries(Object.keys(value||{}).sort().filter(k=>value[k]===null||['number','string','boolean'].includes(typeof value[k])).map(k=>[k,value[k]]));
function checkpoint(frame){
 cd8state.update('frame:'+frame+'\\n');
 for(const a of traffic.agents){const state={values:scalars(a),
  next:a.next,prev:scalars(a.prev),movement:scalars(a.movement),exitSlot:scalars(a.exitSlot),
  blockers:Object.fromEntries(['leader','kinematicBlocker','slotBlocker','rollbackBlocker','mergeBlocker','pathBlocker','conflictBlocker','yieldBlocker'].map(k=>[k,a[k]?.audioId??null])),
  mergeOrders:a.mergeOrders?.map(o=>({leader:o.leader.audioId,movement:scalars(o.movement),leaderMovement:scalars(o.leaderMovement)})),
  control:a.controlPassed&&{stop:a.controlPassed.stop,junction:[a.controlPassed.j.x,a.controlPassed.j.z]}};
  cd8state.update(JSON.stringify(state));cd8state.update('\\n');}
}
const frames=minutes*60*20;let overlaps=0,nonFinite=0;`);
  once('  if((f+1)%1200===0){','  if((f+1)%1200===0){checkpoint(f);');
  once('let h=2166136261;','checkpoint(frames);const exactStateHash=cd8state.digest("hex");\nlet h=2166136261;');
  once('const res={tourHash,tourPath,','const res={exactStateHash,stateHashPolicy:"SHA256 exact scalar agent/movement/next/blocker state at every minute and final frame",tourHash,tourPath,');
  return {...result,source};
}
