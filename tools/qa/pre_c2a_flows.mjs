// Reuse established functional checks on PRE-C2A's allocated ports and evidence path.
import fs from 'node:fs';
import { spawn } from 'node:child_process';
const out='C:/Users/Admin/hp-world-work/phaseD/c2/pre-c2a-evidence';
const run=(cmd,args,log)=>new Promise(resolve=>{
  const fd=fs.openSync(`${out}/${log}.log`,'w');
  const p=spawn(cmd,args,{windowsHide:true,stdio:['ignore',fd,fd]});
  p.on('error',error=>{fs.writeSync(fd,String(error));});
  p.on('close',code=>{fs.closeSync(fd);fs.writeFileSync(`${out}/${log}.exit`,String(code??1));resolve();});
});
for(const [name,ports,folder] of [
  ['home_review',{'10010':10202,'10011':10203,'10012':10204},'home'],
  ['interior_review',{'10100':10205,'10101':10206,'10102':10207},'interior'],
  ['life_online',{'10050':10210,'10051':10211,'10052':10212},'life'],
]){
  const dest=`tools/qa/.pre_c2a_${name}.mjs`;
  let source=fs.readFileSync(`tools/qa/${name}.mjs`,'utf8');
  for(const [old,port] of Object.entries(ports))source=source.replaceAll(old,String(port));
  source=source.replace(/const origin='([^']+)',out='[^']+'/,`const origin='$1',out='${out}/${folder}'`)
    .replace(/const out='[^']+'/g,`const out='${out}/${folder}'`);
  fs.mkdirSync(`${out}/${folder}`,{recursive:true});fs.writeFileSync(dest,source);
  const port=Object.values(ports)[0],fd=fs.openSync(`${out}/${folder}-http.log`,'w');
  const server=spawn('python',['tools/qa/pre_c2a_server.py',String(port)],{windowsHide:true,stdio:['ignore',fd,fd]});
  try{
    for(let i=0;i<50;i++){try{if((await fetch(`http://127.0.0.1:${port}/`)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
    await run(process.execPath,[dest],folder);
  }finally{server.kill();fs.closeSync(fd);fs.unlinkSync(dest);}
}
