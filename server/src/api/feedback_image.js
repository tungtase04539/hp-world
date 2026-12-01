import { privateImages } from './private_images.js';
import { privateStorage } from './private_storage.js';
// Raster-only decoder; generated filename, no original metadata/name retained, never served on public port.
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { httpError } from '../http/router.js';
import { gateActor } from '../http/actor_gate.js';
let busy = false;
sharp.concurrency(1);
sharp.cache({ memory: 16, files: 0, items: 16 });
export async function safeImage(data) {
  if (!Buffer.isBuffer(data) || data.length > 2 * 1024 * 1024 || !data.length) throw httpError(413, 'image_too_large');
  const png = data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpeg = data[0] === 255 && data[1] === 216 && data[2] === 255;
  const webp = data.subarray(0,4).toString() === 'RIFF' && data.subarray(8,12).toString() === 'WEBP';
  if (!png && !jpeg && !webp) throw httpError(415, 'image_type');
  try {
    const image = sharp(data, { limitInputPixels: 16000000, failOn: 'warning', animated: false });
    const meta = await image.metadata();
    if (!['png','jpeg','webp'].includes(meta.format) || (meta.pages || 1) > 1) throw new Error('Unsupported image');
    return await image.rotate().resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  } catch { throw httpError(415, 'image_invalid'); }
}
export function registerImage(app) {
  const storageEnabled = app.config.db.schema === 'game' || app.config.storage?.driver === 'supabase';
  const storage = storageEnabled && app.config.storage?.configFile ? privateStorage(app.config.storage) : null;
  if (storageEnabled && !storage) throw new Error('Supabase Storage requires configuration file');
  const images = storage ? privateImages(app,storage) : null;
  if (images) app.provide('privateImages',images);
  const dir = path.join(app.paths.dataDir, 'feedback-images');
  app.http.post('/v1/feedback/image', async req => {
    const token = String(req.headers.authorization || '').replace(/^Bearer /, '');
    const user = await app.get('auth').verifyActive(token);
    if (!user) throw httpError(401, 'unauthorized');
    await gateActor(app, user.sub, { playtime: false });
    if (app.get('ratelimit').checkHttp('feedbackAccount', user.sub)) throw httpError(429, 'rate_limited');
    if (busy) throw httpError(429, 'image_busy');
    busy = true;
    try {
      const output = await safeImage(req.rawBody);
      if (output.length > 8 * 1024 * 1024) throw httpError(413, 'image_too_large');
      if (storage) {
        const id = crypto.randomBytes(16).toString('hex') + '.png';
        await images.put(user.sub,id,output);
        return { id };
      }
      await fs.mkdir(dir, { recursive: true, mode: 0o700 });
      const files = await fs.readdir(dir); let used = 0;
      if (files.length >= 10000) throw httpError(507, 'storage_full');
      for (const name of files) used += (await fs.stat(path.join(dir,name))).size;
      const limit = 10 * 1024 ** 3;
      if (used + output.length > limit) throw httpError(507, 'storage_full');
      if (used >= limit * 0.8) app.bus.emit('alert', { kind: 'storage', text: 'Ảnh góp ý đã dùng trên 80% hạn mức 10 GB' });
      const id = crypto.randomBytes(16).toString('hex') + '.png';
      await fs.writeFile(path.join(dir,id), output, { flag: 'wx', mode: 0o600 });
      return { id };
    } finally { busy = false; }
  }, { raw: true, bodyLimit: 2 * 1024 * 1024 });
  if (storage) app.admin.get('/feedback-images/:id', async req => ({ url: await images.signed(req.params.id) }), { auth: 'admin' });
  // Private authenticated summary only. Image bytes have no public route.
  app.admin.get('/feedback-images', async () => {
    if (storage) return { images: (await app.db.query("SELECT id FROM private_images WHERE status='ready' ORDER BY created_at DESC LIMIT 1000")).rows.map(o=>o.id) };
    const names = await fs.readdir(dir).catch(e => e.code === 'ENOENT' ? [] : Promise.reject(e));
    return { images: names.filter(n => /^[a-f0-9]{32}\.png$/.test(n)) };
  }, { auth: 'admin' });
}
