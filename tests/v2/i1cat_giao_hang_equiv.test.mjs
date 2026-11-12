import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {runPool} from '../../tools/i1cat/giao_hang_golden.mjs';
import {planRoute,routeDistances} from '../../js/shared/v2/jobs/transport/route.js';
import {routeEta} from '../../js/shared/v2/jobs/transport/common.js';

test('I1CAT all 576 makeTask hashes and codes equal detached BASE golden',async()=>{
  const golden=JSON.parse(fs.readFileSync(new URL('./fixtures/i1cat/giao_hang_golden.json',import.meta.url),'utf8'));
  assert.equal(golden.positions.length,72);assert.equal(golden.rows.length,576);
  const rows=await runPool(fileURLToPath(new URL('../../',import.meta.url)),golden.rows,4);
  for(let i=0;i<rows.length;i++){
    assert.equal(rows[i].id,golden.rows[i].id);assert.equal(rows[i].code,golden.rows[i].code,rows[i].id);
    assert.equal(rows[i].sha256,golden.rows[i].sha256,rows[i].id);
  }
});
const access=(t,x=100*t,z=0)=>({roadId:1,segmentIndex:0,t,x,z});
const table={roads:{segments:[{id:1,oneway:0,points:[[0,0],[100,0]]}]}};
test('I1CAT distance oracle retains directed reachability, duplicates and original anchor epsilon',()=>{
  const start={access:access(0)},stops=[.1,.3,.5,.8].map((t,i)=>({id:'f'+i,access:access(t)}));
  const graph=routeDistances(table,start,stops,'walk');
  for(let i=0;i<stops.length;i++){
    const route=planRoute(table,{start,stops:[stops[i]],vehicleKind:'walk'});
    assert.ok(Math.abs(graph.distance(0,i+1)-route.distanceM)<1e-9);assert.equal(graph.valid(i+1,2),true);
  }
  const almost=structuredClone(stops);almost[2].access.x+=7.1e-14;
  const epsilon=routeDistances(table,start,almost,'walk');
  assert.ok(epsilon);assert.equal(epsilon.valid(3,2),false);assert.equal(epsilon.valid(3,5),true);
  assert.equal(planRoute(table,{start,stops:[almost[2]],vehicleKind:'walk'}).code,'invalid_access');
  almost[2].access.x+=1;
  assert.equal(routeDistances(table,start,almost,'walk'),null,'any bad anchor retains original per-front routing');
  const oneWay={roads:{segments:[{id:1,oneway:1,points:[[0,0],[100,0]]}]}};
  const directed=routeDistances(oneWay,start,stops,'walk');
  assert.equal(directed.distance(4,1),Infinity);assert.equal(directed.distance(1,4),70);
  const duplicate=routeDistances(table,start,[stops[0],stops[0]],'walk');assert.equal(duplicate.distance(1,2),0);
});
test('I1CAT extra splits never invent a junction; ETA bound is monotone',()=>{
  const crossing={roads:{segments:[{id:1,oneway:0,points:[[0,0],[100,0]]},{id:2,oneway:0,points:[[50,-10],[50,10]]}]}};
  const stops=[{id:'a',access:access(.5)},{id:'b',access:{roadId:2,segmentIndex:0,t:.5,x:50,z:0}}];
  assert.equal(routeDistances(crossing,{access:access(0)},stops,'walk'),null);
  const authored={roads:{segments:[...crossing.roads.segments,{id:3,oneway:0,points:[[50,0],[50,5]]}]}};
  assert.equal(routeDistances(authored,{access:access(0)},[stops[0]],'walk'),null);
  const defaults=JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs_transport.json',import.meta.url),'utf8')).defaults;
  for(const vmax of [1,5,20])for(let d=0;d<10000;d+=31)assert.ok(routeEta(d,vmax,defaults)<=routeEta(d+31,vmax,defaults));
});
