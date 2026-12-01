import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {GLB_PART_BYTES} from '../../js/glbparts.js';

// Local source/immutable asset host. No production connections or deployment.
export async function serveActivities({port=16900,root=path.resolve('.'),revision=null}={}) {
  const gitFile=name=>execFileSync('git',['show',`${revision}:${name}`],{maxBuffer:256*1024*1024,stdio:['ignore','pipe','pipe']});
  const source=name=>revision?gitFile(name):fs.readFileSync(path.join(root,name));
  const assetSha=source('js/assets.js').toString().match(/ASSETS_SHA = '([^']+)'/)[1];
  const audioSha=JSON.parse(source('content/audio/manifest.json')).storageSha;
  const cache=new Map(),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
  const server=http.createServer((req,res)=>{
    const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html',file=path.resolve(root,name);
    if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
    try{
      let bytes;
      const referenceBg={'46addd125f0a05118650afc333ad0570':'game-pc-night.png','79a4281d8402fb8f0b834e06f1407366':'game-pc-day.png','04df214922ea28586ef110c91d899f82':'game-phone-night.png','bf7e939f352dfb969389ba78dd6d334f':'game-phone-day.png'}[name.replace(/^_blob\//,'')];
      if(name.startsWith('_blob/')&&referenceBg)bytes=fs.readFileSync('C:/Users/Admin/hp-world-work/design/act-compact-canvas/bg-screenshots/'+referenceBg);
      else if(revision){try{if(!cache.has('source:'+name))cache.set('source:'+name,gitFile(name));bytes=cache.get('source:'+name);}catch{}}
      else if(fs.existsSync(file))bytes=fs.readFileSync(file);
      if(!bytes&&/^(assets|assets_lite)\//.test(name)){
        const part=name.match(/^(.*\.glb)\.part(\d+)$/),original=part?part[1]:name;
        if(!cache.has(original))cache.set(original,execFileSync('git',['show',`${name.includes('/audio/')?audioSha:assetSha}:${original}`],{maxBuffer:256*1024*1024,stdio:['ignore','pipe','pipe']}));bytes=cache.get(original);
        if(part)bytes=bytes.subarray(Number(part[2])*GLB_PART_BYTES,(Number(part[2])+1)*GLB_PART_BYTES);
      }
      if(!bytes)throw Error('missing');
      res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(bytes);
    }catch{res.writeHead(404).end();}
  });
  await new Promise(r=>server.listen(port,'127.0.0.1',r));return server;
}
