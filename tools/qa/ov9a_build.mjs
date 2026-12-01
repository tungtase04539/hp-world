import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const out=path.resolve('C:/Users/Admin/hp-world-work/phaseD/qa/ov9a/build');
fs.mkdirSync(out,{recursive:true});
const sha=spawnSync('git',['rev-parse','HEAD'],{encoding:'utf8',windowsHide:true}).stdout.trim();
for(const [name,exe,args,env,timeout] of [
 ['docker','docker',['build','-f','server/Dockerfile','--build-arg','HPMP_BUILD=ov9a-'+sha.slice(0,8),'-t','hp-ov9a:local','.'],process.env,600000],
 ['pages',process.execPath,['tools/qa/online_verify_build.mjs'],{...process.env,ONLINE_VERIFY_OUT:out,ONLINE_VERIFY_BUILD_SUFFIX:'-ov9a'},900000]
]){
 const fd=fs.openSync(path.join(out,name+'-build.log'),'w');
 const r=spawnSync(exe,args,{env,stdio:['ignore',fd,fd],windowsHide:true,timeout});fs.closeSync(fd);
 const row={sourceSha:sha,exit:r.status,error:r.error?.message};
 if(name==='docker'&&r.status===0)row.image=spawnSync('docker',['image','inspect','hp-ov9a:local','--format','{{.Id}}'],{encoding:'utf8',windowsHide:true}).stdout.trim();
 fs.writeFileSync(path.join(out,name+'-build-result.json'),JSON.stringify(row,null,2));console.log(JSON.stringify({name,...row}));
 if(r.status!==0)process.exit(1);
}
