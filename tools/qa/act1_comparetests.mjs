import fs from 'node:fs';
import path from 'node:path';
import {OUT,save} from './act1_common.mjs';
const read=file=>{const b=fs.readFileSync(file);return b[0]===255&&b[1]===254?b.toString('utf16le'):b.toString('utf8');};
function parse(file){
  const text=read(file),failures=[...new Set([...text.matchAll(/^\s*\u2716 (.+?) \([\d.]+m?s\)\s*$/gm)].map(m=>m[1]))];
  const counts=Object.fromEntries([...text.matchAll(/^\s*\u2139 (tests|pass|fail|cancelled|skipped|todo|duration_ms) ([\d.]+)/gm)].map(m=>[m[1],+m[2]]));
  return {file,counts,failures};
}
const logs=path.join(OUT,'evidence/logs'),base=parse(path.join(logs,'base-full.log')),finalFile=path.join(logs,'final-full.log');
const final=fs.existsSync(finalFile)?parse(finalFile):null;
const result={base,final,newFailures:final?final.failures.filter(n=>!base.failures.includes(n)):null,resolved:final?base.failures.filter(n=>!final.failures.includes(n)):null};
save(path.join(OUT,'evidence/test-comparison.json'),result);console.log(JSON.stringify(result));
if(result.newFailures?.length)process.exitCode=1;
