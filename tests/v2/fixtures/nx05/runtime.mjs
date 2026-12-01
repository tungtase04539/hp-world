import * as THREE from 'three';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS } from '../../../../js/shared/v2/clock.js';

export const tableNames = ['transit','transit_geo','world_v2','objects','events','economy','needs','world_copy'];
export const atHour = hour => Math.floor(V2_CLOCK_EPOCH_MS + hour * GAME_DAY_S / 24 * 1000);
export const materialIds = Object.freeze({
  concrete: 'XD5/wall_concrete_smooth_a', metal: 'XD5/metal_painted_grey',
  soft: 'XD5/fabric_canvas_blue_a', glass: 'XD5/door_glass_alu',
  sign: 'XD5/wall_plaster_white_a', emit: 'XD5/wall_plaster_white_a',
});
export function fixture(tables, tier = 1) {
  const pos = {x:-858.64,z:152.66}, scene = new THREE.Scene();
  let hour = 21;
  const ctx = {tables,tier,scene,player:{pos:()=>pos},nowMs:()=>atHour(hour)};
  const game = {surfaceY:(x,z)=>2 + x*.0001 + z*.0002,pState:{pos:{y:2}}};
  return {ctx,game,pos,scene,setHour(value){hour=value;}};
}
