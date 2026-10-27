// Native child processes avoid the reproducible blank MSYS exit127 on scan #2.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const [phocang,solo,output]=process.argv.slice(2),out=path.resolve(output);
fs.mkdirSync(out,{recursive:true});
const selected=process.env.OV9C_JOBS?.split(',');
const exits=path.join(out,'exits.txt');
for(const [name,dist,port]of [['scan-phocang',phocang,13780],['scan-haiphong3d',solo,13781]]){
 if(selected&&!selected.includes(name))continue;
 const previous=fs.existsSync(exits)?fs.readFileSync(exits,'utf8').split(/\r?\n/).find(l=>l.startsWith(name+' ')):null;
 if(previous?.endsWith(' 0'))continue;
 const started=new Date().toISOString(),log=name+'-native.log',result=name+'.json';
 const fd=fs.openSync(path.join(out,log),'w');
 const child=spawnSync(process.execPath,['tools/qa/fin_assets_scan.mjs',dist,String(port),path.join(out,result)],{windowsHide:true,stdio:['ignore',fd,fd]});
 fs.closeSync(fd);
 const exit=child.status??1,row={started,finished:new Date().toISOString(),exit,log,result,error:child.error?.message,method:'Whole unchanged scanner, native Node child without an MSYS fork; no partial result concatenation.'};
 if(exit===0){
  const bytes=fs.readFileSync(path.join(out,result)),scan=JSON.parse(bytes),version=JSON.parse(fs.readFileSync(path.join(dist,'version.json'),'utf8'));
  assert.equal(scan.sha,version.sha);assert.deepEqual(scan.failed,[]);assert.deepEqual(scan.missing,[]);assert.equal(scan.http.length,scan.files);assert.equal(new Set(scan.http.map(r=>r.path)).size,scan.files);
  const files=fs.readdirSync(dist,{recursive:true}).filter(f=>fs.statSync(path.join(dist,f)).isFile());assert.equal(files.length,scan.files);
  Object.assign(row,{sha:scan.sha,complete:true,files:scan.files,resultSha256:createHash('sha256').update(bytes).digest('hex')});
 }
 if(previous){row.originalExit=Number(previous.split(' ')[1]);fs.writeFileSync(path.join(out,name+'-retry.json'),JSON.stringify(row,null,2));}
 else fs.appendFileSync(exits,`${name} ${exit}\n`);
 fs.writeFileSync(path.join(out,name+'-native-run.json'),JSON.stringify(row,null,2));
 console.log(JSON.stringify(row));if(exit!==0)process.exitCode=1;
}
