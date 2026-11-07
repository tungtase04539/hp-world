import test from 'node:test';
import assert from 'node:assert/strict';
import {createV2Kit} from '../../js/ui/v2kit.js';
import {mountTransportJob,transportMiniGames} from '../../js/jobs4/transport/index.js';
import {fakeDocument} from './g5aK_callers.test.mjs';
import {fixture,tables} from './helpers/g5g_fixture.mjs';
for(const id of ['xe_om','giao_hang','taxi','xe_tai'])for(const lang of ['vi','en'])test(`G5gcFU G4 ${id} ${lang}: REAL kit mount/update/cancel/dispose keeps slots and releases resources`,()=>{
  const f=fixture(),doc=fakeDocument(),host=doc.createElement('main');doc.body.append(host);globalThis.document=doc;
  const kit=createV2Kit({doc,tables,lang,tier:1});let at=0,leave=0;const releases={camera:0,controls:0,bounds:0,scene:0};
  const kind={xe_om:'motorbike',taxi:'car',giao_hang:'bike',xe_tai:'ba_gac'}[id];
  const task=f.plugins.find(p=>p.id===id).makeTask(42,'hoc_viec',{...f.ctx,vehicle:{kind}});
  const ports={kit,lang,task,table:f.table,jobs:tables.jobs,clock:{now:()=>at},vehicle:{observe:()=>({x:0,z:0,v:0,h:0})},emit(){},
    settings:{touch:false,tier:1},onLeave(){leave++;},
    camera:{acquire:()=>({apply(){},release(){releases.camera++;}})},
    scene:{acquire:()=>({update(){},dispose(){releases.scene++;}})},
    controls:{claimContextActions:()=>()=>releases.controls++,onBoundsChange:()=>()=>releases.bounds++,getDriveBounds:({width,height})=>({steering:{x:20,y:height-202,width:212,height:180},throttle:{x:width-232,y:height-207,width:212,height:180}})}};
  const before=doc.listenerCount,api=mountTransportJob(host,ports),root=api.frame.element;
  assert.equal(ports.kit,kit);assert.ok(Object.isFrozen(transportMiniGames));
  const slots=['timer','quality','step','hint','gaugeSide'].map(k=>api.frame.slot(k));
  for(at of [0,503,1009]){api.update();assert.equal(api.state.error,null);assert.equal(api.frame.element,root);}
  for(const [i,k] of ['timer','quality','step','hint','gaugeSide'].entries())assert.equal(api.frame.slot(k),slots[i]);
  assert.equal(root.querySelectorAll('.v2k-shift-timer').length,1);assert.match(api.frame.slot('timer').textContent,/07:59/);
  assert.equal(api.frame.slot('quality').querySelector('.g5t-estimate').textContent,lang==='en'?'Estimate':'Ước tính');
  api.frame.slot('leave').click();assert.equal(leave,1);api.dispose();api.dispose();api.update();
  assert.equal(host.children.length,0);assert.equal(doc.listenerCount,before);assert.deepEqual(releases,{camera:1,controls:1,bounds:1,scene:1});
});
test('G5gcFU G4 unknown job rejects before acquiring kit or gameplay resources',()=>{
  assert.throws(()=>mountTransportJob(null,{task:{jobId:'__proto__'}}),/transport_job_unknown/);
});
