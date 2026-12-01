import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';
import { shaderHashes } from '../tools/qa/gfx/xb6_shader_sha.mjs';
import { generate } from '../tools/gfx/xb6_data.mjs';
const root=path.resolve(new URL('../',import.meta.url).pathname);
test('XB6 flag-off shader and uniform identity against archived base',async()=>{
 const base=JSON.parse(fs.readFileSync(path.join(root,'tools/qa/gfx/xb6_base_sha.json')));assert.deepEqual(await shaderHashes(root,false),base);
});
test('XB6 committed data equals fresh in-memory generation',()=>{
 for(const [file,bytes] of Object.entries(generate(root)))assert.equal(fs.readFileSync(path.join(root,file),'utf8'),bytes,file);
});
test('XB6 new runtime modules contain no external APIs or reference sources',()=>{
 const files=[];const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=path.join(d,e.name);if(e.isDirectory())walk(f);else if(f.endsWith('.js'))files.push(f);}};for(const dir of ['veg','water','surfaces'])walk(path.join(root,'js/gfx',dir));
 const forbidden=['fetch'+'(','XML'+'HttpRequest','Web'+'Socket','send'+'Beacon','Goo'+'gle','Street'+' View','au'+'dit/'];
 for(const file of files){const s=fs.readFileSync(file,'utf8');for(const word of forbidden)assert.ok(!s.includes(word),`${file}: ${word}`);}
});
