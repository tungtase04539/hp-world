// Direct spawn retains Windows paths with spaces; shared GPU lock covers Blender.
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {acquireGpu} from '../../qa/gpulock.mjs';
const sex=process.argv[2];
if(!['male','female'].includes(sex))throw Error('Expected male|female');
const release=await acquireGpu(`Meshy ${sex} export`,180000,'dgpu');
try {
 const child=spawn('C:/Program Files/Blender Foundation/Blender 5.2/blender.exe',['--background','--python-exit-code','1','--python',fileURLToPath(new URL('export.py',import.meta.url)),'--',sex],{windowsHide:true,stdio:'inherit'});
 const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',resolve);});
 if(code!==0)throw Error(`Blender export failed: ${code}`);
}finally{release();}
