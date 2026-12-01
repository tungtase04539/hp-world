import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {spawn} from 'node:child_process';
const root=path.resolve(process.argv[2]||'E/dist');
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).on('error',()=>res.writeHead(404).end()).pipe(res);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{const p=spawn('timeout',['240s',process.execPath,'tools/diag.mjs','--port',String(server.address().port),'--quality','lite','--server','off'],{stdio:'inherit',env:{...process.env,HPW_QA_EXTRA:'&qaTier=1&assetsrc=pages&v2=0&nq2011=0&schools2011=0'}});process.exitCode=await new Promise(r=>p.on('exit',c=>r(c??1)));}
finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
