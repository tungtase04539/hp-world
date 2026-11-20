// Optional negative control: replay only this job's runtime producers from the
// immutable hotfix base. No checkout, shared refs, or working files are changed.
import {registerHooks} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../',import.meta.url));
export const BASE='ff5fc93b148387af7e0b5af52a9be27516d7a7b7';
const files=['js/roadnet.js','js/road_clearance.js','js/lm/lachtray_exterior.js'];
const sources=new Map(files.map(file=>[fileURLToPath(new URL('../../../'+file,import.meta.url)),execFileSync('git',['show',BASE+':'+file],{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:8<<20})]));
registerHooks({load(url,context,next){
  if(url.startsWith('file:')){const source=sources.get(fileURLToPath(new URL(url)));if(source!==undefined)return {format:'module',source,shortCircuit:true};}
  return next(url,context);
}});
