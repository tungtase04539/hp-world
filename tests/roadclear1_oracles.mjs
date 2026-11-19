import assert from 'node:assert/strict';
export const ROADCLEAR1_WORLD_ADDITIONS = [
  "import { clipBridgePaving } from './road_clearance.js'; // ROADCLEAR1\n",
  "    for (const tile of net.tiles.values()) tile.sidewalk = clipBridgePaving(tile.sidewalk); // ROADCLEAR1: ramps own their surface.\n",
];
export function beforeRoadclear1World(source) {
  for (const line of ROADCLEAR1_WORLD_ADDITIONS) {
    assert.equal(source.split(line).length, 2, 'exactly one reviewed ROADCLEAR1 paving hook');
    source = source.replace(line, '');
  }
  return source;
}
