await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const { createHash } = await import('node:crypto');
const source = readFileSync(new URL('../js/props.js', import.meta.url), 'utf8');
const sha = s => createHash('sha256').update(s).digest('hex');
const {beforeHvt1Props:undo,HVT1_PROP_CHANGES:changes}=await import('./hvt1_oracles.mjs');
test('HVT1: props repin is exactly the five gate/bridge-clearance edits on the pinned hotfix base', () => {
  assert.equal(sha(undo(source)), 'b2eb6af2241097f432d70a38c810ba47224f50ca0808f03c11d63d1f374950aa');
  const pins = JSON.parse(readFileSync(new URL('./fixtures/SENS1_preservation.json', import.meta.url)));
  assert.equal(sha(source), pins.files['js/props.js']);
  assert.notEqual(sha(undo(source + '\n// unrelated mutation\n')), 'b2eb6af2241097f432d70a38c810ba47224f50ca0808f03c11d63d1f374950aa');
  assert.throws(() => undo(source.replace(changes[0][0], '')));
});
