import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createCamera} from '../tools/promo/camera.mjs';
import {finalSchoolShot} from '../tools/promo/school/v3.mjs';
import {openingProfile,openingPose} from '../tools/promo/school/opening.mjs';
import {shotPositions} from '../tools/promo/school/scene.mjs';

const base=process.env.F01_BASE_REF;
const read=f=>base?execFileSync('git',['show',base+':'+f],{encoding:'utf8',timeout:10000}):fs.readFileSync(f,'utf8');
const original=JSON.parse(read('tools/promo/film_tri_an_30s.json')).shots[0];
const shot=base?original:finalSchoolShot(original);
const camera=createCamera(shot.camera,{duration:5,aspect:.75,ground:()=>2});
const poses=Array.from({length:300},(_,i)=>camera.at(i/60));
const speed=poses.slice(1).map((p,i)=>Math.hypot(...p.pos.map((v,k)=>v-poses[i].pos[k])));
const cruise=Math.max(...speed);

test('one continuous opening decelerates below three percent by frame 285',()=>{
  assert.ok(speed[284]/cruise<=.03,`frame285/cruise=${speed[284]/cruise}`);
  assert.ok(speed[0]/cruise>=.15,'starts with gentle drift');
  assert.ok(speed.at(-1)/cruise<.001,'cut is at rest');
});
test('opening has no speed kick, reversal or lateral sweep',()=>{
  assert.ok(Math.max(...speed.slice(1).map((s,i)=>Math.abs(s-speed[i])/cruise))<=.04);
  for(let i=1;i<poses.length;i++)assert.ok(poses[i].pos[0]<=poses[i-1].pos[0]+1e-9);
  const yaws=poses.filter(p=>p.pos[0]<-198.25).map(p=>Math.atan2(p.look[0]-p.pos[0],p.look[2]-p.pos[2]));
  assert.ok((Math.max(...yaws)-Math.min(...yaws))*180/Math.PI<=12);
  const pitch=poses.map(p=>Math.atan2(p.look[1]-p.pos[1],Math.hypot(p.look[0]-p.pos[0],p.look[2]-p.pos[2])));
  for(let i=1;i<pitch.length;i++)assert.ok(pitch[i]<=pitch[i-1]+1e-10,'pitch never reverses');
});
test('four Bezier controls, steady gate passage and smooth angular acceleration',()=>{
  assert.equal(shot.camera.openingSmooth,true);
  assert.equal(shot.camera.path.length,4);
  const p=openingProfile();assert.ok(p.gateFrame>125&&p.gateFrame<140);
  for(let i=125;i<180;i++)assert.ok(Math.abs(speed[i]/cruise-1)<.001);
  assert.ok(p.maxAngularStepDegrees<.002);
  assert.equal(poses[0].pos[1],3.7);assert.ok(Math.abs(poses.at(-1).pos[1]-4.6)<1e-10);
});
test('all actors clear the entire camera rail, clocks and roster stay approved',()=>{
  for(let frame=140;frame<300;frame++) {
    const p=openingPose(frame).pos,rows=shotPositions('f01_cong_mo',128,frame/60);
    assert.equal(rows.length,128);
    for(const a of rows)assert.ok(Math.hypot(a.x-p[0],a.z-p[2])>1.35,`actor at lens frame ${frame}`);
  }
  const {camera:old,labels:oldLabels,...kept}=original,{camera:updated,labels:labels,...actual}=finalSchoolShot(original);
  assert.deepEqual(actual,kept);
});
test('welcoming actors walk aside before the lens arrives and settle without overlapping',()=>{
  const middle=shotPositions('f01_cong_mo',128,.7),end=shotPositions('f01_cong_mo',128,2);
  for(const i of [...Array.from({length:15},(_,j)=>40+j),...Array.from({length:16},(_,j)=>64+j)]) {
    assert.ok(middle[i].spd>.5,'step has a walking animation');assert.equal(end[i].spd,0);
    for(let j=40;j<80;j++)if(i!==j&&(j<55||j>=64))
      assert.ok(Math.hypot(end[i].x-end[j].x,end[i].z-end[j].z)>.65,`actors ${i}/${j} overlap`);
  }
});
