import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('POL1 historical G8cFUFU section: all original paths and pre-fix chronology',()=>{
 const text=fs.readFileSync(new URL('../docs/G8_FU_REPORT.md',import.meta.url),'utf8'),section=text.split(/^## G8cFUFU\b/m)[1];assert.ok(section,'missing G8cFUFU report section');
 for(const file of ['before-pc-night.png','after-pc-night.png','before-phone-night.png','after-phone-night.png'])assert.ok(section.includes('jobs-out/G8cFUFU/owner/'+file));
 assert.match(section,/made before 89bd75bc/i);assert.match(section,/PARTIAL/);assert.match(section,/981c523c/);assert.match(section,/18:13/);assert.match(section,/18:21:48/);assert.match(section,/v2_features[^\n]*(?:not|chưa)/i);assert.doesNotMatch(section,/!\[/);
});
