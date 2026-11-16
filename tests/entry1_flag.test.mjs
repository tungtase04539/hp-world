await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = (await import('node:fs')).default;
const { entryV2Enabled, readEntryV2, ENTRY_V2_DEFAULT, ENTRY_V2_KEY } = await import('../js/entry_flag.js');
const { siteEntrySource } = await import('../tools/build_pages.mjs');
test('R21 flag: exact override, duplicate rejection, storage survives replaceState', () => {
  assert.equal(ENTRY_V2_DEFAULT, false);
  for (const search of ['?entry2=1&entry2=0', '?entry2=1&entry2=1', '?entry2=yes', '?entry2=']) assert.equal(entryV2Enabled(search, false), false);
  assert.equal(entryV2Enabled('?entry2=0', true), false);
  const store = new Map(), storage = { getItem: k => store.get(k), setItem: (k,v) => store.set(k,v) };
  assert.equal(readEntryV2({ search: '?entry2=1', storage }), true);
  assert.equal(store.get(ENTRY_V2_KEY), '1');
  assert.equal(readEntryV2({ search: '', storage }), true);
  assert.equal(readEntryV2({ search: '?entry2=0', storage }), false);
  assert.equal(readEntryV2({ search: '?entry2=1', storage: {setItem(){throw Error();}} }), true);
  const src = fs.readFileSync('js/entry_flag.js','utf8');
  assert.equal(siteEntrySource('js/entry_flag.js', src), src);
  assert.match(siteEntrySource('js/entry_flag.js', src, {entryV2:true}), /ENTRY_V2_DEFAULT = true/);
  assert.equal(siteEntrySource('js/brand.js', src, {entryV2:true}), src);
});
test('R21 flag: one brand reader, other modules use dataset; PUBLIC_SOLO remains authoritative', () => {
  const brand = fs.readFileSync('js/brand.js','utf8');
  assert.equal([...brand.matchAll(/readEntryV2\(/g)].length, 1);
  assert.match(brand, /dataset\.entryV2=/);
  for (const file of ['entry_v2.js','entry_v2_machine.js','main.js','entry.js']) assert.doesNotMatch(fs.readFileSync('js/'+file,'utf8'), /(?:get|getAll|has)\(['"]entry2['"]\)/);
});
