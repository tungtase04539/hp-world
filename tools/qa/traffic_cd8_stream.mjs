// Serialization only: no metric sampling or product decisions live here.
import fs from 'node:fs';
import path from 'node:path';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {createGzip} from 'node:zlib';

function* tokens(value, array = false) {
  if (value === null || typeof value !== 'object') {
    yield JSON.stringify(value) ?? (array ? 'null' : 'null');
    return;
  }
  if (Array.isArray(value) || ArrayBuffer.isView(value)) {
    yield '[';
    let first = true;
    for (const item of value) {
      if (!first) yield ',';
      first = false;
      yield* tokens(item, true);
    }
    yield ']';
  } else {
    yield '{';
    let first = true;
    for (const key of Object.keys(value)) {
      const item = value[key];
      if (item === undefined || typeof item === 'function' || typeof item === 'symbol') continue;
      if (!first) yield ',';
      first = false;
      yield JSON.stringify(key); yield ':'; yield* tokens(item);
    }
    yield '}';
  }
}
function* chunks(value) {
  let buffer = '', count = 0;
  for (const token of tokens(value)) {
    buffer += token; count += token.length;
    if (count >= 65536) { yield Buffer.from(buffer); buffer = ''; count = 0; }
  }
  if (count) yield Buffer.from(buffer);
}
export async function writeGzip(filename, value) {
  const out = filename.endsWith('.gz') ? filename : filename + '.gz';
  fs.mkdirSync(path.dirname(out), {recursive:true});
  await pipeline(Readable.from(chunks(value)), createGzip({level:6}), fs.createWriteStream(out+'.part'));
  fs.renameSync(out+'.part',out);
}
