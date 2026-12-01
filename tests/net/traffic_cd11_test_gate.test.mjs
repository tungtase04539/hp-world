import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
test('whole-suite gate rejects a newly failing historical exception and requires complete base coverage',()=>{
 const code=String.raw`
import sys
sys.path.insert(0,'tools/qa')
from traffic_cd9_tests import compare_runs
def run(failures=(), files=('tests/a.test.mjs','tests/b.test.mjs'), complete=True):
 return dict(failures=list(failures),records=[dict(file=f) for f in files],counts={},complete=complete)
base=run(['tests/a.test.mjs :: missing dependency'])
assert compare_runs(base,run(['tests/a.test.mjs :: missing dependency']))['pass']
assert compare_runs(base,run())['resolved']==['tests/a.test.mjs :: missing dependency']
# A name once exempted in a report must still block if it passes locally.
r=compare_runs(base,run(['tests/b.test.mjs :: historical exception']))
assert not r['pass'] and r['new']==['tests/b.test.mjs :: historical exception']
assert not compare_runs(base,run(files=('tests/a.test.mjs',)))['pass']
assert not compare_runs(run(complete=False),run())['pass']
assert not compare_runs(base,run(complete=False))['pass']
assert not compare_runs(run(files=()),run(files=()))['pass']
assert compare_runs(run([r'tests\\a.test.mjs :: same']),run(['tests/a.test.mjs :: same']))['pass']
`;
 const r=spawnSync('python3',['-c',code],{encoding:'utf8'});
 assert.equal(r.status,0,r.stdout+r.stderr);
});
