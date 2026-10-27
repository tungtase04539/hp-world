// Final integrated regression. Reuse the certified drivers without changing
// gameplay, assertions, travel, clocks, or acceptance thresholds.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {artifactServer} from './ov9a_http.mjs';

const root=path.resolve(process.env.FINAL_REG1_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/final-reg1');
process.env.FINAL_REG1_OUT=root;
const mode=process.argv[2],attempt=process.env.FINAL_REG1_ATTEMPT||'001';
assert.match(attempt,/^[a-z0-9-]+$/);
const out=path.join(root,['pc','group','scan'].includes(mode)?`${mode}-${attempt}`:mode||'invalid');
fs.mkdirSync(out,{recursive:true});
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const image='hp-final-reg1:local',dist='C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-final-reg1';
const env={...process.env,HPW_FUNCTIONAL_ONLY:'1',HPW_GPU:process.env.HPW_GPU||'dgpu',ONLINE_VERIFY_IMAGE:image};
async function run(label,exe,args,extra={}){
 const row={label,sourceSha:sha,started:new Date().toISOString(),args},log=path.join(out,label+'.log');
 assert.ok(!fs.existsSync(path.join(out,label+'-result.json')),'Preserve earlier attempts: '+label);
 const fd=fs.openSync(log,'w');
 try{row.exit=await new Promise((resolve,reject)=>{const child=spawn(exe,args,{env:{...env,...extra},stdio:['ignore',fd,fd],windowsHide:true});child.once('error',reject);child.once('exit',code=>resolve(code??1));});}
 catch(error){row.exit=1;row.error=error.message;}
 finally{fs.closeSync(fd);row.finished=new Date().toISOString();fs.writeFileSync(path.join(out,label+'-result.json'),JSON.stringify(row,null,2));console.log(label,row.exit);}
 assert.equal(row.exit,0,label+' failed; inspect '+log);
}
const node=(label,args,extra)=>run(label,process.execPath,args,extra);
if(mode==='build'){
 await run('docker','docker',['build','-f','server/Dockerfile','--build-arg','HPMP_BUILD=final-reg1-'+sha.slice(0,8),'-t',image,'.']);
 await node('pages',['tools/qa/online_verify_build.mjs'],{ONLINE_VERIFY_OUT:out,ONLINE_VERIFY_BUILD_SUFFIX:'-final-reg1'});
 await node('equivalence',['tools/qa/ov6_snapshot.mjs'],{ONLINE_VERIFY_OUT:root,ONLINE_VERIFY_BUILD_FILE:path.join(out,'build-final-reg1.json')});
}else if(mode==='gates'){
 await node('all',['tools/qa/ov9c_gates.mjs']);
}else if(mode==='pc'){
 await node('journey',['tools/qa/ov9a_http.mjs'],{
  ONLINE_VERIFY_OUT:out,ONLINE_VERIFY_DIST:dist,ONLINE_VERIFY_PROJECT:'hp-final-reg1-pc',ONLINE_VERIFY_PORT_BASE:'14400',
  ONLINE_VERIFY_BROWSER:'1',ONLINE_VERIFY_TOUR:'1',ONLINE_VERIFY_VOICE_MOUNT:'1',ONLINE_VERIFY_ONLY_TOUR:'1',
  ONLINE_VERIFY_TOUR_DEVICE:'pc',ONLINE_VERIFY_TOUR_FAST:'1',ONLINE_VERIFY_BARE_URL:'1',TOUR_CAPTURE_ACTIVITIES:'1',OV9A_ACCEPTANCE:'1'
 });
}else if(mode==='group'){
 await run('mission','bash',['tools/qa/group_e2e/run.sh'],{GROUP_E2E_OUT:out,GROUP_E2E_PORT_BASE:'14404',GROUP_E2E_IMAGE:image,GROUP_E2E_SKIP_BUILD:'1',GROUP_E2E_VOICE_MOUNT:'1'});
}else if(mode==='scan'){
 const requests=[],server=artifactServer(dist,row=>requests.push(row));
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(14410,'127.0.0.1',resolve);});
 try{
  await node('inventory',['tools/qa/fin_assets_scan.mjs',dist,'14410',path.join(out,'scan-phocang.json')]);
  await node('renderer',['tools/qa/fin_assets_browser.mjs'],{FIN_ASSETS_OUT:out,FIN_ASSETS_PORT_BASE:'14410',FIN_ASSETS_CASES:'phocang-pc,phocang-phone',FIN_ASSETS_FAIL_FAST:'1'});
  await node('online',['tools/qa/fin_assets_compose.mjs'],{FIN_ASSETS_OUT:out,FIN_ASSETS_PORT_BASE:'14410',FIN_ASSETS_IMAGE:image,FIN_ASSETS_BARE_URL:'1'});
 }finally{
  await new Promise(resolve=>server.close(resolve));
  fs.writeFileSync(path.join(out,'http-result.json'),JSON.stringify({closed:true,port:14410,requests},null,2));
 }
}else throw Error('Expected build, gates, pc, group, or scan');
