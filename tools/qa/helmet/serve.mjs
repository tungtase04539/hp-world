import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
export async function serve(root, {html=null} = {}) {
  root=path.resolve(root);
  const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
  const server=http.createServer((req,res)=>{try{
    if(html!==null&&new URL(req.url,'http://localhost').pathname==='/helmet-bench.html'){res.writeHead(200,{'Content-Type':'text/html'});res.end(html);return;}
    let file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
    if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');
    if(!file.startsWith(root+path.sep))throw Error('path');
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
  }catch{res.writeHead(404);res.end('missing');}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  return {port:server.address().port,async close(){server.closeAllConnections();await new Promise(r=>server.close(r));}};
}
