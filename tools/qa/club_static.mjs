// Private QA static host. Node binding is exclusive on Windows, avoiding the
// duplicate-bind behaviour of python http.server. Never part of Pages/server.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.wasm':'application/wasm','.webmanifest':'application/manifest+json'};
const server=http.createServer(async(req,res)=>{
 res.on('error',()=>{});
 try{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
  const name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname),file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
  if(!file.toLowerCase().startsWith(root.toLowerCase()+path.sep)||name.split(/[\\/]/).some(p=>p.startsWith('.'))||name.startsWith('/server/')){res.writeHead(403);return res.end();}
  const stat=await fs.promises.stat(file);if(!stat.isFile()){res.writeHead(404);return res.end();}
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');let start=0,end=stat.size-1;
  if(range){start=Number(range[1]);end=range[2]?Math.min(Number(range[2]),end):end;if(start>end){res.writeHead(416);return res.end();}}
  res.writeHead(range?206:200,{'content-type':mime[path.extname(file)]||'application/octet-stream','content-length':end-start+1,'cache-control':'no-store','accept-ranges':'bytes',...(range?{'content-range':`bytes ${start}-${end}/${stat.size}`}:{})});
  if(req.method==='HEAD')return res.end();fs.createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);
 }catch{if(!res.headersSent)res.writeHead(404);res.end();}
});
const port=Number(process.env.LD_CLOCK_PORT||9730);
server.listen({port,host:'127.0.0.1',exclusive:true},()=>console.log(`QA exclusive static ready ${port}`));
const close=()=>server.close(()=>process.exit());process.on('SIGTERM',close);process.on('SIGINT',close);
