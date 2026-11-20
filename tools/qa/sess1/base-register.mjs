import { register, syncBuiltinESMExports } from 'node:module';
import fs from 'node:fs';
import { baseSource } from './base-loader.mjs';
register('./base-loader.mjs', import.meta.url);
// Source-reading assertions see the same pinned inputs as module imports.
const read = fs.readFileSync.bind(fs), readAsync = fs.promises.readFile.bind(fs.promises);
const encoded = (source, options) => {
  const encoding = typeof options === 'string' ? options : options?.encoding;
  return encoding ? source.toString(encoding) : Buffer.from(source);
};
fs.readFileSync = (file, options) => { const source = baseSource(file); return source ? encoded(source, options) : read(file, options); };
fs.promises.readFile = async (file, options) => { const source = baseSource(file); return source ? encoded(source, options) : readAsync(file, options); };
syncBuiltinESMExports();
