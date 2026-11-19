await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {beforeHvt1World,HVT1_WORLD_ADDITIONS}=await import('./hvt1_oracles.mjs');
const hash=s=>createHash('sha256').update(s).digest('hex');
test('HVT1 world prop-spawner hook recovers the entire pinned hotfix-base blob',()=>{
  const source=readFileSync(new URL('../js/world.js',import.meta.url),'utf8');
  const approved='12ff0eb4f64c78f1fb5b6e203e24fc5facc223d000451d77ff76d30852f03eea';
  assert.equal(hash(beforeHvt1World(source)),approved);
  for(const addition of HVT1_WORLD_ADDITIONS){
    assert.throws(()=>beforeHvt1World(source.replace(addition,'')),{code:'ERR_ASSERTION'});
    assert.throws(()=>beforeHvt1World(source.replace(addition,addition+addition)),{code:'ERR_ASSERTION'});
  }
  assert.notEqual(hash(beforeHvt1World(source+'\n// unrelated edit\n')),approved);
});
