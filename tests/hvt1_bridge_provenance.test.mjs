await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {execFileSync}=await import('node:child_process');
const {gunzipSync}=await import('node:zlib');
const {beforeHvt1Bridges,HVT1_BRIDGE_CHANGES}=await import('./hvt1_oracles.mjs');
const {beforeHvtlamp}=await import('./hvtlamp1_oracles.mjs'); // HVTLAMP1R: recover the reviewed 32ef741 lamp-only edits first.
const sha=s=>createHash('sha256').update(s).digest('hex');
test('HVT1 bridge hooks recover the entire pinned hotfix-base source',()=>{
  const source=beforeHvtlamp(readFileSync(new URL('../js/bridges.js',import.meta.url),'utf8'));
  const base='ef8c5d11538d43b72ec7e90c2f4fcb4adc80220c4c1ad4cc9fd6a47a9aac20e0';
  assert.equal(sha(beforeHvt1Bridges(source)),base);
  for(const [added] of HVT1_BRIDGE_CHANGES){
    assert.throws(()=>beforeHvt1Bridges(source.replace(added,'')),{code:'ERR_ASSERTION'});
    assert.throws(()=>beforeHvt1Bridges(source.replace(added,added+added)),{code:'ERR_ASSERTION'});
  }
  assert.notEqual(sha(beforeHvt1Bridges(source+'\n// unrelated edit\n')),base);
});
test('HVT1 minimum turnaround retains the entire existing NPC traffic payload',()=>{
  const pinned=execFileSync('git',['show','2ad7c1c94708a2f899273c500fe476edf90c0589:content/cityx/traffic.json.gz'],{cwd:new URL('../',import.meta.url),timeout:30000,maxBuffer:4<<20});
  const base=JSON.parse(gunzipSync(pinned)),data=JSON.parse(gunzipSync(readFileSync(new URL('../content/cityx/traffic.json.gz',import.meta.url))));
  const {provenance:oldProvenance,...oldPayload}=base,{provenance:newProvenance,...newPayload}=data;
  assert.deepEqual(newPayload,oldPayload,'only source provenance refreshes; routes and controllers stay unchanged');
});
test('HVT1 keeps the existing server deck loader usable without the browser import map',()=>{
  const module=new URL('../server/src/game/v2/shop_world.js',import.meta.url).href;
  const script=`import {createShopWorldGeometry} from ${JSON.stringify(module)};
    const g=createShopWorldGeometry();
    if(!g.sidewalk(-6,57.5)||g.diagnostics.problem!==null)throw Error('plain server sidewalk unavailable');
    g.dispose();console.log('supported');`;
  assert.equal(execFileSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8',timeout:30000}).trim(),'supported');
});
