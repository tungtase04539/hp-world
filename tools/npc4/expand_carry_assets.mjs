import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root='C:/Users/Admin/hp-world-work/npc4';
const run=args=>{const r=spawnSync(process.execPath,args,{windowsHide:true,encoding:'utf8',maxBuffer:32*1024*1024});if(r.status)throw Error(r.stderr+r.stdout);return r.stdout;};
console.log(run(['tools/npc4/assemble.mjs','P2']));fs.writeFileSync(root+'/expand/P2_carry_export.log',run(['tools/npc4/blender.mjs','tools/npc4/export.py','P2']));
for(const [folder,tier] of [['assets','near'],['assets_lite','lod']])for(let look=0;look<3;look++)for(let face=0;face<2;face++)for(const dest of [`${folder}/npc4_P2_l${look}_f${face}.glb`,...(look===0&&face===0?[`${folder}/npc4_P2.glb`]:[])]){const abs=path.resolve(dest);if(!abs.startsWith(path.resolve(folder)+path.sep))throw Error('Escaping workspace');if(fs.existsSync(abs))fs.unlinkSync(abs);fs.linkSync(`${root}/web/${tier}/P2_look${look}_face${face}.glb`,abs);}
console.log(run(['tools/npc4/validate.mjs','--expand']));
