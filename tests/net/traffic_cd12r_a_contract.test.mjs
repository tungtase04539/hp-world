import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildRoadGraph} from '../../js/roadgraph.js';
import {createJunctionControl} from '../../js/traffic_control.js';
const base=JSON.parse(fs.readFileSync(new URL('../../tools/qa/cd12r/a/controller-contract.json',import.meta.url)));
test('CD12Ra: controller constructor declaration and complete public key set equal BASE',()=>{
  const code=fs.readFileSync(new URL('../../js/traffic_control.js',import.meta.url),'utf8');
  assert.equal(code.match(/export function createJunctionControl\(([^)]*)\)/)[1],base.parameters);
  const graph=buildRoadGraph([{c:'s',pts:[[-30,0],[30,0]],osmId:1}]);
  assert.deepEqual(Object.keys(createJunctionControl(graph,{})).sort(),base.keys);
});
