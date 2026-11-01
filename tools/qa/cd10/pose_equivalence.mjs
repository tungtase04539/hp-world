// Exact arithmetic equivalence for the cached presentation basis, not timing.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [before,after,out]=process.argv.slice(2);
const old=(await import(pathToFileURL(before+'/js/traffic_pose.js'))).advanceTrafficPose;
const next=(await import(pathToFileURL(after+'/js/traffic_pose.js'))).advanceTrafficPose;
const captures=JSON.parse(fs.readFileSync(new URL('../../../tests/net/fixtures/traffic_cd10_motion.json',import.meta.url)));
const hash=createHash('sha256');let samples=0;
function replay(states){
  const a={},b={};
  for(const state of states){
    Object.assign(a,state);Object.assign(b,state);
    const x=old(a,.05),y=next(b,.05);
    for(const k of Object.keys(x))assert.equal(y[k],x[k],`sample ${samples} field ${k}`);
    assert.equal(y.sh,Math.sin(y.h));assert.equal(y.ch,Math.cos(y.h));
    hash.update(JSON.stringify(x));samples++;
  }
}
for(const event of captures.events)replay([event.before,event.after]);
replay([{type:'bike',e:1,dir:0,s:0,x:-0,z:-0,h:-0,v:4},
  {type:'bike',e:1,dir:0,s:.1,x:0,z:.1,h:-0,v:4}]);
replay(Array.from({length:10},()=>({type:'bike',e:1,dir:0,s:0,x:-0,z:-0,h:-0,v:0,holdReason:'red'})));
for(const tinyProgress of [0,1e-9])replay(Array.from({length:1000},(_,i)=>({
  type:'bike',e:1,dir:0,s:20+i*tinyProgress,x:100,z:120,h:1.2,v:0,holdReason:'red'})));
for(const speed of [0,.1,4,12]){
  const states=[];
  for(let i=0;i<5000;i++){
    const held=i%100<35,t=i*.05,progress=held?Math.floor(i/100)*100:i;
    states.push({type:'bike',e:1,dir:0,s:progress*.05*speed,x:80+Math.sin(t*.3)*2+progress*.01*speed,
      z:60+Math.cos(t*.3)*2,h:Math.sin(t)*2+(i%71===0?Math.PI:0),v:held?0:speed,holdReason:held?'red':null});
  }
  replay(states);
}
const result={before,after,samples,allPoseFieldsEqual:true,poseHash:hash.digest('hex')};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
