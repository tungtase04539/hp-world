await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');

test('GBRhFFU assigns Metal firstReady and the prefetch-margin decision to GBRhM',()=>{
 const source=readFileSync(new URL('../KNOWLEDGE.md',import.meta.url),'utf8');
 const section=source.split(/^## /m).find(part=>part.startsWith('GBRhF ('));
 assert.ok(section,'GBRhF knowledge section must exist');
 const handoff=section.split('\n').find(line=>/\bGBRhM\b/.test(line)&&/firstReady/.test(line)&&/prefetch margin/.test(line));
 assert.ok(handoff,'GBRhF must assign real-GPU firstReady measurement and the prefetch-margin decision to GBRhM');
 assert.match(handoff,/must measure/);
 assert.match(handoff,/\bT1\b/);
 assert.match(handoff,/real GPU\/Metal/);
 assert.match(handoff,/decide any prefetch margin/);
 assert.match(section,/prefetch margin 0 m/);
 assert.match(section,/eviction margin 15 m/);
});
