// Own and close the baseline server even if diag fails. Run only via b2_diag.sh.
import fs from 'node:fs';
import {spawn,spawnSync} from 'node:child_process';
import {collectGlbUrls,parseAssetsSha,liteOf} from '../../asset_urls.mjs';
const root='C:/Users/Admin/hp-world-work/char/n2_b2';
const read=p=>fs.readFileSync(p,'utf8'),sha=parseAssetsSha(read('js/assets.js'));
if(process.argv.includes('--prepare')){
 for(const url of collectGlbUrls(read).flatMap(u=>[u,liteOf(u)])){
  const file=`${root}/game-baseline/${url}`;if(fs.existsSync(file))continue;
  const disk=fs.statfsSync('C:/');if(disk.bavail*disk.bsize<=45*1024**3)throw Error('Disk floor');
  const r=spawnSync('git',['show',`${sha}:${url}`],{maxBuffer:100*1024**2,windowsHide:true});if(r.status!==0)throw Error(String(r.stderr));
  fs.mkdirSync(file.slice(0,file.lastIndexOf('/')),{recursive:true});fs.writeFileSync(file,r.stdout);
 }
 console.log(`Prepared pinned game baseline ${sha}`);
}else{
 let server;try{
 server=spawn('python',['-u','tools/char/n2/b2_serve.py','9589'],{windowsHide:true,stdio:['ignore','pipe','ignore']});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Server timeout')),15000);server.once('error',reject);server.once('exit',code=>reject(Error(`Server exit ${code}`)));server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(timer);resolve();}});});
 const quality=process.argv.includes('--full')?'full':process.env.HPW_GPU==='igpu'?'lite':'full';
 const log=fs.openSync(`${root}/diag_${quality}.log`,'w');
 try{const child=spawn(process.execPath,['tools/diag.mjs','--port','9589','--quality',quality],{windowsHide:true,stdio:['ignore',log,log]});process.exitCode=await new Promise((r,j)=>{child.on('error',j);child.on('exit',r);});}finally{fs.closeSync(log);}
 console.log(read(`${root}/diag_${quality}.log`));
 }finally{if(server&&server.exitCode===null&&server.signalCode===null){const stopped=new Promise(r=>server.once('exit',r));server.kill();await stopped;}}
}
