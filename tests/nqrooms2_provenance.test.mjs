await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {beforeSPAWN1}=await import('./spawn1_oracles.mjs'); // SPAWN1 reviewed spawn line.
const {execFileSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {createHash}=await import('node:crypto');
const {beforeNQROOMS2}=await import('../tools/qa/nqrooms2/oracles.mjs');
const {beforeCamkeys1}=await import('./staircam1_oracles.mjs'); // CAMKEYS1: owner-authorized two-line movement hook.
const {beforeD6CORE1}=await import('../tools/qa/d6core/oracles.mjs'); // owner 20/11: D6 corridor section and central stair.
const {beforeNQROOMS3}=await import('../tools/qa/nqrooms3/oracles.mjs'); // Owner 20/11: one volume per room.
const {beforeNQPASS1}=await import('./nqpass1_oracles.mjs'); // owner 20/11: WC Nam passage (orchestrator composition).
const proof=JSON.parse(readFileSync(new URL('../tools/qa/nqrooms2/source_hunks.json',import.meta.url)));
const root=fileURLToPath(new URL('../',import.meta.url)),BASE='c56fea63b2c73df179fdf26025cb42eb161b53e4';
assert.equal(proof.base,BASE);
for(const row of proof.files)test('NQROOMS2 exact reviewed hunks recover live base: '+row.file,()=>{
  const old=execFileSync('git',['show',BASE+':'+row.file],{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:4<<20});
  const source=beforeD6CORE1(beforeNQPASS1(beforeNQROOMS3(beforeCamkeys1(beforeSPAWN1(readFileSync(new URL('../'+row.file,import.meta.url),'utf8'),row.file),row.file),row.file),row.file),row.file);
  assert.equal(createHash('sha256').update(old).digest('hex'),row.baseSha256);
  assert.equal(createHash('sha256').update(source).digest('hex'),row.finalSha256);
  assert.equal(beforeNQROOMS2(source,row.file),old);
  const h=row.blocks[0];assert.throws(()=>beforeNQROOMS2(source.replace(h.after,h.after.replace(/\S/,'!')),row.file),{code:'ERR_ASSERTION'});
});
test('main.js remains the exact 1798-line live camera and HUD source',()=>{
  const file='js/main.js',source=readFileSync(new URL('../'+file,import.meta.url),'utf8');
  assert.equal(source.split('\n').length-1,1798);
  assert.equal(beforeCamkeys1(beforeSPAWN1(source,file),file),execFileSync('git',['show',BASE+':'+file],{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:1<<20})); // SPAWN1 then CAMKEYS1 undo.
});
