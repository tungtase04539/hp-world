import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {beforeLOWEND2} from '../tools/qa/lowend2/oracles.mjs';
const hashes=JSON.parse(readFileSync(new URL('../tools/qa/lowend2/source_hashes.json',import.meta.url)));
const hunks=JSON.parse(readFileSync(new URL('../tools/qa/lowend2/hunks.json',import.meta.url)));
const digest=text=>createHash('sha256').update(text).digest('hex');
test('undo only the reviewed runtime hunks to recover each pinned live-line source',()=>{
  for(const [file,hash] of Object.entries(hashes)){
    const source=readFileSync(new URL('../'+file,import.meta.url),'utf8');
    assert.equal(digest(beforeLOWEND2(source,file)),hash,file);
    assert.equal(digest(beforeLOWEND2(source.replace(/\r?\n/g,'\r\n'),file)),hash,file);
    for(const {after} of hunks[file]){
      assert.throws(()=>beforeLOWEND2(source.replace(after,''),file));
      assert.throws(()=>beforeLOWEND2(source.replace(after,after+after),file));
    }
    assert.notEqual(digest(beforeLOWEND2(source+'\n// witness\n',file)),hash,file);
  }
});
