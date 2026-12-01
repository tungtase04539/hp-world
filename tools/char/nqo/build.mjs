#!/usr/bin/env node
// NQOC offline pipeline. No network, paid APIs, downloads or ref updates.
import { pathToFileURL } from 'node:url';
import { clipRole as role } from './core.mjs';
export function clipRole(name) { return role(name); }
export { renameClips, inPlaceValues, freezeLocomotion, spliceImages, assertClipTiming } from './core.mjs';
export { shiftColourRegion, logoAlpha, applyDecal, patchChest } from './texture.mjs';
export { protectSkinTexels, skinGutters } from './texture.mjs';
export { relativeMotionGate, planMotionCorrection, liftHipsY, closeLoop } from './transforms.mjs';
export { packBundle, verify, ustar, untar } from './bundle.mjs';
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const {main}=await import('./pipeline.mjs');
  try{await main(process.argv.slice(2));}catch(error){console.error(error.stack??error);process.exitCode=1;}
}
