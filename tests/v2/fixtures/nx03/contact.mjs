// Evidence contact sheets from the probe's raw pixels, without image packages.
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync, deflateSync } from 'node:zlib';
const out = process.argv[2] || '/work/evidence/nx03/probe';
const crc32 = bytes => { let crc = 0xffffffff; for (const byte of bytes) { crc ^= byte; for (let j = 0; j < 8; j++) crc = crc >>> 1 ^ (crc & 1 ? 0xedb88320 : 0); } return (crc ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const value = Buffer.concat([Buffer.from(type), data]), length = Buffer.alloc(4), crc = Buffer.alloc(4);
  length.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(value)); return Buffer.concat([length, value, crc]);
}
for (const profile of ['T1', 'T3']) for (const view of ['overview', 'iso', 'fenders']) {
  const width = 960, height = 360, pixels = Buffer.alloc((width * 4 + 1) * height), names = [];
  for (const [row, time] of ['day', 'night'].entries()) for (const [col, route] of ['base', 'legacy', 'port'].entries()) {
    const name = [profile, time, route, view].join('-'); names.push(name);
    const raw = gunzipSync(fs.readFileSync(path.join(out, name + '.rgba.gz')));
    for (let y = 0; y < 180; y++) for (let x = 0; x < 320; x++) {
      const from = ((359 - y * 2) * 640 + x * 2) * 4, to = (row * 180 + y) * (width * 4 + 1) + 1 + (col * 320 + x) * 4;
      raw.copy(pixels, to, from, from + 4);
    }
  }
  const header = Buffer.alloc(13); header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6;
  fs.writeFileSync(path.join(out, 'contact-' + profile + '-' + view + '.png'), Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]));
  console.log(profile + '/' + view + ': ' + names.join(', '));
}
