// Actual web exports, all views and all clips; render.mjs serializes GPU access.
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root='C:/Users/Admin/hp-world-work/meshy';
for(const sex of (process.argv[2]?[process.argv[2]]:['male','female'])) {
 if(!['male','female'].includes(sex))throw Error('Expected male|female');
 const file=`${root}/web/full/${sex==='male'?'N1_Nam':'N1_Nu'}.glb`;
 if(!fs.existsSync(file))throw Error(`Missing export ${file}`);
 const child=spawn(process.execPath,[fileURLToPath(new URL('render.mjs',import.meta.url)),file,`${root}/out/${sex}_selected/render`,'--height',sex==='male'?'1.75':'1.63','--animation'],{stdio:'inherit',windowsHide:true});
 const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',resolve);});
 if(code!==0)throw Error(`Render ${sex} failed: ${code}`);
}
