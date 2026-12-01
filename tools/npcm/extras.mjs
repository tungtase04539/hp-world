#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
// Register only the repo's Three/device resolver in CLI mode; no browser needed.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const { register } = await import('node:module'); register('../../tests/net/loader.mjs', import.meta.url);
}
// NPCM_EXTRA_DUP_IN_ZONE is emitted by the same pure validator used at runtime.
export async function check(variants, bodies, kitTokens) {
  const { validateExtras } = await import('../../js/npcm/variants.js');
  return validateExtras(variants, bodies, kitTokens);
}
export async function main(args = process.argv.slice(2)) {
  if (args.length !== 3 || args[0] !== 'check') throw Error('usage: extras.mjs check <variants> <bodies>');
  const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
  const result = await check(read(args[1]), read(args[2]), read(new URL('../../content/v2/look_kit.json', import.meta.url)));
  console.log(JSON.stringify(result, null, 2)); if (!result.ok) process.exitCode = 1; return result;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { await main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
