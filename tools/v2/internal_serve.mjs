import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';

const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.json':'application/json','.wasm':'application/wasm','.glb':'model/gltf-binary',
  '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2',
  '.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav','.m4a':'audio/mp4','.gz':'application/gzip',
  '.woff':'font/woff','.ttf':'font/ttf','.otf':'font/otf','.ktx2':'image/ktx2','.ico':'image/x-icon',
  '.webmanifest':'application/manifest+json','.bin':'application/octet-stream'};

export async function startI1InternalServe({root,host='127.0.0.1',port=0}={}){
  if(host!=='127.0.0.1')throw Error('i1_loopback_only');
  if(typeof root!=='string'||!Number.isInteger(port)||port<0||port>65535)throw Error('i1_serve_options');
  root=fs.realpathSync(root);
  const server=http.createServer((req,res)=>{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
    let url,parts;
    try{url=new URL(req.url,'http://127.0.0.1');parts=decodeURIComponent(url.pathname).split('/').filter(Boolean);}
    catch{res.writeHead(400).end();return;}
    if(parts.some(p=>p.startsWith('.')||p.includes('\\')||p.includes('\0'))){res.writeHead(403).end();return;}
    if((url.pathname==='/'||url.pathname==='/index.html')&&!url.searchParams.has('v2')){
      url.searchParams.set('v2','1');res.writeHead(302,{location:url.pathname+url.search,'cache-control':'no-store'}).end();return;
    }
    const candidate=path.join(root,...(parts.length?parts:['index.html']));
    let file,stat;
    try{file=fs.realpathSync(candidate);stat=fs.statSync(file);}catch{res.writeHead(404).end('404');return;}
    if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
    if(!stat.isFile()){res.writeHead(404).end('404');return;}
    res.writeHead(200,{'content-type':mime[path.extname(file).toLowerCase()]??'application/octet-stream','content-length':stat.size,
      'cache-control':'no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'});
    if(req.method==='HEAD')res.end();else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,resolve);});
  let closing;
  return Object.freeze({host,port:server.address().port,url:`http://${host}:${server.address().port}`,
    close:()=>closing??=new Promise(resolve=>{server.close(resolve);server.closeAllConnections();})});
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const {values}=parseArgs({options:{root:{type:'string'},port:{type:'string'}},strict:true,allowPositionals:false});
    const server=await startI1InternalServe({root:values.root,port:Number(values.port??0)});
    console.log(JSON.stringify({url:server.url,internalOnly:true}));
    for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{void server.close().then(()=>{process.exitCode=0;});});
  }catch(error){console.error(error.message);process.exitCode=1;}
}
