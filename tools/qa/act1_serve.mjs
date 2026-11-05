// ACT1 base overlay: all allowed product paths, identical binary assets.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const args=process.argv.slice(2),get=(k,d)=>args.includes('--'+k)?args[args.indexOf('--'+k)+1]:d;
const root=process.cwd(),port=Number(get('port','18281')),base=get('base','b5304f07'),cache=new Map();
if(port<18280||port>18299)throw Error('ACT1 port range');
const overlay=/^(js\/act3d\/|js\/hobby\/kite_(world|camera)\.js$|css\/ui3\/(touch-fit|board3d)\.css$|js\/ui3\/board-directory\.js$)/;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const server=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html',file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  try{
    if(base&&overlay.test(rel)){
      if(!cache.has(rel))cache.set(rel,execFileSync('git',['show',base+':'+rel],{maxBuffer:4e6}));
      res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(cache.get(rel));return;
    }
    if(!fs.statSync(file).isFile())throw Error('not file');
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
  }catch{console.log('404',rel);res.writeHead(404).end();}
});
server.listen(port,'127.0.0.1',()=>console.log(JSON.stringify({pid:process.pid,port,base})));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{server.closeAllConnections();server.close(()=>process.exit());});
