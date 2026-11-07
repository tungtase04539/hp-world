// Supplemental inventory after the unchanged aggregate suite stalls. This is
// explicitly a bounded per-file diagnostic, never a replacement strict PASS.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const before=opt('before','/work/e5-base'),after=opt('after','/work/repo'),out=opt('out','/work/evidence/e5b/net-inventory');
fs.mkdirSync(out,{recursive:true});
const files=fs.readdirSync(path.join(before,'tests/net')).filter(f=>f.endsWith('.test.mjs')&&!f.startsWith('traffic')&&(f>='interior_lifecycle.test.mjs'||f==='icons.test.mjs')).sort();
const report={before,after,mode:'supplemental per-file, 30s test / 90s process bound',files,rows:[],pass:false};
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(report,null,2));save();
const names=text=>[...text.matchAll(/^\s*(not ok|ok) \d+ - (.*)$/gm)].map(m=>({status:m[1],name:m[2]}));
for(const file of files){
 const row={file,sides:{}};report.rows.push(row);
 for(const [side,root]of [['before',before],['after',after]]){
  const command=['--import','./tests/net/register.mjs','--test','--test-concurrency=1','--test-reporter=tap','--test-timeout=30000','tests/net/'+file];
  const p=spawnSync(process.execPath,command,{cwd:root,timeout:90000,encoding:'utf8',maxBuffer:8*1024*1024});
  const raw=(p.stdout||'')+(p.stderr||'');fs.writeFileSync(path.join(out,`${side}-${file}.tap.gz`),gzipSync(raw));
  row.sides[side]={command,exit:p.status,signal:p.signal,error:p.error?.message,names:names(raw)};save();
 }
 row.same=row.sides.before.names.length>0&&JSON.stringify(row.sides.before.names)===JSON.stringify(row.sides.after.names)&&row.sides.before.exit===row.sides.after.exit;save();
}
report.pass=report.rows.length===files.length&&report.rows.every(r=>r.same);report.completeTests=report.rows.every(r=>Object.values(r.sides).every(s=>s.exit===0));save();
console.log(JSON.stringify({pass:report.pass,completeTests:report.completeTests,files:files.length,differences:report.rows.filter(r=>!r.same).map(r=>r.file)}));if(!report.pass||!report.completeTests)process.exitCode=1;
