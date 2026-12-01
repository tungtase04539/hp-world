import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root=process.cwd(),out=path.join(root,'E/regressions');fs.mkdirSync(out,{recursive:true});
const named=['tests/nq/nqhud2_doors.test.mjs','tests/nq/nqhud2_info.test.mjs','tests/nq/nqhud1_calm.test.mjs','tests/camkeys1_outside.test.mjs','tests/e10_hermetic_census.test.mjs','tests/i18n/nx131_js_scan.test.mjs'];
const files=[...new Set([...named,...fs.readFileSync('E/direct-references.txt','utf8').trim().split('\n'),...fs.readdirSync('tests').filter(f=>/^hudfix3_.*\.test\.mjs$/.test(f)).map(f=>'tests/'+f)])];
const rows=[],save=()=>fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2)+'\n');
for(const file of files)for(const mode of ['plain','registered']){
  const args=[...(mode==='registered'?['--import','./tests/net/register.mjs']:[]),'--test','--test-reporter=tap',file];
  const run=(cwd,suffix)=>{
    const log=file.replaceAll('/','_')+'-'+mode+suffix+'.log',fd=fs.openSync(path.join(out,log),'w');
    const start=Date.now(),r=spawnSync(process.execPath,args,{cwd,timeout:240000,stdio:['ignore',fd,fd],env:process.env});fs.closeSync(fd);
    const text=fs.readFileSync(path.join(out,log),'utf8'),failed=text.split('\n').filter(s=>/^not ok/.test(s)).map(s=>s.replace(/^not ok \d+ - /,''));
    return {status:r.status,signal:r.signal,ms:Date.now()-start,log,failed};
  };
  const current=run(root,''),base=current.status!==0&&fs.existsSync(path.join(root,'E/base',file))?run(path.join(root,'E/base'),'-base'):null;
  const classification=current.status===0?'pass':base&&base.status!==0&&JSON.stringify(current.failed)===JSON.stringify(base.failed)?'base/env':'investigate';
  rows.push({file,mode,...current,base,classification});save();console.log('HUDFIX3_TEST '+JSON.stringify(rows.at(-1)));
}
console.log('HUDFIX3_REGRESSIONS '+JSON.stringify({runs:rows.length,pass:rows.filter(r=>r.classification==='pass').length,baseEnv:rows.filter(r=>r.classification==='base/env').length,investigate:rows.filter(r=>r.classification==='investigate').length}));
process.exitCode=rows.some(r=>r.classification==='investigate')?1:0;
