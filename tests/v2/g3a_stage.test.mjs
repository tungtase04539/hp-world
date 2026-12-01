import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { envSkip } from '../helpers/env_gate.mjs';
import { PW_URL } from '../../tools/qa/pw.mjs';

const pw = process.env.PW_PATH || (fs.existsSync('/usr/local/lib/node_modules/playwright-core/index.mjs') ? '/usr/local/lib/node_modules/playwright-core/index.mjs' : PW_URL);
const chrome = process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/chromium');
const skip = envSkip('G3a stage browser', { missing: [!fs.existsSync(pw.startsWith('file:') ? new URL(pw) : pw) && 'playwright-core', !fs.existsSync(chrome) && 'Chromium'].filter(Boolean), owner: 'G3a/H1', hint: 'provide PW_PATH and CHROME_PATH; no packages are installed by this test' });

test('G3a stage preserves projection at PC 1280×720 and phone 390×844 DPR3 after mount, resize, rotation and remount', { skip, timeout: 180000 }, () => {
  const out = process.env.G3A_STAGE_OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'g3a-stage-'));
  try {
    const run = spawnSync(process.execPath, ['tools/qa/g3a_shots.mjs', '--stage-only', '--out', out], {
      cwd: fileURLToPath(new URL('../../', import.meta.url)), encoding: 'utf8', timeout: 170000, env: { ...process.env, PW_PATH: pw, CHROME_PATH: chrome }
    });
    assert.equal(run.status, 0, run.stdout + run.stderr);
    const report = JSON.parse(fs.readFileSync(path.join(out, 'stage.json'), 'utf8'));
    assert.equal(report.pass, true); assert.equal(report.hardwareRequested, false);
    assert.deepEqual(report.errors, []); assert.deepEqual(report.requests, []);
    assert.equal(report.shots.length, 8);
    for (const device of ['pc', 'phone']) {
      const mounted = report.shots.find(s => s.name === device + '-mount');
      const resized = report.shots.find(s => s.name === device + '-overview');
      assert.equal(mounted.phase, 'mount'); assert.equal(resized.phase, 'resize');
      assert.deepEqual(mounted.stage, resized.stage);
      const size = device === 'pc' ? [1280, 720, 1] : [390, 844, 3];
      for (const s of report.shots.filter(s => s.name.startsWith(device + '-'))) {
        assert.deepEqual(s.viewport, { width: size[0], height: size[1], dpr: size[2] });
        assert.deepEqual(s.image, { width: size[0] * size[2], height: size[1] * size[2] });
        assert.ok(Math.abs(s.canvas.cameraAspect - s.stage.width / s.stage.height) < 1e-6);
        assert.ok(s.canvas.width <= 640 && s.canvas.height <= 360, 'CPU buffer stays small, independent of phone DPR');
      }
    }
  } finally {
    if (!process.env.G3A_STAGE_OUT) fs.rmSync(out, { recursive: true, force: true });
  }
});
