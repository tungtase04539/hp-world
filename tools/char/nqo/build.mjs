#!/usr/bin/env node
// NQOC offline pipeline. No network, paid APIs, downloads or ref updates.
import { pathToFileURL } from 'node:url';
import { clipRole as role } from './core.mjs';
export function clipRole(name) { return role(name); }
export { renameClips, inPlaceValues, freezeLocomotion, spliceImages, assertClipTiming } from './core.mjs';
export { shiftColourRegion, logoAlpha, applyDecal, patchChest } from './texture.mjs';
export { protectSkinTexels, skinGutters } from './texture.mjs';
export { relativeMotionGate, planMotionCorrection, liftHipsY, closeLoop } from './transforms.mjs';
export { packBundle, verify, bundleProfile } from './winter_profile.mjs';
import { winterColourRegions as winterRegions } from './winter_profile.mjs';
export { ustar, untar } from './bundle.mjs';
// Additive winter rows; the six NQOC outfits retain their original tables.
export const WINTER_OUTFIT_REGIONS=Object.freeze(Object.fromEntries(['P7','P8'].map(id=>[id,Object.freeze([
  ['jacket-white','#F4F5F2',.50,.88],['jacket-navy','#1F2A55',.50,.88],
  ['trousers','#1E2433',.04,.56],['sneakers','#F4F5F2',0,.08],
].map(Object.freeze))])));
export const WINTER_DECAL_PLAN=Object.freeze(Object.fromEntries(['P7','P8'].map(id=>[id,Object.freeze([
  Object.freeze({kind:'logo',joint:'RightArm',physicalM:Object.freeze([.07,.05]),tRange:Object.freeze([.25,.55]),minimumNormalDot:.5}),
])])));
export function winterColourRegions(rgba,anatomy,id){return winterRegions(rgba,anatomy,id,WINTER_OUTFIT_REGIONS);}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const {main}=await import(process.argv[process.argv.indexOf('--profile')+1]==='nqocw'?'./winter_profile.mjs':'./pipeline.mjs');
  try{await main(process.argv.slice(2));}catch(error){console.error(error.stack??error);process.exitCode=1;}
}
