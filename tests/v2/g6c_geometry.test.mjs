import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { shotGeometry } from '../../js/shared/v2/so16/missions.js';
import { shotMetrics, sunAzimuthDeg, encodeShot, decodeShot, SHOT_CODEC } from '../../js/shared/v2/jobs/service/photo_geom.js';
import { sunDirection } from '../../js/skymodel.js';

const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/g6c_geometry.json', import.meta.url)));
const make = () => structuredClone(fixture);
const near = (a,b,e=1e-10) => assert.ok(Math.abs(a-b)<=e, `${a} != ${b}`);

test('G6c geometry golden fixtures consume real G16 vertical-FOV and quaternion horizon', () => {
  for (const row of fixture.cases) {
    const {task,shot}=make();Object.assign(shot.camera,row.camera);
    const actual=shotMetrics(task,shot,{poseIndex:0,tripod:false});
    assert.equal(actual.subjectRow,row.subjectRow,row.id);
    if(row.fill!==undefined) near(actual.subjectFill,row.fill);
    if(row.rollDeg!==undefined) near(actual.horizonDeg,row.rollDeg);
    assert.equal(Object.isFrozen(actual),true);
    for(const v of Object.values(actual))if(typeof v==='number')assert.ok(Number.isFinite(v));
  }
  const {task,shot}=make(), g=shotGeometry(shot,task.subject,{aspect:shot.width/shot.height}),m=shotMetrics(task,shot);
  near(m.subjectFill,g.fill);near(m.horizonDeg,g.rollDeg);
  const wide=shotMetrics(task,{...shot,width:3200});near(wide.subjectFill,m.subjectFill);
});

test('G6c light uses camera backward +Z toward photographer: concrete sun/front/back, 60/120 and wrap', () => {
  for(const hour of [6.5,11.75,17.5,23.9]) {
    const sun=sunDirection(hour);near(sunAzimuthDeg(hour),((Math.atan2(sun[0],sun[2])*180/Math.PI)%360+360)%360);
    for(const [delta,expected] of [[0,'xuoi'],[59.999,'xuoi'],[60,'nghieng'],[120,'nghieng'],[120.001,'nguoc'],[180,'nguoc'],[-60,'nghieng'],[360,'xuoi']]) {
      const {task,shot}=make();task.gameHour=hour;
      const yaw=(sunAzimuthDeg(hour)+delta)*Math.PI/180;
      Object.assign(shot.camera,{x:5*Math.sin(yaw),z:5*Math.cos(yaw),qx:0,qy:Math.sin(yaw/2),qz:0,qw:Math.cos(yaw/2)});
      assert.equal(shotMetrics(task,shot).lightClass,expected,`${hour}/${delta}`);
    }
  }
});

test('G6c background and every group target use G16 in-frame cones, including portrait and behind', () => {
  const {task,shot}=make();task.brief.backgroundRequired=true;
  assert.equal(shotMetrics(task,shot).backgroundInFrame,true);
  task.background.x=100;assert.equal(shotMetrics(task,shot).backgroundInFrame,false);
  task.background.z=20;assert.equal(shotMetrics(task,shot).backgroundInFrame,false);
  task.subjects.push({...task.subject,id:'outside',x:12});
  assert.equal(shotMetrics(task,shot).subjectRow,false);
  assert.equal(shotMetrics(task,{...shot,subjectCount:2}).subjectRow,false);
  assert.equal(shotMetrics(task,{...shot,width:360,height:640}).subjectRow,false);
});

test('G6c bounded shot codec round trips signed world extremes and every complete envelope <=256 UTF-8 bytes', () => {
  for(const sign of [-1,1]) {
    const {shot}=make();const x=sign*SHOT_CODEC.coordinateMaxCm/100;
    Object.assign(shot.camera,{x,y:x,z:x,qx:-.5,qy:-.5,qz:-.5,qw:-.5,fov:179.99});shot.position={x,y:x,z:x};shot.width=shot.height=SHOT_CODEC.dimensionMax;
    const payload=encodeShot(shot,5);assert.notEqual(payload.ok,false);
    const event={atMs:480000,reactionMs:480000,kind:'shot',payload};
    assert.ok(Buffer.byteLength(JSON.stringify(event),'utf8')<=256);
    assert.deepEqual(Object.keys(payload),['s','c','p','wh']);
    const decoded=decodeShot(payload);near(decoded.camera.x,x);near(Math.hypot(...['qx','qy','qz','qw'].map(k=>decoded.camera[k])),1);
    assert.equal(decoded.width,shot.width);assert.equal(decoded.position.z,x);
    assert.equal('blob' in decoded,false);assert.equal('tags' in decoded,false);assert.equal('photoId' in decoded,false);
  }
  const {shot}=make();
  for(const mutate of [s=>s.camera.x=Infinity,s=>s.camera.fov=180,s=>s.position.y=NaN,s=>s.width=0,s=>s.camera.qw=0]) {
    const s=structuredClone(shot);mutate(s);assert.equal(encodeShot(s,1).ok,false);
  }
  const p=encodeShot(shot,1);
  for(const mutate of [p=>p.c[0]=2**31,p=>p.c[3]=.2,p=>p.c.fill(0,3,7),p=>p.wh[0]=-1,p=>p.quality=1.25,p=>p.s=6]) {
    const v=structuredClone(p);mutate(v);assert.equal(decodeShot(v).ok,false);
  }
});

test('G6c exact fill, roll and zoom tolerance boundaries are evaluated after transport quantization', () => {
  const {task,shot}=make();
  for(const fill of [.3,.6]) {
    const fov=60, distance=task.subject.subjectRadiusM/Math.tan(fill*fov*Math.PI/360);
    shot.camera.z=distance;const wire=decodeShot(encodeShot(shot,1));
    const m=shotMetrics(task,wire);const g=shotGeometry(wire,task.subject,{aspect:wire.width/wire.height});
    near(m.subjectFill,g.fill);assert.equal(m.sizeRow,g.fill>=.3&&g.fill<=.6);
  }
  for(const roll of [1.499,1.5,1.501]) {
    shot.camera.z=5;shot.camera.qz=Math.sin(roll*Math.PI/360);shot.camera.qw=Math.cos(roll*Math.PI/360);
    const wire=decodeShot(encodeShot(shot,1)),m=shotMetrics(task,wire);
    assert.equal(m.levelRow,m.horizonDeg<=task.geometry.maxRollDeg);
  }
  for(const mm of [23.99,24,24.01,84.99,85,85.01]) {
    shot.camera.fov=2*Math.atan(task.geometry.sensorHeightMm/(2*mm))*180/Math.PI;
    const m=shotMetrics(task,decodeShot(encodeShot(shot,1)));
    assert.equal(m.zoomRow,m.zoomMm>=task.zoom.minMm&&m.zoomMm<=task.zoom.maxMm);
  }
});
