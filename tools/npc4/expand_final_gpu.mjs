import {spawn} from 'node:child_process';
const run=args=>new Promise((resolve,reject)=>{const p=spawn(process.execPath,args,{stdio:'inherit',windowsHide:true});p.once('error',reject);p.once('exit',resolve);});
for(const args of [['tools/npc4/expand_qa.mjs','--quality','lite'],['tools/npc4/expand_diag.mjs'],['tools/npc4/expand_endurance.mjs']]){const code=await run(args);if(code){process.exitCode=code;break;}}
