import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';

const sha=value=>createHash('sha256').update(value).digest('hex');
// NQLOW1 owner decision: add semantic plan integrity without rebaking card data.
// Undo exactly that metadata field to retain the approved residency/sector pins.
export function cardsBeforeNqlow1(bytes){
  const source=bytes.toString(),matches=[...source.matchAll(/expandCardCatalog\(("[^"]+")\)/g)];
  assert.equal(matches.length,1,'one generated catalogue');
  const literal=matches[0][1],data=JSON.parse(gunzipSync(Buffer.from(JSON.parse(literal),'base64')));
  assert.equal(data.catalog.sources.planData,'80ea540cc66f53f810c9d1fa11d028102dba3ff38e0c1fea663dc2b2a60ff6b0','reviewed canonical plan digest');
  delete data.catalog.sources.planData;
  const before=Buffer.from(source.replace(literal,JSON.stringify(gzipSync(JSON.stringify(data),{level:9}).toString('base64'))));
  assert.equal(sha(before),'24f4b3a75662ae972dee57ced1ff3d109c5732001e3aaad529bad3a04329c1aa','exact catalogue bytes at ad62ae94255d295e187ccbab5164aedc54665a65');
  return before;
}
test('NQLOW1 card source pin provenance removes only the reviewed plan digest',()=>{
  const bytes=fs.readFileSync(new URL('../js/gfx/kits/cards_data.js',import.meta.url));
  cardsBeforeNqlow1(bytes);
  assert.throws(()=>cardsBeforeNqlow1(Buffer.from(bytes.toString()+'\n')),/exact catalogue bytes/);
});
