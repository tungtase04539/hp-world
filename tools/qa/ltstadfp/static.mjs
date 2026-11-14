// Adapted from the supplied LTSTADbFUF static server; local files only.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
export async function staticServer(root, out, assetRoot = root) {
  const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.glb':'model/gltf-binary','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg','.gz':'application/gzip'};
  const server=http.createServer((req,res)=>{
    const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';
    try {
      let file=path.resolve(root,rel);
      if(!file.startsWith(root+'/')) throw Error('outside');
      if (!fs.existsSync(file) && /^(assets|assets_lite)\//.test(rel)) file=path.resolve(assetRoot,rel);
      if(!file.startsWith(root+'/')&&!file.startsWith(assetRoot+'/'))throw Error('outside asset root');
      if(!fs.statSync(file).isFile())throw Error('missing');
      res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
      const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
    } catch {fs.appendFileSync(out+'/static-404.log',rel+'\n');res.writeHead(404);res.end('Not found');}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {port:server.address().port,close:async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));}};
}
