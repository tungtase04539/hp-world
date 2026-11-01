import test from 'node:test';
import assert from 'node:assert/strict';
import {cellToLocal,localToCell,pickPlane,pickTolerance,acceptsPick,solveFraming} from '../js/act3d/board-math.js';
const grid=(files,ranks,pitchM,kind)=>({files,ranks,pitchM,kind,toFR:c=>[c%files,Math.floor(c/files)],fromFR:(f,r)=>r*files+f});
for(const g of [grid(9,10,.08,'points'),grid(8,8,.075,'squares')])for(const yaw of [0,Math.PI])test('cell roundtrip '+g.kind+' '+yaw,()=>{
 for(let c=0;c<g.files*g.ranks;c++){const p=cellToLocal(g,c,yaw);assert.equal(localToCell(g,p.x,p.z,yaw),c);assert.equal(pickPlane(g,{x:p.x,y:1,z:p.z},{x:0,y:-1,z:0},yaw).cell,c);}
 assert.equal(pickPlane(g,{x:5,y:1,z:0},{x:0,y:-1,z:0},yaw).cell,-1);
 assert.equal(pickPlane(g,{x:0,y:1,z:0},{x:1,y:0,z:0},yaw).cell,-1);
 assert.equal(pickPlane(g,{x:0,y:1,z:0},{x:0,y:1,z:0},yaw).cell,-1);
});
test('screen tolerance',()=>{assert.equal(pickTolerance(20),22);assert.equal(pickTolerance(100),45);assert.ok(acceptsPick(20,0,20));assert.ok(!acceptsPick(23,0,20));});
test('square outer edges cannot wrap into the next rank',()=>{const g=grid(8,8,.075,'squares');assert.equal(localToCell(g,.3,.2625),7);assert.equal(localToCell(g,-.2625,-.3),56);assert.equal(localToCell(g,.301,0),-1);});
for(const [width,height] of [[390,844],[844,390],[1280,720]])for(const game of ['xiangqi','chess'])test('framing '+width+' '+game,()=>{
 const f=solveFraming({width,height,game});assert.ok(f.projectedWidth<=width-f.rail+1);assert.ok(f.projectedHeight<=height-f.top-f.bottom+1);assert.ok(Math.abs(f.fill-f.targetFill)<=.06,JSON.stringify(f));assert.ok(f.distance>=.6&&f.distance<=1.8);
});
