// Serve the exact Pages artifact, never source-tree/CDN fallbacks. Loopback only.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const [directory, value, output] = process.argv.slice(2), root = path.resolve(directory), port = Number(value);
if (!Number.isInteger(port) || !(port===0||(port>=12380&&port<=12399)||(port>=12560&&port<=12579)||port===13300||port===13301||port===13780||port===13781||port===14020) || !fs.existsSync(root + '.build.json')) throw Error('Expected owned release artifact and port');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.ogg':'audio/ogg','.wasm':'application/wasm'};
const requests=[];
// Windows is case-insensitive; Pages is not. Reject wrong-case paths here too.
const files=new Set(fs.readdirSync(root,{recursive:true}).filter(p=>fs.statSync(path.join(root,p)).isFile()).map(p=>p.replaceAll('\\','/')));
const server=http.createServer(async(req,res)=>{
 res.on('error',()=>{});
 const name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
 res.on('finish',()=>requests.push({method:req.method,path:name,status:res.statusCode}));
 if(req.method==='POST'&&name==='/__fin_assets_close'){res.end('closing');server.close(()=>process.exit());setTimeout(()=>server.closeAllConnections(),100).unref();return;}
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
 try{
  const relative=(name.endsWith('/')?name+'index.html':name).replace(/^\//,'');
  if(!files.has(relative))throw Error('not in release');
  let file=path.resolve(root,relative);
  if(file!==root&&!file.startsWith(root+path.sep))throw Error('outside root');
  let stat=await fs.promises.stat(file);if(stat.isDirectory()){file=path.join(file,'index.html');stat=await fs.promises.stat(file);}
  if(!stat.isFile())throw Error('not a file');
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');let start=0,end=stat.size-1;
  if(range){start=Number(range[1]);end=range[2]?Math.min(Number(range[2]),end):end;if(start>end){res.writeHead(416);res.end();return;}}
  res.writeHead(range?206:200,{'content-type':mime[path.extname(file)]||'application/octet-stream','content-length':end-start+1,'cache-control':'no-store','accept-ranges':'bytes',...(range?{'content-range':`bytes ${start}-${end}/${stat.size}`}:{})});
  if(req.method==='HEAD'||stat.size===0){res.end();return;}fs.createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);
 }catch{if(res.headersSent){res.destroy();return;}res.writeHead(404);res.end('Not found');}
});
// Port 0 lets concurrent test processes use the socket actually bound by Node.
let boundPort;
process.on('exit',()=>fs.writeFileSync(output,JSON.stringify({root,port:boundPort,requests,missing:requests.filter(r=>r.status===404),closed:true},null,2)));
server.listen({host:'127.0.0.1',port,exclusive:true},()=>{boundPort=server.address().port;console.log('FIN-ASSETS artifact ready',boundPort);});
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>server.close(()=>process.exit()));
