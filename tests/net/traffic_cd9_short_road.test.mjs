import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRoadGraph} from '../../js/roadgraph.js';
import {createJunctionControl} from '../../js/traffic_control.js';
function setup(length){
 const graph=buildRoadGraph([{c:'r',pts:[[0,0],[length,0]]}]),jc=createJunctionControl(graph);
 const vehicle=(id,dir=0)=>({type:'car',kind:'sedan',audioId:id,e:0,dir,s:20,latCur:1.5,lat01:.5,lane:0,lanes:1,v:0});
 return {graph,jc,vehicle};
}
test('a short isolated road admits its first resident and excludes an opposing return conflict',()=>{
 const {jc,vehicle}=setup(40),a=vehicle(1),b=vehicle(2,1);
 assert.equal(jc.spawnAllowed(a),true);jc.noteSpawn(a);assert.equal(jc.spawnAllowed(b),false);
 a.dir=1;assert.equal(jc.spawnAllowed(b),false,'changing direction does not drop the resident');
 a.kill=true;assert.equal(jc.spawnAllowed(b),true,'a retired resident releases capacity');
});
test('long isolated roads retain simultaneous occupants and pedestrians do not take a vehicle slot',()=>{
 const long=setup(120),a=long.vehicle(1),b=long.vehicle(2,1);
 assert.equal(long.jc.spawnAllowed(a),true);long.jc.noteSpawn(a);assert.equal(long.jc.spawnAllowed(b),true);
 const short=setup(40),ped={...short.vehicle(3),type:'walk'};short.jc.prepare([ped],0);
 assert.equal(short.jc.spawnAllowed(short.vehicle(4)),true);
});
