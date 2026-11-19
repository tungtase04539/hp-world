await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {execFileSync}=await import('node:child_process');
const {gunzipSync}=await import('node:zlib');
const {beforeHvt1Bridges,HVT1_BRIDGE_CHANGES}=await import('./hvt1_oracles.mjs');
const sha=s=>createHash('sha256').update(s).digest('hex');
test('HVT1 bridge hooks recover the entire pinned hotfix-base source',()=>{
  const source=readFileSync(new URL('../js/bridges.js',import.meta.url),'utf8');
  const base='ef8c5d11538d43b72ec7e90c2f4fcb4adc80220c4c1ad4cc9fd6a47a9aac20e0';
  assert.equal(sha(beforeHvt1Bridges(source)),base);
  for(const [added] of HVT1_BRIDGE_CHANGES){
    assert.throws(()=>beforeHvt1Bridges(source.replace(added,'')),{code:'ERR_ASSERTION'});
    assert.throws(()=>beforeHvt1Bridges(source.replace(added,added+added)),{code:'ERR_ASSERTION'});
  }
  assert.notEqual(sha(beforeHvt1Bridges(source+'\n// unrelated edit\n')),base);
});
test('HVT1 traffic regeneration changes only the two HVT spans and three authored return roads',()=>{
  const pinned=execFileSync('git',['show','2ad7c1c94708a2f899273c500fe476edf90c0589:content/cityx/traffic.json.gz'],{maxBuffer:4<<20});
  const base=JSON.parse(gunzipSync(pinned)),data=JSON.parse(gunzipSync(readFileSync(new URL('../content/cityx/traffic.json.gz',import.meta.url))));
  const outside=g=>g.edges.filter(e=>![738297304,930885732].includes(e.osmId)).map(({id,a,b,...e})=>JSON.stringify(e)).sort();
  for(const [a,b] of [[base.core.graph,data.core.graph],[base.graph,data.graph]]){
    assert.equal(b.edges.length,a.edges.length+3);
    assert.deepEqual(outside(b),outside(a),'every field of every other road edge stays exact, apart from renumbered graph/node IDs');
    assert.equal(b.edges.filter(e=>e.osmPart==='turnaround').length,1);
    assert.equal(b.edges.filter(e=>e.osmPart==='pocket').length,2);
  }
});
