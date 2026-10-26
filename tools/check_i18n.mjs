import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dictionaries } from '../js/i18n.js';
import { COPY } from '../js/demo_content.js';
import { VI, EN } from '../js/i18n_dot3q.js';

export function checkPair(vi, en, prefix = '') {
  const errors = [];
  for (const key of new Set([...Object.keys(vi), ...Object.keys(en)])) {
    const a = vi[key], b = en[key], name = prefix + key;
    if (a === undefined || b === undefined) { errors.push(`${name}: missing language`); continue; }
    if (a && typeof a === 'object') { errors.push(...checkPair(a, b, name + '.')); continue; }
    for (const [language, value] of [['vi', a], ['en', b]]) {
      if (typeof value !== 'string' || !value.trim()) errors.push(`${name}/${language}: empty`);
      // A legitimate sentence-final question mark is fine; damaged letters inside words are not.
      if (/\uFFFD|[\p{L}]\?[\p{L}]|\?{2,}/u.test(value)) errors.push(`${name}/${language}: damaged Unicode`);
    }
    const slots = s => [...String(s).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
    if (slots(a) !== slots(b)) errors.push(`${name}: mismatched placeholders`);
  }
  return errors;
}
export function audit() {
  const errors = [...checkPair(dictionaries.vi, dictionaries.en), ...checkPair(VI, EN, 'dot3.'), ...checkPair(COPY.vi, COPY.en, 'demo.')];
  // Content objects elsewhere in the game often use {vi, en} rather than dictionary keys.
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
  for (const file of [...walk('js'), 'index.html', 'privacy.html', 'terms.html', 'download.html']) {
    if (!/\.(js|html)$/.test(file)) continue;
    const s = fs.readFileSync(file, 'utf8');
    // Talent UI has a local t(key) bound to its own paired string catalogue.
    // Do not mistake those keys for the global i18n dictionary.
    const localT = /\bt\s*=\s*\w+\s*=>\s*text\(/.test(s);
    if (/\uFFFD/u.test(s) || (/\.html$/.test(file) && /[\p{L}]\?[\p{L}]/u.test(s))) errors.push(`${file}: damaged Unicode`);
    // Literal t()/tf() and HTML keys must exist; dynamic keys are covered by paired dictionaries.
    for (const m of s.matchAll(/(?:\b(?:t|tf)\(\s*['"]|data-i18n=['"])([\w]+)['"](?!\s*\+)/g)) {
      if (localT && /^t\(/.test(m[0])) continue;
      if (!(m[1] in dictionaries.vi) && !(m[1] in VI)) errors.push(`${file}: missing key ${m[1]}`);
    }
  }
  return errors;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const errors = audit(); console.log(errors.length ? errors.join('\n') : 'VI/EN: keys, text, Unicode and placeholders OK');
  process.exitCode = errors.length ? 1 : 0;
}
