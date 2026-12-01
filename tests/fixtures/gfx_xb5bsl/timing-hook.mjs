// Child-only timing regression: a deliberately slow synchronous JSON writer.
// It must be measured as observer IO outside the planner's steps.next().
import fs from 'node:fs';
import {registerHooks} from 'node:module';
const fixture=new URL('./input.mjs',import.meta.url).href;
registerHooks({load(url,context,next){
 if(url.endsWith('/tools/gfx/street_budget.mjs'))return {format:'module',shortCircuit:true,source:
  `import {frontageInput} from ${JSON.stringify(fixture)};export async function worldSource(){return {input:frontageInput({count:1}).input,legacyInput:{},facts:{fixture:true}};}`};
 return next(url,context);
}});
const write=fs.writeFileSync;
fs.writeFileSync=(...args)=>{const start=performance.now();while(performance.now()-start<310){}return write(...args);};
