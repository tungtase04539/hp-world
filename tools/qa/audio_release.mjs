// Own the release fixture listener: no stale server and no borrowed processes.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {args} from './launch.mjs';
const a=args(),root=path.resolve(a.get('build','')),port=+a.get('port','12248'),out=path.resolve(a.get('out','../qa/audio-release'));
if(!Number.isInteger(port)||!((port>=12240&&port<=12259)||(port>=12560&&port<=12579)||port===13304||port===13784))throw Error('AUDIO-PROD port outside reserved range');
const mode=a.get('mode','all');
if(!['all','full-pc','lite-pc','lite-mobile'].includes(mode))throw Error('Unknown AUDIO-PROD mode');
const version=JSON.parse(fs.readFileSync(path.join(root,'version.json'),'utf8'));
fs.mkdirSync(out,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
  const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://fixture').pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  let stat;try{stat=fs.statSync(file);}catch{res.writeHead(404).end();return;}if(!stat.isFile()){res.writeHead(404).end();return;}
  let start=0,end=stat.size-1,status=200;const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  if(range){start=+range[1];end=range[2]?Math.min(+range[2],end):end;status=206;if(start>end){res.writeHead(416).end();return;}}
  const headers={'content-type':types[path.extname(file)]||'application/octet-stream','content-length':end-start+1,'accept-ranges':'bytes','cache-control':'no-store'};
  if(status===206)headers['content-range']=`bytes ${start}-${end}/${stat.size}`;
  res.writeHead(status,headers);if(req.method==='HEAD'||stat.size===0)res.end();else fs.createReadStream(file,{start,end}).pipe(res);
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
try{
  const served=await(await fetch(`http://127.0.0.1:${port}/version.json`)).json();
  if(served.sha!==version.sha)throw Error('Stale release listener');
  fs.writeFileSync(path.join(out,'version.json'),JSON.stringify(served,null,2));
  const run=(script,extra,log)=>new Promise(resolve=>{
    const fd=fs.openSync(path.join(out,log),'w');
    const child=spawn(process.execPath,[script,'--port',String(port),...extra],{stdio:['ignore',fd,fd],env:{...process.env,HPW_QA_EXTRA:'&assetsrc=pages'}});
    child.once('exit',code=>{fs.closeSync(fd);console.log(log,code);resolve(code);});
  });
  const codes=[];
  for(const [quality,mobile] of [['full',false],['lite',false],['lite',true]]){
    const name=quality+(mobile?'-mobile':'-pc');
    if(mode!=='all'&&mode!==name)continue;
    codes.push(await run('tools/qa/audio_prod.mjs',['--quality',quality,'--sha',version.sha,'--out',path.join(out,name),...(a.has('roles')?['--roles']:[]),...(mobile?['--mobile','1']:[])],name+'.log'));
  }
  if(mode==='all')for(const quality of ['full','lite'])codes.push(await run('tools/diag.mjs',['--quality',quality,'--server','off'],`diag-${quality}.log`));
  process.exitCode=codes.some(c=>c!==0)?1:0;
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
