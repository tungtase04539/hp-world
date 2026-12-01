// Resolve the image's static server import graph without building/deploying it.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pre-c2b-image-'));
const result={kind:'Docker COPY import graph simulation; not a Linux image build'};
try {
  for(const name of ['src','admin','data/filter','package.json','package-lock.json','ops/container-main.mjs','ops/healthcheck.mjs','ops/portal.mjs']) {
    const target=path.join(dir,'server',name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.cpSync('server/'+name,target,{recursive:true});
  }
  fs.symlinkSync(path.resolve('server/node_modules'),path.join(dir,'server/node_modules'),'junction');
  const copied=[];
  for(const line of fs.readFileSync('server/Dockerfile','utf8').split(/\r?\n/)) {
    if(!/^COPY (js\/|content\/)/.test(line))continue;
    for(const source of line.trim().split(/\s+/).slice(1,-1)) {
      const target=path.join(dir,source);fs.mkdirSync(path.dirname(target),{recursive:true});fs.cpSync(source,target,{recursive:true});copied.push(source);
    }
  }
  await import(pathToFileURL(path.join(dir,'server/src/main.js')).href);
  result.ok=true;result.copySources=copied;
} catch(e) {result.ok=false;result.errorType=e.name;result.code=e.code;process.exitCode=1;}
finally {
  // Remove the junction itself first; never recurse into the shared dependency target.
  fs.rmSync(path.join(dir,'server/node_modules'),{force:true});
  assert.equal(path.dirname(dir),fs.realpathSync(os.tmpdir()));fs.rmSync(dir,{recursive:true,force:true});
  fs.writeFileSync(process.env.PRE_C2B_IMAGE_RESULT || 'C:/Users/Admin/hp-world-work/phaseD/c2/pre-c2b-evidence/image-graph.json',JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
}
