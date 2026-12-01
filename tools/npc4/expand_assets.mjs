import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const root='C:/Users/Admin/hp-world-work/npc4';
while(!['P7','P8'].every(id=>fs.existsSync(root+'/characters/'+id+'.json')))await new Promise(r=>setTimeout(r,10000));
function run(args){const r=spawnSync(process.execPath,args,{encoding:'utf8',windowsHide:true,maxBuffer:16*1024*1024});if(r.status!==0)throw Error(r.stderr+r.stdout);return r.stdout;}
console.log(run(['tools/npc4/assemble.mjs','P7','P8']));
for(const id of ['P7','P8']){
 if(!fs.existsSync(root+'/'+id+'_export.json')){const out=run(['tools/npc4/blender.mjs','tools/npc4/export.py',id]);fs.writeFileSync(root+'/expand/'+id+'_export.log',out);}
 for(const [folder,tier] of [['assets','near'],['assets_lite','lod']]){const dest=folder+'/npc4_'+id+'.glb';if(!fs.existsSync(dest))fs.linkSync(root+'/web/'+tier+'/'+id+'_look0_face0.glb',dest);}
 console.log(id+' exported and linked');
}
console.log(run(['tools/npc4/validate.mjs','--expand']));
