#!/usr/bin/env node
// Image-only splice: retain original JSON token spelling and the entire BIN prefix.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { inspectGLB, encodeGLB, bindReceipt, imageInfo, sha256 } from './validate.mjs';

const ensure = (ok, code) => { if (!ok) throw Error(code); };
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const align = n => Math.ceil(n / 4) * 4;

/** Minimal JSON span reader. Edits target token ranges, never stringify the rest. */
function spans(text) {
  let at = 0;
  const whitespace = () => { while (/\s/.test(text[at] ?? '') && at < text.length) at++; };
  function string() {
    const start = at++; while (at < text.length) { if (text[at++] === '"') return JSON.parse(text.slice(start, at)); if (text[at - 1] === '\\') at++; }
    throw Error('NPCM_JSON_STRING');
  }
  function value() {
    whitespace(); const start = at, node = { start };
    if (text[at] === '{') {
      node.properties = new Map(); at++; whitespace();
      while (text[at] !== '}') {
        ensure(text[at] === '"', 'NPCM_JSON_KEY'); const key = string(); whitespace(); ensure(text[at++] === ':', 'NPCM_JSON_COLON');
        ensure(!node.properties.has(key), 'NPCM_JSON_DUPLICATE'); node.properties.set(key, value()); whitespace();
        if (text[at] === '}') break; ensure(text[at++] === ',', 'NPCM_JSON_COMMA'); whitespace();
      }
      node.close = at++;
    } else if (text[at] === '[') {
      node.items = []; at++; whitespace();
      while (text[at] !== ']') { node.items.push(value()); whitespace(); if (text[at] === ']') break; ensure(text[at++] === ',', 'NPCM_JSON_COMMA'); }
      node.close = at++;
    } else if (text[at] === '"') string();
    else { const match = /^(?:-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(text.slice(at)); ensure(match, 'NPCM_JSON_VALUE'); at += match[0].length; }
    node.end = at; return node;
  }
  const root = value(); whitespace(); ensure(at === text.length, 'NPCM_JSON_TRAILING'); return root;
}
const property = (node, key) => { const found = node?.properties?.get(key); ensure(found, 'NPCM_JSON_FIELD_' + key); return found; };
function patch(text, edits) {
  edits.sort((a, b) => b.start - a.start);
  let boundary = text.length;
  for (const edit of edits) { ensure(edit.end <= boundary, 'NPCM_JSON_OVERLAP'); text = text.slice(0, edit.start) + edit.text + text.slice(edit.end); boundary = edit.start; }
  return text;
}
function baseImage(g) {
  const indices = [...new Set((g.materials ?? []).map(m => m.pbrMetallicRoughness?.baseColorTexture?.index).filter(i => i !== undefined))];
  ensure(indices.length === 1, 'NPCM_ALBEDO_ONE_BASE');
  const image = g.textures?.[indices[0]]?.source;
  ensure(Number.isInteger(image) && g.images?.[image]?.bufferView !== undefined && !g.images[image].uri, 'NPCM_ALBEDO_EMBEDDED'); return image;
}

export function spliceAlbedo(input, png) {
  const model = inspectGLB(Buffer.from(input)), g = model.json, index = baseImage(g);
  imageInfo(png, 'image/png');
  const jsonLength = model.bytes.readUInt32LE(12), raw = model.bytes.subarray(20, 20 + jsonLength).toString('utf8'), tree = spans(raw);
  const offset = align(model.bin.length), newLength = offset + png.length;
  const view = { buffer: 0, byteOffset: offset, byteLength: png.length }, viewId = g.bufferViews.length;
  const views = property(tree, 'bufferViews'), image = property(tree, 'images').items[index], buffer = property(tree, 'buffers').items[0];
  const edits = [
    { ...property(image, 'bufferView'), text: String(viewId) },
    { ...property(image, 'mimeType'), text: '"image/png"' },
    { ...property(buffer, 'byteLength'), text: String(newLength) },
    { start: views.close, end: views.close, text: (views.items.length ? ',' : '') + JSON.stringify(view) },
  ];
  const changed = Buffer.from(patch(raw, edits));
  const json = Buffer.concat([changed, Buffer.alloc(align(changed.length) - changed.length, 32)]);
  const bin = Buffer.concat([model.bin, Buffer.alloc(offset - model.bin.length), Buffer.from(png), Buffer.alloc(align(newLength) - newLength)]);
  const header = Buffer.from(model.bytes.subarray(0, 20)), binHeader = Buffer.alloc(8);
  header.writeUInt32LE(28 + json.length + bin.length, 8); header.writeUInt32LE(json.length, 12);
  binHeader.writeUInt32LE(bin.length); binHeader.writeUInt32LE(0x004e4942, 4);
  const result = Buffer.concat([header, json, binHeader, bin]), output = inspectGLB(result);
  const expected = structuredClone(g); expected.images[index].bufferView = viewId; expected.images[index].mimeType = 'image/png';
  expected.bufferViews.push(view); expected.buffers[0].byteLength = newLength;
  ensure(equal(output.json, expected), 'NPCM_ALBEDO_JSON_CHANGED');
  ensure(output.bin.subarray(0, model.bin.length).equals(model.bin), 'NPCM_ALBEDO_BIN_CHANGED');
  return result;
}

/** Blender cannot read meshopt. Decode views with the repo inspector; preserve
 * accessors, weights, UVs, joints and transforms in an OUT-only plain copy.
 */
export function plainGLB(input) {
  const model = inspectGLB(input), g = structuredClone(model.json), buffers = []; let at = 0;
  g.bufferViews = (g.bufferViews ?? []).map((view, id) => {
    const bytes = Buffer.from(model.view(id)), offset = align(at); buffers.push(Buffer.alloc(offset - at), bytes); at = offset + bytes.length;
    const result = { ...view, buffer: 0, byteOffset: offset, byteLength: bytes.length };
    if (result.extensions) {
      result.extensions = { ...result.extensions }; delete result.extensions.EXT_meshopt_compression; delete result.extensions.KHR_meshopt_compression;
      if (!Object.keys(result.extensions).length) delete result.extensions;
    }
    return result;
  });
  for (const name of ['extensionsUsed', 'extensionsRequired']) if (g[name]) {
    g[name] = g[name].filter(e => !['EXT_meshopt_compression', 'KHR_meshopt_compression'].includes(e)); if (!g[name].length) delete g[name];
  }
  g.buffers = [{ byteLength: at }]; const result = encodeGLB(g, Buffer.concat(buffers));
  ensure(equal(bindReceipt(inspectGLB(result)), bindReceipt(model)), 'NPCM_PLAIN_BIND_CHANGED'); return result;
}

export function main(args = process.argv.slice(2)) {
  const [command, ...rest] = args, options = {};
  ensure(rest.length % 2 === 0, 'NPCM_ARGUMENT');
  for (let i = 0; i < rest.length; i += 2) { ensure(rest[i].startsWith('--'), 'NPCM_ARGUMENT'); options[rest[i].slice(2)] = rest[i + 1]; }
  ensure(options.out, 'NPCM_OUT_REQUIRED'); fs.mkdirSync(path.dirname(path.resolve(options.out)), { recursive: true });
  if (command === 'plain') {
    ensure(options.glb, 'usage: albedo.mjs plain --glb <glb> --out <glb>');
    ensure(path.resolve(options.glb) !== path.resolve(options.out), 'NPCM_ALBEDO_INPUT_READ_ONLY');
    const result = plainGLB(fs.readFileSync(options.glb)); fs.writeFileSync(options.out, result);
    console.log(JSON.stringify({ plain: options.out, bytes: result.length, sha256: sha256(result) })); return;
  }
  ensure(command === 'splice' && options.rigged && options.png && options.record, 'usage: albedo.mjs splice --rigged <glb> --png <png> --record <json> --out <glb>');
  const input = fs.readFileSync(options.rigged), png = fs.readFileSync(options.png), record = JSON.parse(fs.readFileSync(options.record, 'utf8'));
  ensure(path.resolve(options.rigged) !== path.resolve(options.out), 'NPCM_ALBEDO_INPUT_READ_ONLY');
  ensure(record.inputSha256 === sha256(input), 'NPCM_ALBEDO_INPUT_PIN');
  ensure(record.correctedPngSha256 === sha256(png), 'NPCM_ALBEDO_PNG_PIN');
  ensure(Number.isFinite(record.dE2000After) && record.dE2000After <= 3 && record.conceptPixels >= 2000, 'NPCM_ALBEDO_COLOUR_GATE');
  const before = inspectGLB(input), image = before.json.images[baseImage(before.json)];
  const originalSize = imageInfo(Buffer.from(before.view(image.bufferView)), image.mimeType), newSize = imageInfo(png, 'image/png');
  ensure(originalSize.w === newSize.w && originalSize.h === newSize.h, 'NPCM_ALBEDO_IMAGE_SIZE');
  const output = spliceAlbedo(input, png), after = inspectGLB(output), receipt = bindReceipt(before);
  ensure(equal(bindReceipt(after), receipt), 'NPCM_ALBEDO_BIND_CHANGED');
  ensure(equal(before.json.skins, after.json.skins) && equal(before.json.nodes, after.json.nodes), 'NPCM_ALBEDO_JOINTS_CHANGED');
  fs.writeFileSync(options.out, output);
  const result = { ...record, outputSha256: sha256(output), correctedGlb: options.out, bindReceiptSha256: sha256(Buffer.from(JSON.stringify(receipt))),
    bindIdentical: true, jointsIdentical: true, binPrefixIdentical: true, originalBinBytes: before.bin.length, outputBytes: output.length };
  fs.writeFileSync(options.record, JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(options.out.replace(/\.glb$/i, '') + '.receipt.json', JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { main(); } catch (error) { console.error(error.stack ?? error.message); process.exitCode = 1; }
}
