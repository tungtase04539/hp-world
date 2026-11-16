await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
const {PerspectiveCamera,Vector3}=await import('three');
const {SITE}=await import('../../js/nq/site.js');
const {classPhotoSlots,classPhotoCamera}=await import('../../js/nq/classphoto/slots.js');

test('NQTT3F class fills the fixed photo with every hand and foot clear of the frame bar',()=>{
  const cfg=classPhotoCamera(SITE,16/9),camera=new PerspectiveCamera(cfg.fov,cfg.aspect,.1,400);
  camera.position.set(cfg.x,cfg.y,cfg.z);camera.lookAt(cfg.target.x,cfg.target.y,cfg.target.z);camera.updateMatrixWorld(true);
  const projected=[];
  for(const slot of classPhotoSlots(SITE))for(const x of [-.65,.65])for(const z of [-.45,.45])for(const y of [0,1.95]){
    const p=new Vector3(slot.x+Math.cos(slot.yaw)*x+Math.sin(slot.yaw)*z,slot.y+y,slot.z-Math.sin(slot.yaw)*x+Math.cos(slot.yaw)*z).project(camera);
    assert.ok(Math.abs(p.x)<.92,'hands keep a horizontal margin');
    assert.ok(p.y<.92&&p.y>-.80,'heads and feet clear the frame bar');projected.push(p);
  }
  const top=Math.max(...projected.map(p=>p.y)),bottom=Math.min(...projected.map(p=>p.y));
  assert.ok(top-bottom>1.0,'the group occupies over half the image height');
  assert.ok(bottom<-.5,'feet reach the lower part of the image');
});
