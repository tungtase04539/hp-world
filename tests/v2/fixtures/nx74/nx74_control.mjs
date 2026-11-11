import fs from 'node:fs';
import path from 'node:path';

export function publish(file,value){
 const temporary=file+'.'+process.pid+'.pending';
 fs.writeFileSync(temporary,JSON.stringify(value)+'\n');fs.renameSync(temporary,file);
}
// Observable file/IPC handoff, with no timing sleeps or fabricated target output.
export function waitFile(file,{signal,timeout=30000}={}){
 if(fs.existsSync(file))return Promise.resolve();
 return new Promise((resolve,reject)=>{
  let watcher,timer;
  const done=error=>{watcher?.close();clearTimeout(timer);signal?.removeEventListener('abort',abort);error?reject(error):resolve();};
  const check=()=>{if(fs.existsSync(file))done();};
  const abort=()=>done(signal.reason??Error('nx74_cancelled'));
  watcher=fs.watch(path.dirname(file),check);
  watcher.once('error',done);timer=setTimeout(()=>done(Error('nx74_readiness_timeout:'+path.basename(file))),timeout);
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();else check();
 });
}
let announced=false;
export async function checkpoint(name,{signal}={}){
 const dir=process.env.NX74_CONTROL;
 if(!dir||announced)return;
 announced=true;
 publish(path.join(dir,'target.ready.json'),{name,pid:process.pid,at:Date.now()});
 await waitFile(path.join(dir,'target.proceed'),{signal});
}
