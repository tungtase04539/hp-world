import test from 'node:test';
import assert from 'node:assert/strict';
import {assessTourAcceptance} from '../tools/qa/tour_content_acceptance.mjs';

const evidence=()=>({
 runs:[false,true].flatMap(online=>[false,true].map(mobile=>({online,mobile,fixture:false,fast:false,resumed:false,publicEntry:true,input:mobile?'touch':'keyboard',complete:true,errors:[],seconds:1800,chapters:Array.from({length:18},(_,i)=>({id:`story.${Math.floor(i/3)+1}.${i%3+1}`,seconds:i*90}))}))),
 checks:{pagesWave7:true,net:true,diagLite:true,diagFull:true,failureBranches:true},
});
test('R-TOUR HIGH: fixture, resume, fast and entry smoke never certify a full journey',()=>{
 for(const change of [{fixture:true},{resumed:true},{fast:true},{chapters:[{id:'story.1.1',seconds:0}]},{publicEntry:false},{complete:false},{failure:'collision'},{errors:['JS error']},{seconds:12.515},{seconds:34*60},{seconds:NaN},{seconds:Infinity},{seconds:-1}]){
  const data=evidence();Object.assign(data.runs[0],change);
  assert.equal(assessTourAcceptance(data).accepted,false,JSON.stringify(change));
 }
});
test('owner timing is an upper bound, with no minimum or padded wait',()=>{
 for(const seconds of [19*60+42,23*60+39,27*60,33*60]){
  const data=evidence();
  for(const run of data.runs){run.seconds=seconds;run.chapters.forEach((chapter,i)=>chapter.seconds=i*seconds/18);}
  assert.equal(assessTourAcceptance(data).accepted,true,`${seconds}s complete journey`);
 }
});
test('R-TOUR HIGH: requires all four configurations, ordered timing and real phone input',()=>{
 assert.equal(assessTourAcceptance(evidence()).accepted,true);
 for(const mutate of [d=>d.runs.pop(),d=>d.runs[1].input='keyboard',d=>d.runs[0].chapters.reverse(),d=>d.runs[0].chapters[1].seconds=NaN,d=>d.runs[0].chapters[17].seconds=1900,d=>d.checks.failureBranches=false]){
  const data=evidence();mutate(data);assert.equal(assessTourAcceptance(data).accepted,false);
 }
});
test('R-TOUR NOTE: traffic/net failures block acceptance even with four completed journeys',()=>{
 const data=evidence();data.checks.net=false;
 assert.deepEqual(assessTourAcceptance(data),{accepted:false,blockers:['net: not passed']});
 assert.equal(assessTourAcceptance().accepted,false);
});
