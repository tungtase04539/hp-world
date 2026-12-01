import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root='C:/Users/Admin/hp-world-work/npc4',workspace=process.cwd();
function run(args){const r=spawnSync(process.execPath,args,{windowsHide:true,encoding:'utf8',maxBuffer:32*1024*1024});if(r.status)throw Error(r.stderr+r.stdout);return r.stdout;}
console.log(run(['tools/npc4/assemble.mjs','P3','P7','P8']));
for(const id of ['P3','P7','P8']){
 fs.writeFileSync(root+'/expand/'+id+'_motion_export.log',run(['tools/npc4/blender.mjs','tools/npc4/export.py',id]));
 for(const [folder,tier] of [['assets','near'],['assets_lite','lod']])for(let look=0;look<3;look++)for(let face=0;face<2;face++){
  const files=[`${folder}/npc4_${id}_l${look}_f${face}.glb`,...(look===0&&face===0?[`${folder}/npc4_${id}.glb`]:[])];
  for(const dest of files){const absolute=path.resolve(dest),allowed=path.resolve(workspace,folder)+path.sep;if(!absolute.startsWith(allowed))throw Error('Output escapes workspace');if(fs.existsSync(absolute))fs.unlinkSync(absolute);fs.linkSync(`${root}/web/${tier}/${id}_look${look}_face${face}.glb`,absolute);}
 }
 console.log(id+' motion assets exported');
}
console.log(run(['tools/npc4/validate.mjs','--expand']));
