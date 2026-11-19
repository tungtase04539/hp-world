// Run the unchanged city diagnostic against our own ephemeral packaged server.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
const arg=(key,fallback)=>{const i=process.argv.indexOf('--'+key);return i<0?fallback:process.argv[i+1];};
const root=path.resolve(arg('build','E/dist')),out=path.resolve(arg('out','E/nqfinal-diag'));
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ogg':'audio/ogg'};
const server=http.createServer((req,res)=>{
  try{
    const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html',file=path.resolve(root,rel);
    if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())throw Error('missing');
    res.setHeader('Content-Type',mime[path.extname(file)]??'application/octet-stream');fs.createReadStream(file).pipe(res);
  }catch{res.writeHead(404);res.end('missing');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
  const rows=[];
  for(const quality of ['full','lite']){
    const fd=fs.openSync(path.join(out,'diag-'+quality+'.log'),'w'),start=Date.now();
    const env={...process.env,HPW_QA_EXTRA:'&assetsrc=pages&qaTier='+(quality==='full'?3:1)+'&time=10.5&timefreeze=1'};
    const child=spawn(process.execPath,['tools/diag.mjs','--port',String(server.address().port),'--quality',quality,'--server','off'],{env,stdio:['ignore',fd,fd],timeout:600000});
    const result=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',(code,signal)=>resolve({code,signal}));});fs.closeSync(fd);
    rows.push({quality,...result,ms:Date.now()-start});console.log('NQFINAL_DIAG',JSON.stringify(rows.at(-1)));
    fs.writeFileSync(path.join(out,'diag.json'),JSON.stringify(rows,null,2)+'\n');if(result.code!==0)process.exitCode=1;
  }
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
