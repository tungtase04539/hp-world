import assert from 'node:assert/strict';
import {setImmediate as immediate} from 'node:timers/promises';
import {World} from '../../src/game/world.js';
import {AoiState,AoiFrame,aoiStep,levelParams,takeNames} from '../../src/game/aoi.js';
import {createSnapshotBuilder,encodeFrame} from '../../src/game/encoder.js';
import {Writer} from '../../../js/shared/codec.js';

const world = new World(), observer = world.createEntity('observer');
world.add(observer);
const state = new AoiState(), frame = new AoiFrame();
const builder = createSnapshotBuilder(new Writer(2048));
function snapshot() {
  aoiStep(world,observer,state,levelParams(0),frame);
  encodeFrame(builder,0,observer,0,0,frame,false);
  takeNames(state); // the actual send path consumes this queue too
}
function depart() {
  const peer = world.createEntity('departed');
  peer.x = 1;
  world.add(peer);
  snapshot();
  assert.equal(state.visible,1);
  const weak = new WeakRef(peer);
  world.destroy(peer);
  snapshot();
  assert.equal(state.visible,0);
  return weak;
}
const weak = depart();
for (let i=0; i<12; i++) {
  await immediate(); // WeakRef targets are kept alive until the current job ends
  global.gc();
}
assert.equal(weak.deref(),undefined,'AOI scratch must release departed entities after the crowd empties');
