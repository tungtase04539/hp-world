import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.ogg':'audio/ogg','.glb':'model/gltf-binary'};
export function artifactServer(directory,record=()=>{}){
 const root=path.resolve(directory);
 return http.createServer((req,res)=>{
  let file;try{file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(file!==root&&!file.startsWith(root+path.sep))throw Error('outside artifact');if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');}catch{res.writeHead(404).end();record({url:req.url,status:404});return;}
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
  let stat;try{stat=fs.statSync(file);if(!stat.isFile())throw Error('not a file');}catch{res.writeHead(404).end();record({url:req.url,status:404});return;}
  res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream','content-length':stat.size,'cache-control':'no-cache'});
  record({url:req.url,status:200,bytes:stat.size});if(req.method==='HEAD')res.end();else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const out=process.env.ONLINE_VERIFY_OUT,port=Number(process.env.ONLINE_VERIFY_PORT_BASE),requests=[];
 const space=fs.statfsSync(out),freeBytes=space.bavail*space.bsize;
 if(freeBytes<512*1024*1024)throw Error('OV9-A evidence volume needs at least 512 MiB free before starting; available='+freeBytes);
 console.log('OV9-A evidence volume free bytes',freeBytes);
 const server=artifactServer(process.env.ONLINE_VERIFY_DIST,row=>requests.push({at:new Date().toISOString(),...row}));
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
 const started=new Date().toISOString();console.log('OV9-A artifact HTTP listening on loopback',port,'pid',process.pid);
 let code=1;
 try{
  const child=spawn(process.execPath,['tools/qa/gpulock.mjs','run','--','node','tools/qa/online_verify_compose.mjs'],{stdio:'inherit',env:process.env,windowsHide:true});
  code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',value=>resolve(value??1));});
 }finally{
  await new Promise(resolve=>server.close(resolve));
  fs.writeFileSync(path.join(out,'http-result.json'),JSON.stringify({pid:process.pid,port,bind:'127.0.0.1',freeBytesAtStart:freeBytes,started,finished:new Date().toISOString(),closed:true,requests},null,2));
 }
 process.exitCode=code;
}
