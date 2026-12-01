await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {beforeCamkeys2}=await import('./staircam1_oracles.mjs');
const {beforeSPAWN1}=await import('./spawn1_oracles.mjs');
const proof=JSON.parse(readFileSync(new URL('../tools/qa/camkeys/camkeys2_provenance.json',import.meta.url)));
test('CAMKEYS2 reviewed blocks reconstruct the live hotfix base byte for byte',()=>{
  assert.equal(proof.base,'6b22fe9dba8e2d3771ddfea13ca3a5809c5bc233');
  for(const row of proof.files){
    const current=readFileSync(new URL('../'+row.file,import.meta.url),'utf8');
    if(row.file==='js/main.js')assert.equal(current.split('\n').length-1,1798);
    const base=execFileSync('git',['show',proof.base+':'+row.file],{encoding:'utf8',timeout:30000});
    assert.equal(createHash('sha256').update(base).digest('hex'),row.baseSha256);
    assert.equal(beforeSPAWN1(beforeCamkeys2(current,row.file),row.file),base); // SPAWN1 (owner 20/11) landed after the CAMKEYS2 base.
  }
});
