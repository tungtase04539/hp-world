await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {execFileSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
test('CAMKEYS1 recorded outdoor movement is byte-identical to the pinned dispatch',()=>{
  const root=fileURLToPath(new URL('../',import.meta.url)),trace='tools/qa/camkeys/outside_trace.mjs';
  const run=args=>JSON.parse(execFileSync(process.execPath,args,{cwd:root,encoding:'utf8',timeout:60000,maxBuffer:1<<20}).trim().split('\n').at(-1));
  const current=run([trace]),base=run(['--import','./tools/qa/camkeys/base_snapshot.mjs',trace]);
  assert.deepEqual(current,base);assert.equal(current.length,3);assert.ok(current.every(r=>r.frames===320));
  console.log('CAMKEYS1_OUTSIDE '+JSON.stringify(current));
});
