await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');
const {undoGrip1} = await import('./grip1_repin.test.mjs');
const sha = s => createHash('sha256').update(s).digest('hex');
const additions = [
  "// GESTURE1: opt-in post-animation layers; no campus import in the city rig.\nconst postAnimationLayers = new Set();\nexport function addN1PostAnimation(layer) { postAnimationLayers.add(layer); return () => postAnimationLayers.delete(layer); }\n\n",
  "    for (const layer of postAnimationLayers) layer(rig, dt); // GESTURE1\n"
];
export function undoGesture1(source) {
  source = undoGrip1(source); // GRIP1: reviewed normalized-weight correction.
  for (const block of additions) { assert.equal(source.split(block).length, 2, 'exactly one reviewed GESTURE1 addition'); source = source.replace(block, ''); }
  assert.equal(sha(source), 'dd020455f8a494212cb31ff09c0cbdf339463ec86a9fb2c0462660cf3a549045', 'all pre-existing character bytes remain exactly the pinned live-hotfix base');
  return source;
}
test('GESTURE1 repin: only an optional registry and a post-animation dispatch are added', () => {
  const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
  const source = read('js/n1_character.js'); undoGesture1(source);
  for (const f of ['tests/npcidle3.test.mjs', 'tests/npcidle4.test.mjs'])
    assert.ok(read(f).includes(sha(source)), f + ' pins the exact current bytes');
});
