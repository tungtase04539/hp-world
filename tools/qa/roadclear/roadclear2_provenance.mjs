import assert from 'node:assert/strict';
export const BASE='7c480818545901bafb7939fe1bcbb3cfebddc8cd';
export const WORLD_ADDITIONS=[
 "import { clipRoadnetPaving, clipPavingMesh } from './road_clearance.js'; // ROADCLEAR2\n",
 '    clipRoadnetPaving(net); // ROADCLEAR2: ground ribbons and junctions own their kerb-to-kerb surface.\n',
 '    clipPaving: world.roadNet.surfaceAt.clipPaving, // ROADCLEAR2: register authored yards with the actual street model.\n',
 '      clipPavingMesh(lawn, world.roadNet.surfaceAt.clipPaving); // ROADCLEAR2: authored stone plaza, including coplanar edges.\n',
];
export function beforeRoadclear2World(source){
 for(const line of WORLD_ADDITIONS){assert.equal(source.split(line).length,2,'one reviewed ROADCLEAR2 producer hook');source=source.replace(line,'');}
 return source;
}
