// Opt-in negative control: only job-owned producers, from the owner-pinned base.
import {registerHooks} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../',import.meta.url));
export const BASE='551997fa375747491624562f3cd618d8e1c985d8';
const files=['js/road_clearance.js','js/lm/lachtray_exterior.js'];
const sources=new Map(files.map(file=>[fileURLToPath(new URL('../../../'+file,import.meta.url)),execFileSync('git',['show',BASE+':'+file],{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:8<<20})]));
registerHooks({load(url,context,next){
 if(url.startsWith('file:')){const source=sources.get(fileURLToPath(new URL(url)));if(source!==undefined)return {format:'module',source,shortCircuit:true};}
 return next(url,context);
}});
