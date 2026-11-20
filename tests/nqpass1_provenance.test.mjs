await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {beforeNQPASS1}=await import('./nqpass1_oracles.mjs');
const {default:proof}=await import('./nqpass1_source_additions.json',{with:{type:'json'}});
test('NQPASS1 removing exactly the three reviewed additions recovers the immutable live base',()=>{
  const source=readFileSync(new URL('../'+proof.file,import.meta.url),'utf8');
  const old=execFileSync('git',['show',proof.base+':'+proof.file],{encoding:'utf8',timeout:10000,maxBuffer:4e6});
  assert.equal(proof.base,'64498e7c743af6537978c7196cd4a4b5567064bb');assert.equal(proof.additions.length,3);
  assert.equal(beforeNQPASS1(source,proof.file),old);
  assert.throws(()=>beforeNQPASS1(source.replace(proof.additions[0],''),proof.file));
  for(const file of ['js/main.js','js/cam_stairs.js','content/nq/entries.json'])assert.equal(readFileSync(new URL('../'+file,import.meta.url),'utf8'),execFileSync('git',['show',proof.base+':'+file],{encoding:'utf8',timeout:10000,maxBuffer:4e6}),file+' unchanged');
});
