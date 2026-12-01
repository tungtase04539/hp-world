import fs from 'node:fs';
import {spawn} from 'node:child_process';
const root='C:/Users/Admin/hp-world-work/npc4/expand',port=8196;
const log=fs.openSync(root+'/diag_server.log','a');
const server=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1'],{windowsHide:true,stdio:['ignore',log,log]});
const run=(args,quality)=>new Promise((resolve,reject)=>{const out=fs.openSync(root+'/diag_'+quality+'.log','w');const p=spawn(process.execPath,args,{windowsHide:true,stdio:['ignore',out,out],env:{...process.env,HPW_QA_EXTRA:'&npc4=1&quest3=1'}});p.once('error',reject);p.once('exit',code=>{fs.closeSync(out);resolve(code);});});
try{await new Promise(r=>setTimeout(r,1200));for(const quality of ['full','lite']){const code=await run(['tools/diag.mjs','--port',String(port),'--quality',quality],quality);console.log(JSON.stringify({quality,code}));if(code)process.exitCode=1;}}finally{server.kill();fs.closeSync(log);}
