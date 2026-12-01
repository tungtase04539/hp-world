// Validate the brand files through the actual release content/allowlist rules.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {compileRules,checkContent,releaseText,parseSignBaseline,denyReason} from './build_pages.mjs';
const rules=compileRules(JSON.parse(fs.readFileSync('tools/pages_manifest.json','utf8')));
rules.signBaseline=parseSignBaseline(JSON.parse(fs.readFileSync('tools/pages_sign_baseline.json','utf8')));
const errors=[];
for(const file of fs.readdirSync('assets/brand')){
 const p=`assets/brand/${file}`;const denied=denyReason(p,rules);if(denied)errors.push(`${p}: ${denied}`);
 if(file.endsWith('.svg')){const src=fs.readFileSync(p,'utf8');assert.ok(!/<text\b|data:image|font-family/.test(src),`${p} must be standalone vector paths`);errors.push(...checkContent(p,src,rules,src).errors);}
}
for(const p of ['index.html','js/brand.js','js/brand_config.js']){const s=fs.readFileSync(p,'utf8');errors.push(...checkContent(p,releaseText(p,s).check,rules,s).errors);}
assert.deepEqual(errors,[]);
console.log('Brand: release allowlist, content policy, vector outlines OK');
