// Run the required browser diagnostic on our packaged tree and an ephemeral port.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
const root=path.resolve(process.argv[2]??'E/dist'),temp='/Users/macstudio/hp-world-work/tmp/HVTTURN2';
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}if(u.pathname==='/favicon.ico'){res.writeHead(204).end();return;}res.setHeader('Content-Type',mime[path.extname(f)]??'application/octet-stream');if(fs.existsSync(f)&&fs.statSync(f).isFile())fs.createReadStream(f).pipe(res);else res.writeHead(404).end();});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{const child=spawn(process.execPath,['tools/qa/gpulock.mjs','run','--',process.execPath,'tools/diag.mjs','--port',String(server.address().port),'--server','off'],{stdio:'inherit',timeout:660000,env:{...process.env,TMPDIR:temp,HPW_DEBUG_DIR:temp,HPW_QA_EXTRA:'&assetsrc=pages'}});process.exitCode=await new Promise(r=>child.on('exit',code=>r(code??1)));}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
