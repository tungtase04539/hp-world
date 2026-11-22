import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';

const root = process.cwd();
export const dispatch = '26abeebb9f292c38958843524a67f59da08536f1';
const git = args => execFileSync('git', args, {cwd:root, maxBuffer:16<<20});
function tree(ref, paths) {
  const lines = git(['ls-tree','-r',ref,'--',...paths]).toString().trim().split('\n');
  return new Map(lines.filter(Boolean).map(line => {
    const [entry, name] = line.split('\t');
    return [name, entry.split(' ').at(-1)];
  }));
}
const types = {html:'text/html',js:'text/javascript',mjs:'text/javascript',json:'application/json',css:'text/css',wasm:'application/wasm',webp:'image/webp',png:'image/png',jpg:'image/jpeg',svg:'image/svg+xml',woff2:'font/woff2'};
export async function reviewHost(mode) {
  const base = mode === 'base';
  const source = base ? git(['show',dispatch+':js/assets.js']).toString() : fs.readFileSync('js/assets.js','utf8');
  const pin = source.match(/ASSETS_SHA = '([a-f0-9]+)'/)[1];
  const blobs = tree(pin, ['assets','assets_lite']);
  for (const [name, sha] of tree(base ? dispatch : 'HEAD',['assets','assets_lite'])) if (!blobs.has(name)) blobs.set(name,sha);
  const sources = base && tree(dispatch,['index.html','css','js','lib','content','data','manifest.json','sw.js']);
  const server = http.createServer((req,res) => {
    const name = decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1)) || 'index.html';
    if (name === 'review.html') return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><meta charset=utf-8><script type=importmap>{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>');
    if (!/^(?:(assets(?:_lite)?|css|js|lib|content|data)\/|index\.html$|manifest\.json$|sw\.js$)/.test(name) || name.split('/').some(x=>x.startsWith('.'))) return res.writeHead(404).end();
    res.setHeader('Content-Type',types[name.split('.').at(-1)] || 'application/octet-stream');
    const file = path.join(root,name);
    if (!base && fs.statSync(file,{throwIfNoEntry:false})?.isFile()) return fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
    const sha = (base && sources.get(name)) || blobs.get(name);
    if (!sha) return res.writeHead(404).end();
    const proc=spawn('git',['cat-file','blob',sha],{cwd:root,stdio:['ignore','pipe','ignore']});
    proc.stdout.on('error',()=>res.destroy()).pipe(res); res.on('close',()=>proc.stdout.destroy());
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  return {pin,url:'http://127.0.0.1:'+server.address().port,close:async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));}};
}
