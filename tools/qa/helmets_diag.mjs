import fs from 'node:fs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
process.env.HPW_TOUCH_SERVE_ONLY='1';process.env.HPW_TOUCH_PORT='17010';
const {server}=await import('./ui3_touch_review.mjs');
const out=process.env.HELMET_DIAG_OUT||'C:/Users/Admin/hp-world-work/phaseD/act/helmet/diag';fs.mkdirSync(out,{recursive:true});
try{
 const run=await promisify(execFile)(process.execPath,['tools/diag.mjs','--port','17010','--quality','lite'],{maxBuffer:8*1024*1024,windowsHide:true});
 fs.writeFileSync(out+'/diag-lite.log',run.stdout+run.stderr);
}catch(error){fs.writeFileSync(out+'/diag-lite.log',(error.stdout||'')+(error.stderr||'')+'\n'+error.stack);throw error;}
finally{await new Promise(r=>server.close(r));}
