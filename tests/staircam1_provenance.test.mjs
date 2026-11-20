await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {resolve}=await import('node:path');
const {fileURLToPath}=await import('node:url');
const {beforeSPAWN1}=await import('./spawn1_oracles.mjs'); // SPAWN1 reviewed spawn line.
const {beforeNQEND1}=await import('./nqend1_oracles.mjs');
const {beforeNQPASS1}=await import('./nqpass1_oracles.mjs');
const {beforeHvtturn2}=await import('./hvtturn2_oracles.mjs');
const {beforeCamkeys1}=await import('./staircam1_oracles.mjs'); // CAMKEYS1: reviewed in-place movement hook.
const root=process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../',import.meta.url));
const proof=JSON.parse(readFileSync(new URL('../tools/qa/staircam/provenance.json',import.meta.url)));
assert.equal(proof.base,'74882c498dbdc5005706526fb12bd30f651561e1');
for(const row of proof.files)test('STAIRCAM1 reviewed source blocks reconstruct pinned base: '+row.file,()=>{
 let source=beforeNQEND1(beforeNQPASS1(beforeCamkeys1(beforeSPAWN1(readFileSync(resolve(root,row.file),'utf8'),row.file),row.file),row.file),row.file); // SPAWN1 (spawn line 408), CAMKEYS1, NQPASS1 (WC Nam passage, orchestrator composition), then NQEND1 C.
 if(row.file==='js/main.js')assert.equal(source.split('\n').length-1,1798);
 for(const block of row.blocks){assert.equal(source.split(block.after).length,2,'exactly one reviewed block');source=source.replace(block.after,()=>block.before);}
 // int/ship7 (20/11): js/footprints.js also carries HVTTURN2's four reviewed hunks (tests/hvtturn2_source_hunks.json,
 // exact text of git diff 32ef7417 fix/HVTTURN2). Undo each exactly once, then require the same pinned base hash.
 if(row.file==='js/footprints.js')source=beforeHvtturn2(source,row.file);
 assert.equal(createHash('sha256').update(source).digest('hex'),row.baseSha256,'every other byte equals pinned base');
});
