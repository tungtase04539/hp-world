// Only upload files already approved by build_pages. Default is dry-run; no public access or deletes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { credentials, fail } from './cf_common.mjs';
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();
export async function s3(method, key, body = Buffer.alloc(0), metadata = {}) {
  const c = credentials(), url = new URL(c.r2Endpoint);
  url.pathname = '/phocang-assets/' + key.split('/').map(encodeURIComponent).join('/');
  const stamp = new Date().toISOString().replace(/[:-]|\.\d{3}/g, ''), day = stamp.slice(0, 8), scope = `${day}/auto/s3/aws4_request`;
  const headers = { host: url.host, 'x-amz-content-sha256': hash(body), 'x-amz-date': stamp, ...metadata };
  const keys = Object.keys(headers).sort(), signed = keys.join(';');
  const canonical = [method, url.pathname, '', keys.map(k => `${k}:${headers[k].trim()}\n`).join(''), signed, hash(body)].join('\n');
  const signing = hmac(hmac(hmac(hmac('AWS4' + c.r2SecretAccessKey, day), 'auto'), 's3'), 'aws4_request');
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${c.r2AccessKeyId}/${scope}, SignedHeaders=${signed}, Signature=${crypto.createHmac('sha256', signing).update(`AWS4-HMAC-SHA256\n${stamp}\n${scope}\n${hash(canonical)}`).digest('hex')}`;
  return fetch(url, { method, headers, body: method === 'PUT' ? body : undefined, signal: AbortSignal.timeout(120000) });
}
const types = { '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif' };
export async function sync(source, upload = false) {
  source = path.resolve(source);
  const marker = JSON.parse(fs.readFileSync(source + '.build.json', 'utf8'));
  if (!/^[a-f0-9]{40}$/.test(marker.sha)) throw new Error('Invalid release build marker');
  const result = [];
  const candidates = [...marker.files, ...(marker.split || []).map(s => [s.path, s.bytes])];
  const readAsset = relative => {
    const file = path.resolve(source, relative);
    if (!file.startsWith(source + path.sep) || fs.lstatSync(file).isSymbolicLink()) throw new Error('Unsafe asset path');
    return fs.readFileSync(file);
  };
  for (const [relative, size] of candidates) {
    const ext = path.extname(relative), type = types[ext];
    if (!type || (ext !== '.glb' && size < 1024 * 1024)) continue;
    const split = marker.split?.find(s => s.path === relative);
    const body = split ? Buffer.concat(split.parts.map(([p]) => readAsset(p))) : readAsset(relative), digest = hash(body);
    if (split && digest !== split.sha256) throw new Error('Split asset checksum mismatch');
    if (body.length !== size) throw new Error('Build asset size changed');
    const key = `releases/${marker.sha}/${relative}`;
    if (upload) {
      const head = await s3('HEAD', key);
      if (head.ok) { if (head.headers.get('x-amz-meta-sha256') !== digest) throw new Error('Immutable object conflict'); }
      else {
        if (head.status !== 404) throw new Error('R2 HEAD failed');
        const put = await s3('PUT', key, body, { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable', 'x-amz-meta-sha256': digest });
        if (!put.ok) throw new Error('R2 PUT failed');
      }
    }
    result.push({ path: relative, key, bytes: size, sha256: digest });
  }
  console.log(JSON.stringify({ upload, release: marker.sha, files: result, totalBytes: result.reduce((n, f) => n + f.bytes, 0) }, null, 2));
  return result;
}
if (process.argv[1]?.replaceAll('\\', '/').endsWith('/cf_r2_sync.mjs')) {
  const i = process.argv.indexOf('--source');
  if (i < 0 || !process.argv[i + 1]) { console.error('Usage: node tools/ops/cf_r2_sync.mjs --source <build_pages dist> [--upload]'); process.exitCode = 1; }
  else sync(process.argv[i + 1], process.argv.includes('--upload')).catch(fail);
}
