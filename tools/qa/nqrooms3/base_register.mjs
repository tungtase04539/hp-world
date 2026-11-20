import {registerHooks} from 'node:module';
import {execFileSync} from 'node:child_process';
const base='3ccafb054ab0d186c07e144c8a522bf6812123b1';
registerHooks({load(url,context,next){
  const file=['js/lm/thptnq_campus.js','js/lm/thptnq_campus_materials.js'].find(f=>url.endsWith('/'+f));
  if(!file)return next(url,context);
  return {format:'module',source:execFileSync('git',['show',base+':'+file],{encoding:'utf8',timeout:30000,maxBuffer:4<<20}),shortCircuit:true};
}});
