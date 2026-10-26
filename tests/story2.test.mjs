import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';const tour=n=>JSON.parse(fs.readFileSync(new URL(`../content/tour/${n}.json`,import.meta.url),'utf8'));
test('tour content carries physical moments',()=>{const text=tour('manuscript').stops.flatMap(s=>s.lines).map(l=>l.vi).join('\n');for(const term of ['Linh','tem'])assert.ok(text.includes(term));});
test('tour facts and stamps are bilingual',()=>{for(const x of [...tour('facts').facts,...tour('stamps').stamps])assert.ok(JSON.stringify(x).includes('vi')&&JSON.stringify(x).includes('en'));});
