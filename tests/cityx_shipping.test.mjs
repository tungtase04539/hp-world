import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compileRules,selectFiles} from '../tools/build_pages.mjs';

test('default Pages rules exclude all CITYX cells and tool-only OSM data',()=>{
  const manifest=JSON.parse(fs.readFileSync(new URL('../tools/pages_manifest.json',import.meta.url)));
  const files=['content/cityx/manifest.json','content/cityx/5_2.json.gz','content/cityx/LICENSE.txt','tools/data/cityx_osm.mjs','js/cityx_policy.js'];
  assert.deepEqual(selectFiles(files,compileRules(manifest)).files,['js/cityx_policy.js']);
  const qa={...manifest,include:[...manifest.include,{glob:'content/cityx/*.{json,gz,txt}'}]};
  assert.deepEqual(selectFiles(files,compileRules(qa)).files,files.filter(f=>!f.startsWith('tools/')));
});
