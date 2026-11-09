import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
const root=path.resolve(process.argv[2]||process.cwd()),port=Number(process.argv[3]||8177),assetRoot=path.resolve(process.argv[4]||root);
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg','.png':'image/png','.webp':'image/webp','.wasm':'application/wasm'};
http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname),base=/^\/(assets|assets_lite)\//.test(pathname)?assetRoot:root;
  const file=path.resolve(base,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(base+path.sep)){res.writeHead(403).end();return;}
  if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
}).listen(port,'127.0.0.1',()=>console.log(JSON.stringify({root,assetRoot,port})));
