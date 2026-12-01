import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const out='phaseD/qa/ov7b';fs.mkdirSync(out,{recursive:true});
const sha=spawnSync('git',['rev-parse','HEAD'],{encoding:'utf8',windowsHide:true}).stdout.trim();
const fd=fs.openSync(out+'/docker-build-verified.log','w');
const r=spawnSync('docker',['build','-f','server/Dockerfile','--build-arg','HPMP_BUILD=ov7b-'+sha.slice(0,8),'-t','hp-ov7b:local','.'],{stdio:['ignore',fd,fd],windowsHide:true,timeout:600000});
fs.closeSync(fd);
const row={sourceSha:sha,exit:r.status,error:r.error?.message,image:r.status===0?spawnSync('docker',['image','inspect','hp-ov7b:local','--format','{{.Id}}'],{encoding:'utf8',windowsHide:true}).stdout.trim():null};
fs.writeFileSync(out+'/docker-build-result.json',JSON.stringify(row,null,2));console.log(JSON.stringify(row));process.exitCode=r.status===0?0:1;
