// Serve only the requested package, on an ephemeral loopback port, then run the
// unchanged repository diagnostic. Spawn gpulock immediately around the browser child.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
const root=path.resolve(process.argv[2]||'E/dist');
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 let file;try{file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));}catch{res.writeHead(400).end();return;}
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
 if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 const result=await new Promise((resolve,reject)=>{
  const c=spawn(process.execPath,['tools/qa/gpulock.mjs','run','--',process.execPath,'--import','./tools/qa/roadclear/diag_register.mjs','tools/diag.mjs','--port',String(server.address().port),'--server','off'],{cwd:process.cwd(),env:{...process.env,HPW_QA_EXTRA:'&qaTier=3&assetsrc=pages&memtour=0'},stdio:'inherit'});
  c.on('error',reject);c.on('exit',(code,signal)=>resolve({code,signal}));
 });
 console.log('ROADCLEAR3_DIAG '+JSON.stringify({root,...result}));process.exitCode=result.code??1;
}finally{await new Promise(r=>server.close(r));}
