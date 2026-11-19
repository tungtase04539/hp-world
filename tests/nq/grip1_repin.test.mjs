await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {fileURLToPath}=await import('node:url');
const sha=s=>createHash('sha256').update(s).digest('hex');
const prior='        let weight = 0; for (let k = 0; k < 4; k++) if (si.array[i * 4 + k] === index) weight += sw.array[i * 4 + k];\n';
const added='        // GRIP1: quantized shared bodies store normalized bytes, not float weights.\n        let weight = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === index) weight += sw.getComponent(i, k);\n';
export function undoGrip1(source) {
  assert.equal(source.split(added).length,2,'exactly one reviewed GRIP1 accessor fix');
  source=source.replace(added,prior);
  assert.equal(sha(source),'34d24f33afff79dd135d07c53beebd5e33e5b67306360f99738e4e1ef1a25b1c','every other character byte equals pinned 10255de');
  return source;
}
// Other provenance gates import the pure undo helper from inside their tests.
// Register this gate only for its own test worker, never as an unawaited child test.
if(process.argv[1]===fileURLToPath(import.meta.url))test('GRIP1 repin preserves all bytes outside normalized accessor correction',()=>{
  undoGrip1(readFileSync(new URL('../../js/n1_character.js',import.meta.url),'utf8'));
});
