// NQHUD2: bounded direct references, each plain and registered; compare each red on the pinned checkout.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const arg=(k,d)=>process.argv.includes('--'+k)?process.argv[process.argv.indexOf('--'+k)+1]:d;
const out=path.resolve(arg('out','E/hud2-tests')),base=path.resolve(arg('base','E/base')),root=process.cwd();
fs.mkdirSync(out,{recursive:true});
const files=fs.readFileSync(arg('files',path.join(out,'direct-references.txt')),'utf8').trim().split('\n').filter(Boolean),rows=[];
for(const file of files){
  const browser=/playwright|chromium|puppeteer/.test(fs.readFileSync(file,'utf8'));
  if(browser!==process.argv.includes('--browser'))continue;
  for(const mode of ['plain','registered']){
    const run=(cwd,suffix)=>{
      const log=path.basename(file,'.mjs')+'-'+mode+suffix+'.log',fd=fs.openSync(path.join(out,log),'w');
      const args=[...(mode==='registered'?['--import','./tests/net/register.mjs']:[]),'--test',file];
      const r=spawnSync('timeout',['180s',process.execPath,...args],{cwd,env:{...process.env,...(browser?{NQFIX3_GPU:'1'}:{})},stdio:['ignore',fd,fd]});fs.closeSync(fd);return {status:r.status,signal:r.signal,log};
    };
    const result=run(root,''),control=result.status!==0&&fs.existsSync(path.join(base,file))?run(base,'-base'):null;
    rows.push({file,mode,browser,...result,base:control});console.log('NQHUD2_RELATED '+file+' '+mode+' exit='+result.status+(control?' base='+control.status:''));
    fs.writeFileSync(path.join(out,arg('label',browser?'related-browser':'related-node')+'.json'),JSON.stringify(rows,null,2)+'\n');
  }
}
