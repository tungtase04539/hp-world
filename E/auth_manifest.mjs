import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { parse, walk } from '../tools/gfx/patch_audit.mjs';
import { releaseText } from '../tools/build_pages.mjs';

const base = 'bd85b535998e413a082c9355950ed7ecb3432d6c';
const paths = ['css/ui3/entry_v2.css', 'js/brand.js', 'js/entry.js', 'js/entry_v2.js', 'js/entry_v2_machine.js'];
const filename = 'tools/pages_manifest.json';
const manifest = JSON.parse(fs.readFileSync(filename, 'utf8'));
const before = JSON.parse(execFileSync('git', ['show', base + ':' + filename], { encoding: 'utf8', timeout: 30000 }));
const entries = [], counts = {};
for (const file of paths) {
  const source = fs.readFileSync(file, 'utf8');
  const original = execFileSync('git', ['show', base + ':' + file], { encoding: 'utf8', timeout: 30000 });
  const shipped = releaseText(file, source).check;
  counts[file] = {
    beforeSource: (original.match(/google/gi) || []).length,
    afterSource: (source.match(/google/gi) || []).length,
    beforeRelease: (releaseText(file, original).check.match(/google/gi) || []).length,
    afterRelease: (shipped.match(/google/gi) || []).length,
  };
  if (!file.endsWith('.js')) continue;
  const phrases = new Set();
  walk(parse(source), (node, parent) => {
    if (node.type === 'Literal' && typeof node.value === 'string' && /google/i.test(node.value) && parent?.type === 'NewExpression' && parent.callee?.name === 'Error') throw new Error('Internal error reason must be neutral: ' + file);
    if (node.type === 'Literal' && typeof node.value === 'string' && /google/i.test(node.value) && /\s/.test(node.value)) phrases.add(node.value);
  });
  if (file === 'js/entry.js') phrases.add('googleLink');
  if (!phrases.size) continue;
  const tokens = [...phrases].map(text => {
    const maxHits = shipped.split(text).length - 1;
    if (!maxHits) throw new Error('Phrase absent from release: ' + text);
    return { text, maxHits };
  });
  entries.push({ path: file, tokens, why: 'Owner approved 2026-11-16: ENTRY_V2 Google sign-in/link phrases; exact full UI copy and the existing imported link export only.' });
}
const remaining = new Map(entries.map(r => [r.path, r]));
manifest.authenticationAllowed = manifest.authenticationAllowed.flatMap(r => {
  if (!paths.includes(r.path)) return [r];
  const row = remaining.get(r.path); remaining.delete(r.path);
  return row ? [row] : [];
});
manifest.authenticationAllowed.push(...remaining.values());
const sentence = 'Owner approved 2026-11-16: ENTRY_V2 Google sign-in/link phrases (exact, listed paths).';
if (!manifest._authenticationAllowedDoc.includes(sentence)) manifest._authenticationAllowedDoc += ' ' + sentence;
const changedKeys = Object.keys(before).filter(k => JSON.stringify(before[k]) !== JSON.stringify(manifest[k]));
if (changedKeys.some(k => !['authenticationAllowed', '_authenticationAllowedDoc'].includes(k))) throw new Error('Manifest scope violation: ' + changedKeys);
if (new Set(manifest.authenticationAllowed.map(r => r.path)).size !== manifest.authenticationAllowed.length) throw new Error('Duplicate path');
fs.writeFileSync(filename, JSON.stringify(manifest, null, 2) + '\n');
fs.writeFileSync('E/authentication-allowed.json', JSON.stringify({ changedKeys, entries, counts }, null, 2) + '\n');
console.log(JSON.stringify({ changedKeys, counts, entries: entries.map(r => ({ path: r.path, tokens: r.tokens.length })) }, null, 2));
