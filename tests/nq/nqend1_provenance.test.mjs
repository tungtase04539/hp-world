await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {beforeSPAWN1}=await import('../spawn1_oracles.mjs'); // SPAWN1 reviewed spawn line.
const {execFileSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {beforeNQEND1}=await import('../nqend1_oracles.mjs');
const {beforeCamkeys1}=await import('../staircam1_oracles.mjs'); // CAMKEYS1 owner-authorized movement/camera delta, exact undo.
const {beforeNQROOMS3}=await import('../../tools/qa/nqrooms3/oracles.mjs');const {beforeNQPASS1}=await import('../nqpass1_oracles.mjs');const {beforeD6CORE1}=await import('../../tools/qa/d6core/oracles.mjs'); // later live jobs, exact undo.
const rows=JSON.parse(readFileSync(new URL('../nqend1_source_hunks.json',import.meta.url)));
const root=fileURLToPath(new URL('../../',import.meta.url)),BASE='ff5fc93b148387af7e0b5af52a9be27516d7a7b7';
for(const row of rows)test('NQEND1 exact reviewed hunks recover the live base: '+row.file,()=>{
  const old=execFileSync('git',['show',BASE+':'+row.file],{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:4<<20});
  assert.equal(beforeNQEND1(beforeNQPASS1(beforeCamkeys1(beforeSPAWN1(readFileSync(new URL('../../'+row.file,import.meta.url),'utf8'),row.file),row.file),row.file),row.file),old); // beforeNQEND1 itself undoes NQROOMS3, D6CORE1, NQROOMS2.
});
test('the camera hook keeps its original 1798-line main.js byte for byte',()=>{
  const file='js/main.js',source=readFileSync(new URL('../../'+file,import.meta.url),'utf8');
  assert.equal(source.split('\n').length-1,1798);
  assert.equal(beforeCamkeys1(beforeSPAWN1(source,file),file),execFileSync('git',['show',BASE+':'+file],{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:1<<20})); // SPAWN1 (line 408 spawn), then CAMKEYS1: same 1798 lines; only the reviewed lines differ.
});
