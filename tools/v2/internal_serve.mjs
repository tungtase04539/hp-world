import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.wasm':'application/wasm',
  '.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg'};

/** Root query default only; no source, HTML, asset, flag or response rewriting. */
export async function startI1InternalServe({root,host='127.0.0.1',port=0,defaultV2=true,publicLike=false}={}){
  if(host!=='127.0.0.1')throw Error('i1_serve_loopback_required');
  if(!root||!fs.statSync(root).isDirectory())throw Error('i1_serve_root_required');
  root=fs.realpathSync(root);
  const server=http.createServer((req,res)=>{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
    let url,relative;
    try{url=new URL(req.url,'http://127.0.0.1');relative=decodeURIComponent(url.pathname).replace(/^\/+/, '');}
    catch{res.writeHead(400).end();return;}
    if(relative.includes('\0')||relative.includes('\\')||relative.split('/').includes('..')||relative.split('/').some(s=>s.startsWith('.'))){res.writeHead(403).end();return;}
    if(defaultV2&&url.pathname==='/'&&!url.searchParams.has('v2')){
      url.searchParams.set('v2','1');res.writeHead(302,{location:url.pathname+url.search,'cache-control':'no-store'}).end();return;
    }
    if(publicLike&&relative.startsWith('content/v2/')){res.writeHead(404).end('404');return;}
    const file=path.join(root,relative||'index.html');
    fs.realpath(file,(error,real)=>{
      if(error){res.writeHead(404).end('404');return;}
      if(!real.startsWith(root+path.sep)){res.writeHead(403).end();return;}
      fs.stat(real,(err,stat)=>{
        if(err||!stat.isFile()){res.writeHead(404).end('404');return;}
        res.writeHead(200,{'content-type':types[path.extname(real)]??'application/octet-stream','content-length':stat.size,'cache-control':'no-store'});
        if(req.method==='HEAD')res.end();else fs.createReadStream(real).on('error',()=>res.destroy()).pipe(res);
      });
    });
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,resolve);});
  let closing;
  return {host,port:server.address().port,url:`http://${host}:${server.address().port}`,
    close:()=>closing??=(async()=>{server.closeIdleConnections();await new Promise(resolve=>server.close(resolve));})()};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),get=(key,d)=>{const i=args.indexOf('--'+key);return i<0?d:args[i+1];};
  try{
    const server=await startI1InternalServe({root:get('root'),port:Number(get('port','0'))});
    console.log(JSON.stringify({internalOnly:true,url:server.url}));
    for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>{void server.close();});
  }catch(error){console.error(error.message);process.exitCode=1;}
}
