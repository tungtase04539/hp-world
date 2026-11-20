// BEAUTY1: preserve rendered colour; only crop, resize and encode JPEG at 90.
// node tools/qa/beauty/deliver.mjs selection.json captureDir outputDir [readyNote]
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {getSharp} from '../../npc4_lite_rebuild.mjs';

const [selectionFile, sourceDir, outputDir, readyNote] = process.argv.slice(2);
assert.ok(selectionFile && sourceDir && outputDir, 'selection.json sourceDir outputDir [readyNote]');
const selection = JSON.parse(fs.readFileSync(selectionFile));
const capture = JSON.parse(fs.readFileSync(path.join(sourceDir, 'capture.json')));
assert.equal(capture.tier, 3);
assert.match(capture.gpu, /Apple|Metal/i);
assert.doesNotMatch(capture.gpu, /SwiftShader|software|llvmpipe/i);
assert.deepEqual(capture.viewport, [1920, 1080]);
assert.equal(capture.quality, 90);
assert.equal(capture.server, 'off');
assert.deepEqual(capture.pageErrors, []);
assert.deepEqual(capture.errors ?? [], []);
assert.deepEqual(capture.httpErrors ?? [], []);
assert.ok(!capture.fatal);
assert.ok(Array.isArray(selection) && selection.length > 0 && selection.length <= 20);
assert.equal(new Set(selection.map(row => row.name)).size, selection.length, 'unique output names');
const sharp = getSharp(), out = path.resolve(outputDir), delivered = [];
fs.mkdirSync(out, {recursive: true});
// Check the complete selection before replacing previously delivered images.
for (const row of selection) {
  assert.match(row.source, /^[a-zA-Z0-9_-]+\.jpg$/);
  assert.match(row.name, /^\d\d_[a-z0-9_]+\.jpg$/);
  assert.ok(typeof row.caption === 'string' && row.caption.trim() && !/[\r\n]/.test(row.caption));
  assert.ok(capture.shots.some(s => s.file === row.source), 'shot has a capture receipt');
  const file = path.join(sourceDir, row.source), meta = await sharp(file).metadata();
  assert.equal(meta.format, 'jpeg');
  assert.equal(meta.width, 1920); assert.equal(meta.height, 1080);
  assert.ok(fs.statSync(file).size <= 3000000);
  const left = row.cropLeft ?? 528;
  assert.ok(Number.isInteger(left) && left >= 0 && left <= 1056);
}
for (const row of selection) {
  const evidence = capture.shots.findLast(s => s.file === row.source);
  const file = path.join(sourceDir, row.source);
  fs.copyFileSync(file, path.join(out, row.name));
  const portrait = row.name.replace('.jpg', '_doc.jpg');
  const left = row.cropLeft ?? 528;
  await sharp(file).extract({left, top: 0, width: 864, height: 1080}).resize(1080, 1350)
    .jpeg({quality: 90}).toFile(path.join(out, portrait));
  assert.ok(fs.statSync(path.join(out, portrait)).size <= 3000000);
  delivered.push({...row, portrait, capture: evidence});
}
const cells = [];
for (const [i, row] of delivered.entries()) cells.push({input: await sharp(path.join(out, row.name)).resize(480, 270).toBuffer(),
  left: i % 4 * 480, top: Math.floor(i / 4) * 270});
await sharp({create: {width: 1920, height: Math.ceil(cells.length / 4) * 270, channels: 3, background: '#17221d'}})
  .composite(cells).jpeg({quality: 90}).toFile(path.join(out, 'CONTACT_SHEET.jpg'));
assert.ok(fs.statSync(path.join(out, 'CONTACT_SHEET.jpg')).size <= 3000000);
const index = ['# THPT Ngo Quyen - BEAUTY1', '',
  `Build: ${capture.version.sha}. GPU: ${capture.gpu}. Tier 3; server=off; HUD hidden.`,
  'Landscape: 1920 x 1080. Portrait crops (_doc): 1080 x 1350. JPEG quality 90; original rendered colour.',
  'Contact sheet order: left to right, top to bottom.', '',
  ...delivered.map(r => `- [${r.name}](${r.name}) | [Doc](${r.portrait}) - ${r.caption}`), ''];
fs.writeFileSync(path.join(out, 'INDEX.md'), index.join('\n'));
fs.writeFileSync(path.join(out, 'CAMERAS.json'), JSON.stringify({version: capture.version, gpu: capture.gpu, shots: delivered}, null, 2) + '\n');
if (readyNote && delivered.length >= 8 && !fs.existsSync(readyNote)) {
  fs.mkdirSync(path.dirname(readyNote), {recursive: true});
  fs.writeFileSync(readyNote, 'READY\n');
}
console.log(`BEAUTY_DELIVERED landscapes=${delivered.length} portraits=${delivered.length} quality=90`);
