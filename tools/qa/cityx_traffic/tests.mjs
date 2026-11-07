// Supplemental complete per-file runner when the prescribed global suite stalls.
import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
const [root,out]=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});const files=fs.readdirSync(path.join(root,'tests/net')).filter(f=>f.endsWith('.test.mjs')).sort(),rows=[];
for(const file of files){const command=['--import','./tests/net/register.mjs','--test','--test-concurrency=1','--test-reporter=tap',`tests/net/${file}`],p=spawnSync(process.execPath,command,{cwd:root,timeout:90000,encoding:'utf8',maxBuffer:16*1024*1024});
 fs.writeFileSync(path.join(out,file+'.tap'),(p.stdout||'')+(p.stderr||''));const names=[...(p.stdout||'').matchAll(/^(not ok|ok) \d+ - (.+)$/gm)].map(m=>({status:m[1],name:m[2],skip:/# SKIP/.test(m[2]),todo:/# TODO/.test(m[2])}));
 rows.push({file,exit:p.status,signal:p.signal,error:p.error?.message,names});fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify({root,files:files.length,completed:rows.length,rows},null,2));
}
process.exitCode=rows.some(r=>r.exit!==0)?1:0;
