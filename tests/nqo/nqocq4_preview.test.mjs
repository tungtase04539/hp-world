await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs/promises');
const {readTestSource}=await import('../../tools/char/nqocq4/test_source.mjs');
const THREE=await import('../../lib/three.module.js');

test('NQOCQ4 native BASE preview executes the current production Idle without held-prop or player-Idle state',async()=>{
  const html=await readTestSource('tools/char/nqocq3/preview.html');
  const production=await fs.readFile(new URL('../../js/n1_character.js',import.meta.url),'utf8');
  const source=Object.fromEntries([['sole',/^function soleSamples\(geometry\) \{[\s\S]*?^\}/m],['align',/^  function alignSoles\(\) \{[\s\S]*?^  \}/m],['change',/^  function change\(next, once = false\) \{[\s\S]*?^  \}/m]].map(([k,re])=>[k,production.match(re)?.[0]]));
  assert(Object.values(source).every(Boolean),'actual production pose functions');
  const expression=html.match(/factory=(new Function\('THREE','root','clips','rig','seated',`[^`]+`\))/)?.[1];
  assert(expression,'execute the preview factory, not a copy of its declarations');
  const factory=new Function('THREE','source','return '+expression)(THREE,source);
  const root=new THREE.Group(),clips=['Idle','Walk','Run','Sit'].map(name=>new THREE.AnimationClip(name,1,[]));
  for(const name of clips.map(c=>c.name)){
    const runtime=factory(THREE,root,clips,{group:new THREE.Group()},name==='Sit');
    assert.doesNotThrow(()=>runtime.change(name,true),'native pose must not fail before detector calibration');
    assert.equal(runtime.action().getClip().name,name);
    runtime.mixer.update(.22);assert.equal(runtime.action().loop,THREE.LoopOnce);
    runtime.mixer.stopAllAction();runtime.mixer.uncacheRoot(root);
  }
});
