import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';const tour=n=>JSON.parse(fs.readFileSync(new URL(`../content/tour/${n}.json`,import.meta.url),'utf8'));
test('tour manuscript replaces legacy V2 with seven stops',()=>{const s=tour('manuscript').stops;assert.deepEqual(s.map(x=>x.id),[1,2,3,4,5,6,7]);assert.equal(new Set(s.map(x=>x.id)).size,7);});
test('tour stops preserve bilingual dialogue',()=>{for(const s of tour('manuscript').stops)for(const l of s.lines){assert.ok(l.vi&&l.en);assert.ok(l.vi.length<500&&l.en.length<500);}});
