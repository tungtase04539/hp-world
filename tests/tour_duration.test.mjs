import test from 'node:test';
import assert from 'node:assert/strict';
import {recordTourDuration} from '../tools/qa/tour_duration.mjs';

test('duration observer accepts a complete tour up to 33 minutes, with no minimum',async()=>{
 const prior={document:globalThis.document,performance:globalThis.performance,MutationObserver:globalThis.MutationObserver,window:globalThis.window};
 try{
  globalThis.document={body:{},querySelector:()=>null};
  globalThis.MutationObserver=class{observe(){}disconnect(){}};
  globalThis.window={};let elapsed=0;
  Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>elapsed}});
  const page={evaluate:async(fn,arg)=>fn(arg)};
  for(const [seconds,fixture,complete,expected]of [[1200,false,true,true],[1980,false,true,true],[1980.001,false,true,false],[1200,true,true,false],[1200,false,false,false]]){
   elapsed=0;const clock=await recordTourDuration(page,{fixture});
   window.__tourDuration.rows=Array.from({length:complete?6:5},(_,i)=>({quest:`story.${i+1}.3`,status:'claimed'}));
   elapsed=seconds*1000;const result=await clock.finish();
   assert.equal(result.withinTarget,expected,JSON.stringify({seconds,fixture,complete}));
   assert.deepEqual(result.targetMinutes,[0,33]);
  }
 }finally{for(const key of Object.keys(prior))Object.defineProperty(globalThis,key,{configurable:true,writable:true,value:prior[key]});}
});
