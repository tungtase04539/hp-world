// Replay every changed runtime module from the immutable task base.
import {registerHooks} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const files=['js/world.js','js/road_clearance.js','js/paving.js','js/lm/general_compound.js','js/clearance.js'];
const sources=new Map(files.map(p=>[root+p,execFileSync('git',['show','7c480818545901bafb7939fe1bcbb3cfebddc8cd:'+p],{cwd:root,encoding:'utf8',timeout:10000,maxBuffer:8*1024*1024})]));
registerHooks({load(url,ctx,next){if(url.startsWith('file:')){const source=sources.get(fileURLToPath(new URL(url)));if(source!==undefined)return {format:'module',source,shortCircuit:true};}return next(url,ctx);}});
