// Read-only build/source evidence; no production connection or credential reads.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const out=path.resolve(process.env.ONLINE_VERIFY_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/ov6');
const image=process.env.ONLINE_VERIFY_IMAGE||'hp-ov6:local';
const code=`import fs from 'node:fs';import {createHash} from 'node:crypto';
const roots=['server/src','js','content','css','assets/talent'],files={};
for(const root of roots)for(const f of fs.readdirSync('/app/'+root,{recursive:true,withFileTypes:true}))if(f.isFile()){
 const absolute=f.parentPath+'/'+f.name,relative=absolute.slice('/app/'.length);
 files[relative]=createHash('sha256').update(fs.readFileSync(absolute)).digest('hex');
}console.log(JSON.stringify(files));`;
const options={encoding:'utf8',windowsHide:true,maxBuffer:8*1024*1024};
const files=JSON.parse(execFileSync('docker',['run','--rm','--network','none','--read-only',image,'node','--input-type=module','-e',code],options));
const mismatches=[];
for(const [file,hash]of Object.entries(files)){
 const local=fs.existsSync(file)?createHash('sha256').update(fs.readFileSync(file)).digest('hex'):null;
 if(local!==hash)mismatches.push(file);
}
const imageId=execFileSync('docker',['image','inspect',image,'--format','{{.Id}}'],options).trim();
const build=JSON.parse(fs.readFileSync(process.env.ONLINE_VERIFY_BUILD_FILE||path.join(out,'build/build-ov6.json'),'utf8'));
const changedSinceBuild=execFileSync('git',['diff','--name-only',build[0].sha,'HEAD','--','js','css','content','lib','assets','index.html','sw.js','manifest.json','tools/build_pages.mjs','tools/pages_manifest.json'],options).trim();
const result={observedAt:new Date().toISOString(),image,imageId,build,sourceFiles:files,mismatches,changedProductFilesSincePagesBuild:changedSinceBuild.split(/\r?\n/).filter(Boolean)};
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,process.env.ONLINE_VERIFY_SNAPSHOT_FILE||'product-equivalence.json'),JSON.stringify(result,null,2));
assert.deepEqual(mismatches,[],'image must contain the current product source');
assert.equal(changedSinceBuild,'','Pages build must match the current product');
console.log(JSON.stringify({imageId,filesCompared:Object.keys(files).length,buildSha:build[0].sha,passed:true}));
