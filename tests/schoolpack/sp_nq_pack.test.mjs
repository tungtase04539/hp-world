import test from 'node:test';
import assert from 'node:assert/strict';
import { nqPack, run } from './helpers.mjs';

test('all packs in the real checkout validate without blocking errors', () => {
  const result = run('validate', ['--all']);
  assert.equal(result.status, 0, result.output);
});

test('recorded scope includes the right jacket sleeve and hsw uses it', () => {
  const p = nqPack(), permission = p.logo.permission;
  const scope = [...permission.scope, ...permission.extensions.flatMap(e => e.scope)];
  assert.deepEqual(permission.scope, ['shirt_sleeve_right']);
  assert.ok(scope.includes('jacket_sleeve_right'));
  assert.equal(p.uniforms.find(u => u.key === 'hsw').logo, 'jacket_sleeve_right');
  assert.equal(p.logo.built.albedo512, null);
});

test('identity states self-declaration and keeps the specified privacy defaults', () => {
  const id = nqPack().identity;
  assert.equal(id.selfDeclaredLabel.vi, 'tự khai');
  assert.deepEqual(id.require, { student: ['name', 'khoa'], alumni: ['name', 'khoa'], guest: [] });
  assert.equal(id.display.alumniOptOut, 'none');
  assert.deepEqual(id.privacy, { alumniShareDefault: true, alumniOptOutToggle: true, storage: 'local', serverDefault: false, logs: false, analytics: false });
});
