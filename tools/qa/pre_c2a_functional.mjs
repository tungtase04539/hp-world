import fs from 'node:fs';
import {spawn} from 'node:child_process';
const out='C:/Users/Admin/hp-world-work/phaseD/c2/pre-c2a-evidence';
fs.mkdirSync(out+'/phone',{recursive:true});
const fd=fs.openSync(out+'/http.log','w');
const server=spawn('python',['tools/qa/pre_c2a_server.py','10200'],{windowsHide:true,stdio:['ignore',fd,fd]});
let running,failed=false;
const run=(name,args,env={})=>new Promise(resolve=>{
  if(process.env.PRE_C2A_CHECKS&&!process.env.PRE_C2A_CHECKS.split(',').includes(name)){resolve();return;}
  const log=fs.openSync(`${out}/${name}.log`,'w');
  running=spawn(process.execPath,args,{windowsHide:true,env:{...process.env,...env},stdio:['ignore',log,log]});
  running.on('close',code=>{running=null;if(code!==0)failed=true;fs.closeSync(log);fs.writeFileSync(`${out}/${name}.exit`,String(code??1));console.log(name,code);resolve();});
});
try{
  for(let i=0;i<50;i++){if(server.exitCode!==null)throw Error('HTTP failed');try{if((await fetch('http://127.0.0.1:10200/')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  await run('diag-lite',['tools/diag.mjs','--port','10200','--quality','lite']);
  await run('diag-full',['tools/diag.mjs','--port','10200','--quality','full']);
  await run('phone',['tools/qa/d15_phone.mjs']);
  await run('phone-integration',['tools/qa/pre_c2a_phone.mjs']);
  await run('reroute',['tools/qa/d15_reroute.mjs']);
  await run('reroute-stowed',['tools/qa/d15_reroute.mjs'],{HPW_PHONE_CLOSED:'1'});
  await run('tour',['tools/tour.mjs','--port','10200','--out',out+'/tour']);
  await run('guide',['tools/qa/ld_guide_browser.mjs'],{HPW_GUIDE_PORT:'10201',HPW_GUIDE_OUT:out+'/guide'});
}finally{running?.kill();server.kill();fs.closeSync(fd);}
if(failed)process.exitCode=1;
