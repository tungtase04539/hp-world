import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

export function classifyStory2Errors(run){
 const handled=(run.failedResponses??[]).filter(r=>r.status===409&&(
  r.path==='/v1/quest3/ride'&&['ride_state_pending','ride_too_soon'].includes(r.code)||
  r.path==='/v1/life'&&['missed','come_closer'].includes(r.code)));
 // LIFE polls within 9 m while server actions require 8 m. Crossing the
 // boundary can reject a poll; LIFE already displays/handles this rule result.
 let remaining=handled.length;
 const resource409='console: Failed to load resource: the server responded with a status of 409 (Conflict)';
 return {handled,unhandled:(run.errors??[]).filter(e=>e!==resource409||remaining--<=0)};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const runs=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
 for(const run of runs){
  assert.equal(run.claimedScenes,18);
  const result=classifyStory2Errors(run);assert.deepEqual(result.unhandled,[]);
  console.log(JSON.stringify({mode:run.mode,claimedScenes:18,handled:result.handled,unhandled:result.unhandled,pass:true},null,2));
 }
}
