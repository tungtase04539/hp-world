import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createTraffic} from '../../js/traffic.js';
import {ROADS_DT} from '../../js/mapdata.js';
import {setup} from './traffic_cd10_graph_fixture.mjs';
import {displayHashes} from '../../tools/qa/cd10/geometry_hash.mjs';

test('traffic consumes the prepared signal graph once and leaves display bytes unchanged',()=>{
  const {net}=setup(),prepared=net.trafficContext;
  assert.ok(prepared?.graph&&prepared.junctionControl,'road construction retains its already-built traffic graph');
  assert.equal(prepared.roads,ROADS_DT);assert.equal(prepared.radius,1588);
  const before=displayHashes(net),world={roadNet:net,groundHeight:()=>2,footSurfaceY:()=>2};
  const first=createTraffic(new Scene(),world,{frozen:true});
  assert.equal(first.graph,prepared.graph);assert.equal(first.junctionControl,prepared.junctionControl);
  assert.equal(net.trafficContext,null,'the world does not retain a controller after handing it to traffic');
  assert.deepEqual(displayHashes(net),before);
  const second=createTraffic(new Scene(),world,{frozen:true});
  assert.notEqual(second.graph,first.graph);assert.notEqual(second.junctionControl,first.junctionControl);
  assert.deepEqual(displayHashes(net),before);
});

test('a custom traffic graph cannot consume a prepared graph from different roads',()=>{
  const {net}=setup(),prepared=net.trafficContext;
  assert.ok(prepared?.graph);
  const roads=[{c:'r',pts:[[-100,72],[100,72]]}];
  const traffic=createTraffic(new Scene(),{roadNet:net,trafficRoads:()=>roads,groundHeight:()=>2,footSurfaceY:()=>2},{frozen:true});
  assert.notEqual(traffic.graph,prepared.graph);assert.equal(traffic.graph.edges.length,1);
  assert.equal(net.trafficContext,prepared,'a mismatched consumer leaves the valid prepared graph available');
});
