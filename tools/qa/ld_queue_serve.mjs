// Loopback-only QA server; code from this worktree, optional GLBs from its dry build.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readAsset } from './ld_queue_assets.mjs';
const root = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const assetsRoot = process.env.LD_QUEUE_BUILD || 'C:/Users/Admin/hp-world-work/phaseD/ld/evidence-queue/pages';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const name = pathname === '/' ? '/index.html' : pathname;
    const file = path.resolve(root, '.' + name);
    if (!file.startsWith(root + path.sep)) throw Error('outside');
    let bytes;
    try { bytes = await fs.readFile(file); }
    catch (e) {
      if (!/^\/assets(?:_lite)?\//.test(name)) throw e;
      const asset = path.resolve(assetsRoot, '.' + name);
      if (!asset.startsWith(path.resolve(assetsRoot) + path.sep)) throw e;
      bytes = await readAsset(asset);
    }
    res.setHeader('content-type', mime[path.extname(file)] || 'application/octet-stream'); res.end(bytes);
  } catch { res.statusCode = 404; res.end(); }
});
server.listen(9940, '127.0.0.1', () => console.log('LD-QUEUE static :9940'));
for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => { server.closeAllConnections(); server.close(() => process.exit()); });
