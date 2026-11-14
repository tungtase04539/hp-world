// FUF static server, adapted to explicit roots and current pins. Local files only:
// this job forbids fetching, asset extraction and historical asset-cache reuse.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const mime = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.json':'application/json', '.css':'text/css', '.wasm':'application/wasm', '.glb':'model/gltf-binary', '.woff2':'font/woff2', '.png':'image/png', '.webp':'image/webp', '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.ogg':'audio/ogg', '.mp3':'audio/mpeg', '.gz':'application/gzip' };
export function assetInputs(repo) {
  const source = fs.readFileSync(path.join(repo, 'js/assets.js'), 'utf8');
  const assetSha = /export const ASSETS_SHA = '([a-f0-9]+)'/.exec(source)?.[1];
  if (!assetSha) throw Error('Current ASSETS_SHA missing');
  const files = ['assets/N1_Nam.glb','assets/N1_Nu.glb','assets_lite/N1_Nam.glb','assets_lite/N1_Nu.glb'].map(file => {
    const abs = path.join(repo, file);
    return fs.existsSync(abs) ? { file, present:true, bytes:fs.statSync(abs).size, sha256:createHash('sha256').update(fs.readFileSync(abs)).digest('hex') } : { file, present:false };
  });
  return { assetSha, files, ready:files.every(file => file.present), policy:'preinstalled only; no fetch/extraction' };
}
export async function staticServer(repo, out) {
  const root = path.resolve(repo), missing = new Set();
  const server = http.createServer((req, res) => {
    try {
      const rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\//, '') || 'index.html';
      const file = path.resolve(root, rel);
      if (!file.startsWith(root + '/') || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        missing.add(rel); res.writeHead(404); res.end('Not found'); return;
      }
      res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
      const stream = fs.createReadStream(file);
      stream.on('error', () => res.destroy()); res.on('close', () => stream.destroy()); stream.pipe(res);
    } catch { res.writeHead(404); res.end('Not found'); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return { server, port:server.address().port, missing, close:async () => {
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
    fs.writeFileSync(path.join(out, 'static-missing.json'), JSON.stringify([...missing].sort(), null, 2)+'\n');
  } };
}
