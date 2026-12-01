import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {gitHas} from './helpers/env_gate.mjs';

const sha=value=>createHash('sha256').update(value).digest('hex');
const BASE='ad62ae94255d295e187ccbab5164aedc54665a65',FILE='js/gfx/kits/cards_data.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const LITERAL=/expandCardCatalog\(("[^"]+")\)/g;
const unpack=source=>{
  const matches=[...source.matchAll(LITERAL)];
  assert.equal(matches.length,1,'one generated catalogue');
  return {literal:matches[0][1],data:JSON.parse(gunzipSync(Buffer.from(JSON.parse(matches[0][1]),'base64')))};
};
// NQLOW1 owner decision: add semantic plan integrity without rebaking card data.
// Undo exactly that metadata field to retain the approved residency/sector pins.
// SHIP 19/11: bản đầu nén lại gzip rồi so từng byte — đầu ra deflate khác nhau theo bản zlib của Node
// (Mac 1.2.12, laptop 1.3.1) nên đỏ ngoài Mac. Nay so NGỮ NGHĨA với đúng tệp ở commit gốc (đối tượng Git ghim,
// có cổng môi trường) rồi trả lại đúng các byte gốc đó: chặt hơn (so cả phần mã ngoài chuỗi) và chạy được mọi nơi.
export function cardsBeforeNqlow1(bytes){
  const source=bytes.toString(),now=unpack(source);
  assert.equal(now.data.catalog.sources.planData,'80ea540cc66f53f810c9d1fa11d028102dba3ff38e0c1fea663dc2b2a60ff6b0','reviewed canonical plan digest');
  delete now.data.catalog.sources.planData;
  if(!gitHas(BASE+'^{commit}'))throw new Error('ENV: thiếu đối tượng Git '+BASE);
  const before=execFileSync('git',['show',BASE+':'+FILE],{cwd:root,maxBuffer:64*1024*1024,timeout:10000});
  assert.equal(sha(before),'24f4b3a75662ae972dee57ced1ff3d109c5732001e3aaad529bad3a04329c1aa','exact catalogue bytes at '+BASE);
  const old=unpack(before.toString());
  assert.deepEqual(now.data,old.data,'exact catalogue bytes: only the reviewed plan digest was added to the catalogue data');
  assert.equal(source.replace(now.literal,'""'),before.toString().replace(old.literal,'""'),'exact catalogue bytes: source outside the catalogue literal is unchanged');
  return before;
}
test('NQLOW1 card source pin provenance removes only the reviewed plan digest',()=>{
  const bytes=fs.readFileSync(new URL('../'+FILE,import.meta.url));
  cardsBeforeNqlow1(bytes);
  assert.throws(()=>cardsBeforeNqlow1(Buffer.from(bytes.toString()+'\n')),/exact catalogue bytes/);
});
