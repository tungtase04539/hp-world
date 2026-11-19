// Serial direct-reference gates, both loader modes; exact-base controls for reds.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root=process.cwd(),out=path.join(root,'E/reference-gates');fs.mkdirSync(out,{recursive:true});
const files=JSON.parse(fs.readFileSync(path.join(root,'E/references.json'),'utf8'));
const results=[];
const run=(file,mode,base=false)=>{
  const cwd=base?path.join(root,'E/base'):root,args=[...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test',file];
  const r=spawnSync(process.execPath,args,{cwd,encoding:'utf8',timeout:600000,maxBuffer:16<<20});
  const log=(r.stdout||'')+(r.stderr||''),name=file.replaceAll('/','_')+'.'+mode+(base?'.base':'')+'.log';fs.writeFileSync(path.join(out,name),log);
  return {code:r.status,signal:r.signal,error:r.error?.message,log:name,failures:log.split('\n').filter(s=>/^[✖]|not ok/.test(s)).map(s=>s.replace(/ \([\d.]+ms\)/g,''))};
};
for(const file of files)for(const mode of ['plain','preload']){
  const branch=run(file,mode),row={file,mode,branch};
  if(branch.code!==0&&fs.existsSync(path.join(root,'E/base',file))){row.base=run(file,mode,true);row.baseEnv=row.base.code!==0&&JSON.stringify(row.base.failures)===JSON.stringify(branch.failures);}
  results.push(row);fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2)+'\n');
  console.log('NQROOMS1_REFERENCE '+JSON.stringify({file,mode,code:branch.code,baseCode:row.base?.code,baseEnv:row.baseEnv}));
}
