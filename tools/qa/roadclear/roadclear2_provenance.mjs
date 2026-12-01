import assert from 'node:assert/strict';
import { beforePortFleet } from '../portship1/world_delta.mjs';
export const BASE='7c480818545901bafb7939fe1bcbb3cfebddc8cd';
export const WORLD_ADDITIONS=[
 "import { clipRoadnetPaving, clipPavingMesh } from './road_clearance.js'; // ROADCLEAR2\n",
 '    clipRoadnetPaving(net); // ROADCLEAR2: ground ribbons and junctions own their kerb-to-kerb surface.\n',
 '    clipPaving: world.roadNet.surfaceAt.clipPaving, // ROADCLEAR2: register authored yards with the actual street model.\n',
 '      clipPavingMesh(lawn, world.roadNet.surfaceAt.clipPaving); // ROADCLEAR2: authored stone plaza, including coplanar edges.\n',
 "  clipPavingMesh(scene.getObjectByName('riverbank_cap'), world.roadNet?.surfaceAt.clipPaving); // ROADCLEAR2: the quay coping stops at the kerb of every street that crosses the bank.\n",
 "    clipPavingMesh(scene.getObjectByName('parterre_r4_flowers'), world.roadNet?.surfaceAt.clipPaving); // ROADCLEAR2: flower dots were coplanar with the asphalt where the street crosses the parterre.\n",
];
export function beforeRoadclear2World(source){
 if(source.includes('buildPortFleet'))source=beforePortFleet(source);
 for(const line of WORLD_ADDITIONS){assert.equal(source.split(line).length,2,'one reviewed ROADCLEAR2 producer hook');source=source.replace(line,'');}
 return source;
}
