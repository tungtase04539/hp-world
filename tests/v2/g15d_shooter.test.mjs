import test from 'node:test';
import assert from 'node:assert/strict';
import { settleV2Entry } from '../../tools/qa/g15d_shots.mjs';

test('G15d QA completes the actual origin entry action and waits for it to close before transit captures', async () => {
  let visible = true;
  const trace = [];
  const page = { locator(selector) {
    assert.equal(selector, '.v2-origin-layer');
    return { count: async () => 1, isVisible: async () => visible,
      locator(button) {
        assert.equal(button, '.v2-origin-button');
        return { async click(options) { assert.equal(options.force, undefined); trace.push('confirm origin'); visible = false; } };
      },
      async waitFor(options) { trace.push('wait:' + options.state); assert.equal(visible, false); },
    };
  } };
  assert.equal(await settleV2Entry(page), true);
  assert.deepEqual(trace, ['confirm origin', 'wait:hidden']);
  assert.equal(await settleV2Entry(page), false, 'an already completed entry does not buy/restart anything');
});

test('G15d QA propagates a real entry failure instead of forcing pointer events or calling it a transit screenshot pass', async () => {
  const page = { locator: () => ({ count: async () => 1, isVisible: async () => true,
    locator: () => ({ click: async () => { throw Error('origin confirmation refused'); } }) }) };
  await assert.rejects(settleV2Entry(page), /origin confirmation refused/);
});

test('G15d QA dismisses portrait, confirms origin and closes story through controls, including after resize', async () => {
  const { settleOverlays } = await import('../../tools/qa/g15d_shots.mjs');
  const visible = new Set(['#rotateHint', '.v2-origin-layer']), trace = [];
  const page = { locator(selector) {
    return { count: async () => 1, isVisible: async () => visible.has(selector),
      locator(button) {
        const control = { async click(options) {
          assert.equal(options.force, undefined); trace.push([selector, button]); visible.delete(selector);
          if (selector === '.v2-origin-layer') visible.add('#v2-story-scene');
        } };
        return { ...control, first: () => control };
      },
      async waitFor({ state }) { assert.equal(state, 'hidden'); assert.equal(visible.has(selector), false); },
    };
  } };
  assert.deepEqual(await settleOverlays(page), ['#rotateHint', '.v2-origin-layer', '#v2-story-scene']);
  assert.deepEqual(trace, [['#rotateHint', '#rotateDismiss'], ['.v2-origin-layer', '.v2-origin-button'], ['#v2-story-scene', 'button']]);
  visible.add('#rotateHint'); assert.deepEqual(await settleOverlays(page), ['#rotateHint']);
  assert.deepEqual(await settleOverlays(page), []);
});

test('G15d phone overlap check detects intrusion but permits adjacent joystick/action targets', async () => {
  const { layoutOverlaps } = await import('../../tools/qa/g15d_shots.mjs');
  const button = { id: 'alight', x: 200, y: 772, w: 178, h: 48 };
  const controls = [{ id: 'jump', x: 326, y: 764, w: 48, h: 48 }, { id: 'joystick', x: 18, y: 696, w: 120, h: 120 }];
  assert.deepEqual(layoutOverlaps([button], controls), [{ transit: 'alight', control: 'jump' }]);
  assert.deepEqual(layoutOverlaps([{ ...button, y: 648 }], controls), []);
});

test('G15d QA re-import with a query never starts CLI, opens a browser or writes evidence', async () => {
  const { spawnSync } = await import('node:child_process');
  const { mkdtempSync, existsSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const temp = mkdtempSync(join(tmpdir(), 'g15d-import-')), out = join(temp, 'must-not-exist');
  const runner = fileURLToPath(new URL('../../tools/qa/g15d_shots.mjs', import.meta.url));
  try {
    const child = spawnSync(process.execPath, ['--input-type=module', '-e', `
      import fs from 'node:fs';
      import { syncBuiltinESMExports } from 'node:module';
      import { pathToFileURL } from 'node:url';
      const exists = fs.existsSync;
      fs.existsSync = path => path === '/opt/box/game-shot.mjs' ? false : exists(path);
      syncBuiltinESMExports();
      process.argv = [process.execPath, ${JSON.stringify(runner)}, '--out', ${JSON.stringify(out)}];
      await import(pathToFileURL(process.argv[1]).href + '?review=regression');
      console.log('import only');
    `], { encoding: 'utf8', timeout: 10000 });
    assert.equal(child.status, 0, child.stderr + child.stdout);
    assert.equal(child.stdout.trim(), 'import only');
    assert.equal(existsSync(out), false, 'an imported runner has no CLI side effects');
  } finally { rmSync(temp, { recursive: true, force: true }); }
});
