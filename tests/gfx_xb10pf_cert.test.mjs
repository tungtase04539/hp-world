await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const certificateUrl = new URL('./fixtures/gfx_xb10pf/parity_cert.json', import.meta.url);
function readCertificate() {
  let text;
  try {
    text = fs.readFileSync(certificateUrl, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    assert.fail('XB10PF parity cert missing');
  }
  assert.ok(Buffer.byteLength(text) <= 8 * 1024, 'parity cert exceeds 8 KiB');
  return JSON.parse(text);
}

test('XB10PF parity certificate records the run with a valid schema and pinned assets', () => {
  const cert = readCertificate();
  assert.deepEqual(Object.keys(cert).sort(), [
    'assetsSha', 'baseSha', 'bootSeconds', 'exact', 'programShaSetsEqual', 'selfControl', 'views',
  ]);
  for (const key of ['baseSha', 'assetsSha']) assert.match(cert[key], /^[0-9a-f]{40}$/);
  assert.ok(Number.isInteger(cert.views) && cert.views >= 0 && cert.views <= 48);
  assert.ok(Number.isInteger(cert.exact) && cert.exact >= 0 && cert.exact <= cert.views);
  assert.equal(typeof cert.programShaSetsEqual, 'boolean');
  assert.equal(typeof cert.selfControl, 'boolean');
  assert.deepEqual(Object.keys(cert.bootSeconds).sort(), ['T1', 'T3']);
  for (const value of Object.values(cert.bootSeconds)) {
    assert.ok(value === null || (Number.isFinite(value) && value >= 0), 'invalid boot seconds');
  }
  const source = fs.readFileSync(new URL('../js/assets.js', import.meta.url), 'utf8');
  const assetsSha = source.match(/^export const ASSETS_SHA = '([0-9a-f]{40})';$/m);
  assert.ok(assetsSha, 'ASSETS_SHA declaration missing');
  assert.equal(cert.assetsSha, assetsSha[1]);
});

test('XB10PF report claims PASS iff all 48 exact views, program sets and self-control pass', () => {
  const cert = readCertificate();
  const report = fs.readFileSync(new URL('../docs/XB10PF_REPORT.md', import.meta.url), 'utf8');
  const lines = report.match(/^PARITY_PREFLIGHT:.*$/gm) ?? [];
  assert.equal(lines.length, 1, 'expected one parity machine line');
  const passes = cert.views === 48 && cert.exact === 48 && cert.programShaSetsEqual && cert.selfControl;
  if (passes) {
    assert.equal(lines[0], 'PARITY_PREFLIGHT: PASS');
    for (const profile of ['T1', 'T3']) assert.ok(Number.isFinite(cert.bootSeconds[profile]));
  } else {
    assert.match(lines[0], /^PARITY_PREFLIGHT: FAIL(?: .+)?$/);
  }
});
