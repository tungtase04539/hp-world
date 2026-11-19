// Immutable base replay for the narrow ROADCLEAR1 runtime edit set.
import {registerHooks} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const files=['js/world.js','js/clearance.js','js/bridge_clearance.js','js/night_parks.js'];
const base='32ef7417e4f04e4e05337fb98557b674cb937056';
const sources=new Map(files.map(p=>[root+p,execFileSync('git',['show',base+':'+p],{cwd:root,encoding:'utf8',timeout:10000,maxBuffer:8*1024*1024})]));
registerHooks({load(url,ctx,next){
 if(url.startsWith('file:')){const source=sources.get(fileURLToPath(new URL(url)));if(source!==undefined)return {format:'module',shortCircuit:true,source};}
 return next(url,ctx);
}});
