import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { shaderErrorsFromLog, scanVerdict } from '../tools/qa/gfx/gbfxb_shader_scan.mjs';

const fixture = fs.readFileSync(new URL('./fixtures/gbfxb/shader.log', import.meta.url), 'utf8');
test('GBFXb recognizes both original r186 failures and a program link failure', () => {
  const errors = shaderErrorsFromLog(fixture.split('\n'));
  assert.equal(errors.length, 3);
  assert.deepEqual(errors.map(e => [e.kind, e.stage, e.materialType, e.programName]), [
    ['compile', 'fragment', 'MeshLambertMaterial', 'foliage'],
    ['compile', 'fragment', 'MeshStandardMaterial', 'street-dressing-emit'],
    ['link', 'program', null, null],
  ]);
  assert.match(errors[0].message, /getShadow.*no matching overloaded function/);
  assert.match(errors[1].message, /4-component vector.*3-component vector/);
  assert.match(errors[2].message, /incompatible types/);
  assert.deepEqual(shaderErrorsFromLog([
    '[hp] world ready', '[hp] asset warning: /assets/n2s/N1_body_male.glb 404',
    'THREE.WebGLRenderer: KHR_parallel_shader_compile unavailable',
  ]), []);
});

test('GBFXb accepts console-message boundaries, raw ANGLE logs and standalone validation failures', () => {
  const blocks = fixture.split(/(?=THREE.WebGLProgram: Shader Error|getProgramInfoLog:)/);
  assert.deepEqual(shaderErrorsFromLog(blocks.map(text => ({ text }))), shaderErrorsFromLog(fixture.split('\n')));
  assert.deepEqual(shaderErrorsFromLog(["VERTEX\nERROR: 0:12: 'xyz' : undeclared identifier"]).map(e => [e.kind, e.stage]), [['compile', 'vertex']]);
  assert.deepEqual(shaderErrorsFromLog(['VALIDATE_STATUS false']).map(e => [e.kind, e.stage]), [['validate', 'program']]);
  assert.deepEqual(shaderErrorsFromLog(['getProgramInfoLog: warning: unused varying']), []);
  assert.equal(shaderErrorsFromLog(['THREE.WebGLProgram: Shader Error 0 - VALIDATE_STATUS false\nProgram Info Log: mismatched varyings']).at(0).kind, 'link');
  assert.equal(shaderErrorsFromLog(["ERROR: 0:1: bad\nERROR: 0:2: also bad"]).length, 1);
  assert.equal(shaderErrorsFromLog(['THREE.WebGLProgram: Shader Error\nMaterial Name: \nMaterial Type: MeshStandardMaterial\nVALIDATE_STATUS false'])[0].programName, null);
});

function matrix() {
  return ['T3', 'T2', 'T2M', 'T1'].flatMap(profile => {
    const make = (scene, condition, camera) => ({ profile, scene, condition, camera,
      compiled: true, programs: 10, errors: [], runnableFalse: 0, pageErrors: [], aborted: false, redProof: false });
    return [make('boot', null, null), ...Array.from({ length: 8 }, (_, i) => `C${i + 1}`).flatMap(scene =>
      ['main', 'variant'].flatMap(condition => (['C4', 'C8'].includes(scene) ? ['walk', 'high'] : ['walk']).map(camera => make(scene, condition, camera)))),
    make('drive', null, null)];
  });
}
test('GBFXb verdict requires every profile, condition, high camera, boot and drive', () => {
  const rows = matrix();
  assert.equal(rows.length, 88);
  assert.equal(scanVerdict(rows), 'PASS');
  for (let i = 0; i < rows.length; i++) {
    assert.equal(scanVerdict(rows.filter((_, j) => i !== j)), 'FAIL', `missing ${JSON.stringify(rows[i])}`);
  }
  assert.equal(scanVerdict([...rows, rows[0]]), 'FAIL');
  assert.equal(scanVerdict([]), 'FAIL');
  assert.equal(scanVerdict(null), 'FAIL');
});

test('GBFXb verdict fails closed for incomplete or failed measurements and red proof', () => {
  for (const patch of [null, { compiled: false }, { compiled: null }, { programs: 0 }, { programs: null },
    { programs: NaN }, { aborted: true }, { errors: [{ kind: 'compile' }] }, { errors: null },
    { runnableFalse: 1 }, { runnableFalse: null }, { pageErrors: ['unhandled exception'] },
    { pageErrors: null }, { redProof: true }, { profile: 'T0' },
    { programDetails: [{ runnable: false }] }, { programDetails: [{ linked: false }] }]) {
    const rows = matrix(); rows[7] = patch === null ? null : { ...rows[7], ...patch };
    assert.equal(scanVerdict(rows), 'FAIL', JSON.stringify(patch));
  }
});

test('GBFXb subsets have an explicit manifest and never satisfy the full default gate', () => {
  const rows = matrix().filter(r => r.profile === 'T3' && ['boot', 'drive', 'C1', 'C5'].includes(r.scene));
  assert.equal(scanVerdict(rows, { profiles: ['T3'], scenes: ['C1', 'C5'], cameras: ['walk'] }), 'PASS');
  assert.equal(scanVerdict(rows), 'FAIL');
  rows[0].redProof = true;
  assert.equal(scanVerdict(rows, { profiles: ['T3'], scenes: ['C1', 'C5'] }), 'FAIL');
});
