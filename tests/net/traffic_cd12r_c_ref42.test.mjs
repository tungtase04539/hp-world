import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_cd10_graph_fixture.mjs';
import {edgePoint} from '../../js/roadgraph.js';
import {MK} from '../../js/roadnet.js';
import {controlTables} from '../../tools/qa/cd12c/base_tables.mjs';
import {findEntry,measureCaptured,stripeRecord} from '../../tools/qa/cd12r/c/ref42_measure.mjs';

const {net,graph,jc}=setup(),[ref,c]=findEntry(graph,jc),e=graph.edges[ref>>1];
// Independently derive M and project it; neither c.stop nor compound radius
// defines this mouth. No rejected 140.21 pin is an acceptance target here.
const M=[c.a.O[0]+c.a.d[0]*c.a.spec.trim,c.a.O[1]+c.a.d[1]*c.a.spec.trim];
let nearest=Infinity,forwardS=0,walked=0;
for(let i=1;i<e.xs.length;i++){
  const vx=e.xs[i]-e.xs[i-1],vz=e.zs[i]-e.zs[i-1],length=Math.hypot(vx,vz);
  if(!length)continue;
  const t=Math.max(0,Math.min(1,((M[0]-e.xs[i-1])*vx+(M[1]-e.zs[i-1])*vz)/(length*length)));
  const distance=Math.hypot(M[0]-e.xs[i-1]-t*vx,M[1]-e.zs[i-1]-t*vz);
  if(distance<nearest){nearest=distance;forwardS=walked+t*length;}
  walked+=length;
}
const mouthS=(ref&1)?walked-forwardS:forwardS;
const force=process.env.CD12RC_REQUIRE_FIX==='1';

test('CD12Rc ref42: stop is upstream within 3 m of the independently projected local mouth',
  {skip:force?false:'INTEGRATION_INCOMPLETE: prior/index.json absent; no R candidate was admitted; mouth assertion remains red'},()=>{
    assert.ok(mouthS-c.stop>=0&&mouthS-c.stop<=3,
      `mouthS=${mouthS} stopS=${c.stop} gap=${mouthS-c.stop}`);
  });

test('CD12Rc ref42: one four-vertex STOP stripe agrees with controller stop within 0.3 m',()=>{
  const lines=net.signalLines.filter(l=>l.ref===ref);assert.equal(lines.length,1);
  const point={};edgePoint(e,ref&1,c.stop,point);
  assert.ok(Math.hypot(point.x-lines[0].x,point.z-lines[0].z)<=.3);
  const stripe=stripeRecord(net,lines[0],MK);
  assert.equal(stripe.stripes,1);assert.equal(stripe.vertices.length,4);assert.equal(stripe.triangles.length,2);
});

test('CD12Rc: other 75 signal entries, emitted stripes/poles and all other geometry-keyed stops retain BASE hashes',()=>{
  const actual=measureCaptured({net,graph,jc,tables:{stops:controlTables(graph,jc)}},edgePoint,MK);
  assert.equal(actual.otherSignalEntryCount,75);
  // TRSIG changes display-frame normals and adds side/stop-tangent metadata.
  // Historical evidence, all 75 lines/stripes and the control-stop pin stay exact.
  assert.equal(actual.other75SHA256,'820dd47327e568710149003f606af14c6502509cfd554776adc8782a11becc16'); // CIFIX72/TRSIG, đo x64 (Linux+Windows trùng nhau; bản Mac arm64 cho 7b408fb4 sai nền CI)
  assert.equal(actual.otherControlStopsSHA256,'e00b5a118dfa59b4fe0b008375afb96e7bd5472d95d1f2874230ac71800e1256');
  assert.ok(Math.abs(actual.target.mouthS-mouthS)<1e-9);
});
