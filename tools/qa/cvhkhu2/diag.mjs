// Run the unchanged repository diagnostic against an owned ephemeral server.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const root=path.resolve(process.env.CVHKHU2_ROOT||fileURLToPath(new URL('../../../',import.meta.url)));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
 fs.stat(file,(err,s)=>{if(err||!s.isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port=server.address().port;console.log('CVHKHU2_DIAG_OWNED_PORT '+port);
try{
 const child=spawn(process.execPath,[path.join(root,'tools/diag.mjs'),'--port',String(port),...(process.argv.includes('--software')?['--software']:[])],{cwd:root,stdio:'inherit',env:{...process.env,CHROME_PATH:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}});
 process.exitCode=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',(code,signal)=>resolve(code??(signal?1:0)));});
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));console.log('CVHKHU2_DIAG_SERVER_CLOSED');}
