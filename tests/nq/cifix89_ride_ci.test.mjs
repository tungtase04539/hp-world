await import('../net/register.mjs');
const {default:test} = await import('node:test');
const {default:assert} = await import('node:assert/strict');
const {spawnSync} = await import('node:child_process');
const {fileURLToPath} = await import('node:url');

const root = fileURLToPath(new URL('../../',import.meta.url));
for (const preload of [false,true]) test(`CIFIX89: CI runs the height regression without Meshy inputs (${preload?'preloaded':'plain'})`,()=>{
  const env = {...process.env};
  delete env.NQOD5_MESHY;
  delete env.OUT;
  delete env.NODE_TEST_CONTEXT;
  const args = preload ? ['--import','./tests/net/register.mjs'] : [];
  const result = spawnSync(process.execPath,[...args,'--test','--test-concurrency=1','--test-reporter=tap','tests/nq/nqod5_ride.test.mjs'],
    {cwd:root,env,encoding:'utf8',timeout:60000,maxBuffer:2<<20});
  assert.equal(result.error,undefined);
  assert.equal(result.status,0,result.stderr+'\n'+result.stdout);
  const line = result.stdout.split('\n').find(s=>/^ok \d+ - NQOD5FU regression:/.test(s));
  assert.ok(line,'the original height regression must be registered and pass');
  assert.doesNotMatch(line,/# SKIP/,'the height regression must execute without staged bodies');
  assert.match(result.stdout,/^# tests 9$/m);
  assert.match(result.stdout,/^# pass 1$/m);
  assert.match(result.stdout,/^# fail 0$/m);
  assert.match(result.stdout,/^# skipped 8$/m,'only the eight original real-body checks require Meshy inputs');
  for (const height of [1.55,1.58,1.75,1.80,1.90]) {
    const row = result.stdout.split('\n').find(s=>s.startsWith('# NQOD5FU_HEIGHT ')&&JSON.parse(s.slice('# NQOD5FU_HEIGHT '.length)).heightM===height);
    assert.ok(row,`the real rig API must finish override and restore checks at ${height} m`);
  }
});
