import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {execFileSync} from 'node:child_process';

export async function leanServer(root, port) {
  root = path.resolve(root);
  const assets = fs.readFileSync(path.join(root, 'js/assets.js'), 'utf8').match(/ASSETS_SHA = '([^']+)'/)[1];
  const audio = JSON.parse(fs.readFileSync(path.join(root, 'content/audio/manifest.json'), 'utf8')).storageSha;
  const cache = new Map();
  const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2'};
  const server = http.createServer((req,res) => {
    try {
      const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1) || 'index.html';
      const file = path.resolve(root, name);
      if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
      let body;
      if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file);
      else if (/^(assets|assets_lite)\//.test(name)) {
        const part=name.match(/\.part(\d+)$/),original=part?name.slice(0,part.index):name;
        if (!cache.has(original)) cache.set(original, execFileSync('git', ['show', `${name.includes('/audio/')?audio:assets}:${original}`], {maxBuffer:256*1024*1024, stdio:['ignore','pipe','pipe'], windowsHide:true}));
        body = cache.get(original);
        if(part){const size=24*1024*1024,index=Number(part[1]);if(index*size>=body.length)return res.writeHead(404).end();body=body.subarray(index*size,Math.min((index+1)*size,body.length));}
      } else return res.writeHead(404).end();
      res.writeHead(200, {'Content-Type':mime[path.extname(file)] || 'application/octet-stream','Cache-Control':'no-store'}).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  return server;
}
