// Loopback only, ephemeral port. Missing pinned assets come from local Git objects;
// no fetch, install, persistent server or changes to the asset checkout.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json',
  '.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp',
  '.svg':'image/svg+xml','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg','.bin':'application/octet-stream'};
export async function serveRoot(root,out){
  root=path.resolve(root);out=path.resolve(out);fs.mkdirSync(path.join(out,'asset-cache'),{recursive:true});
  const pin=/export const ASSETS_SHA = '([a-f0-9]{40})'/.exec(fs.readFileSync(path.join(root,'js/assets.js'),'utf8'))?.[1];
  const cache=new Map(),served=new Set(),missing=new Set(),gitEnv={...process.env,GIT_NO_LAZY_FETCH:'1',GIT_TERMINAL_PROMPT:'0'};
  async function asset(relative){
    if(cache.has(relative))return cache.get(relative);
    const result=(async()=>{
      if(!/^(assets(?:_lite)?|audio|sfx|horizon|textures|data|lib|content|fonts)\//.test(relative))return null;
      for(const revision of [pin,'HEAD'].filter(Boolean)){
        try{
          const object=revision+':'+relative;
          const oid=execFileSync('git',['rev-parse','--verify',object],{cwd:root,env:gitEnv,encoding:'utf8',timeout:10000,stdio:['ignore','pipe','ignore']}).trim();
          if(!/^[a-f0-9]{40}$/.test(oid))continue;
          const dest=path.join(out,'asset-cache',createHash('sha256').update(object).digest('hex'));
          if(!fs.existsSync(dest))await new Promise((resolve,reject)=>{
            const fd=fs.openSync(dest,'w'),child=spawn(process.execPath,[path.join(out,'deadline.mjs'),'30','git','cat-file','blob',oid],{cwd:root,env:gitEnv,stdio:['ignore',fd,'ignore']});
            child.on('error',reject);child.on('exit',code=>{fs.closeSync(fd);code===0?resolve():reject(Error('asset object unreadable'));});
          });
          served.add(relative);return dest;
        }catch{}
      }
      missing.add(relative);return null;
    })();cache.set(relative,result);return result;
  }
  const server=http.createServer(async(req,res)=>{
    try{
      const relative=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).replace(/^\//,'')||'index.html';
      const file=path.resolve(root,relative);
      if(!file.startsWith(root+path.sep)||relative.split('/').some(p=>p.startsWith('.'))){res.writeHead(403);res.end();return;}
      let local=file;
      if(!fs.existsSync(local)||!fs.statSync(local).isFile())local=await asset(relative);
      if(!local){res.writeHead(404);res.end('missing');return;}
      res.writeHead(200,{'Content-Type':mime[path.extname(relative)]||'application/octet-stream','Cache-Control':'no-store'});
      fs.createReadStream(local).on('error',()=>res.destroy()).pipe(res);
    }catch{res.writeHead(500);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {port:server.address().port,async close(){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
    fs.writeFileSync(path.join(out,'asset-cache','manifest.json'),JSON.stringify({pin,served:[...served].sort(),missing:[...missing].sort()},null,2)+'\n');}};
}
