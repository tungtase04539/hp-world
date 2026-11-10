import fs from 'node:fs';
import assert from 'node:assert/strict';
import {placeStreetAsync} from '../../js/gfx/street/place.js';
import {frontageInput} from '../../tests/fixtures/gfx_xb5b2/frontages.mjs';
let ticks=0,pauses=0;const slices=[];
const {input}=frontageInput({count:256,use:'cafe',hour:10,callbacks:{obstHit:()=>{ticks+=5;return false;}}});
let error=null;
try{await placeStreetAsync(input,{now:()=>ticks,yieldTask:async()=>{pauses++;},onSlice:row=>slices.push(row)});}
catch(e){error=String(e);}
const result={diagnosticOnly:true,fixture:{count:256,use:'cafe',hour:10,probeMs:5},hardLimitMs:300,error,pauses,slices,
 plannerPass:error===null};
fs.writeFileSync('jobs-out/GBG2/planner-injected.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
assert.match(error??'',/Street planning slice 320\.00ms exceeds 300ms/,'unchanged proposed repro must expose the unsliced producer');
