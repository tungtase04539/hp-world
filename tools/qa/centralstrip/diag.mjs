// Own two ephemeral static servers, then run the unchanged diagnostic on BASE
// and candidate. The GPU CLI grants the family one native lease before D 240.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
const E=path.resolve(process.argv[2]),BASE=path.resolve(process.argv[3]);
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.wasm':'application/wasm'};
async function serve(root){
 const server=http.createServer((req,res)=>{
  res.setHeader('Content-Security-Policy',"connect-src 'self' blob: data:; img-src 'self' blob: data:");
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.stat(file,(e,s)=>{if(e||!s.isFile()){res.writeHead(404).end();return;}
   res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));return {server,port:server.address().port};
}
const servers=[],report=[];
try{
 for(const [kind,root] of [['base',BASE],['final',ROOT]]){
  const {server,port}=await serve(root.replace(/[\/]$/,''));servers.push(server);
  const log=path.join(E,'diag-'+kind+'.log'),stream=fs.openSync(log,'w');
  const args=[path.join(ROOT,'tools/qa/gpulock.mjs'),'run','--','timeout','300','node',path.join(root,'tools/diag.mjs'),'--port',String(port)];
  const child=spawn(process.execPath,args,{cwd:root,stdio:['ignore',stream,stream]});
  const exit=await new Promise(r=>child.on('exit',(code,signal)=>r({code,signal})));fs.closeSync(stream);
  report.push({kind,port,log:path.basename(log),...exit});console.log('CENTRALSTRIP_DIAG '+JSON.stringify(report.at(-1)));
  await new Promise(r=>server.close(r));servers.pop();
 }
}finally{
 for(const s of servers)await new Promise(r=>s.close(r));
 fs.writeFileSync(path.join(E,'diag.json'),JSON.stringify({runs:report,serversStopped:true},null,2));
}
process.exitCode=report.every(r=>r.code===0)?0:1;
