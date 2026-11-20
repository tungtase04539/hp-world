await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {beforeNQROOMS3}=await import('../tools/qa/nqrooms3/oracles.mjs');
const proof=JSON.parse(readFileSync(new URL('../tools/qa/nqrooms3/source_hunks.json',import.meta.url)));
const sha=s=>createHash('sha256').update(s).digest('hex');
assert.equal(proof.base,'3ccafb054ab0d186c07e144c8a522bf6812123b1');
for(const row of proof.files)test('NQROOMS3 exact-hunk undo preserves unrelated changes: '+row.file,()=>{
  const old=execFileSync('git',['show',proof.base+':'+row.file],{encoding:'utf8',timeout:30000,maxBuffer:4<<20});
  const current=readFileSync(new URL('../'+row.file,import.meta.url),'utf8');
  assert.equal(sha(old),row.baseSha256);assert.equal(sha(current),row.finalSha256);
  assert.equal(beforeNQROOMS3(current,row.file),old);
  assert.equal(beforeNQROOMS3('// unrelated sibling addition\n'+current,row.file),'// unrelated sibling addition\n'+old);
  const h=row.blocks[0];assert.throws(()=>beforeNQROOMS3(current.replace(h.after,h.after.replace(/\S/,'!')),row.file),{code:'ERR_ASSERTION'});
});
