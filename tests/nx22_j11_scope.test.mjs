import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const sourceRoot = process.env.J11_ROOT || path.resolve(here, '..');
// The subprocess always runs the real consumer, including when J11_ROOT is an
// immutable baseline. Fixtures change its read root, never its assertions.
const consumer = path.join(sourceRoot, 'tests/j11_phone_fit.test.mjs');
const fragment = name => fs.readFileSync(path.join(here, 'fixtures/nx22', name), 'utf8');
const scopeTest = 'every J11 CSS rule excludes the desktop HUD';
const phone = 'css/phone.css';
const map = 'css/map2.css';
const hobby = 'css/ui3/act-hobby.css';
const touch = 'css/ui3/touch-fit.css';
const portrait = '#phone.phoneNative[data-phone-layout=portrait]';
const clock = '[data-pho-clock-well]{background:var(--sun-soft);color:var(--sun-ink)}';
const followup = '/* F1bFUFU review: the layer panel scrolls, so fade its lower edge and keep rows whole. */';

function replace(root, file, before, after) {
  const target = path.join(root, file), text = fs.readFileSync(target, 'utf8');
  assert.equal(text.split(before).length - 1, 1, `fixture anchor must occur once: ${file}: ${before}`);
  fs.writeFileSync(target, text.replace(before, after));
}
const append = (root, file, text) => fs.appendFileSync(path.join(root, file), '\n' + text + '\n');
const insert = (root, text) => replace(root, phone, clock, text + '\n' + clock);
const failure = (diagnostic, rule, names = [scopeTest]) => ({ diagnostic, rule, names });

const cases = [
  { name: 'present clock suffix', edit() {} },
  { name: 'another independent clock declaration', edit: root => append(root, phone, fragment('clock.css')) },
  { name: 'touch-owned addition and desktop clock coexist', edit(root) {
    insert(root, 'body.touch:not(.touch-pc) .nx22-touch-owned{color:var(--ink)}');
    append(root, phone, fragment('clock.css'));
  } },
  { name: 'nested media and functional commas', edit: root => insert(root, fragment('nested.css')) },
  ...JSON.parse(fragment('selectors.json')).map(({name, selector, ok, diagnostic, rule}) => ({
    name, edit: root => insert(root, selector + '{color:var(--ink)}'),
    expected: ok ? undefined : failure(diagnostic || 'J11 guard:', rule)
  })),
  { name: 'remove a guard', edit: root => replace(root, map, portrait + ' #map2Top{', '#map2Top{'), expected: failure('J11 guard:', '#map2Top') },
  { name: 'remove followup map guard', edit: root => replace(root, map, portrait + ' #map2Legend{', '#map2Legend{'), expected: failure('J11 guard:', '#map2Legend') },
  { name: 'remove quest guard', edit: root => replace(root, 'css/phone-quests.css', portrait + '[data-detent=half] .u3-tour-next .u3-tour-distance{', '[data-detent=half] .u3-tour-next .u3-tour-distance{'), expected: failure('J11 guard:', '.u3-tour-distance') },
  { name: 'remove fishing guard', edit: root => replace(root, hobby, 'body.touch:not(.touch-pc) .hobby-gear[open]>*:not(summary){', '.hobby-gear[open]>*:not(summary){'), expected: failure('J11 guard:', '.hobby-gear') },
  { name: 'remove theme guard', edit: root => replace(root, 'css/ui3/apps4.css', portrait + ' .a4-theme-choices label>span{', '.a4-theme-choices label>span{'), expected: failure('J11 guard:', '.a4-theme-choices label>span') },
  { name: 'remove appearance guard', edit: root => replace(root, 'css/ui3/outgame.css', 'body.touch:not(.touch-pc) #titleScreen', '#titleScreen'), expected: failure('J11 guard:', '.appearance-hint') },
  { name: 'remove one touch-fit list guard', edit: root => replace(root, touch, 'body.touch:not(.touch-pc) #coach-overlay .coach-tip,', '#coach-overlay .coach-tip,'), expected: failure('J11 guard:', '#coach-overlay .coach-tip') },
  { name: 'append leaking unknown owned rule', edit: root => append(root, map, '.nx22-new-owned{color:var(--ink)}'), expected: failure('J11 guard:', '.nx22-new-owned') },
  { name: 'rename start boundary', edit: root => replace(root, map, '/* J11 — portrait controls leave a readable map between filters and place sheet. */', '/* J11 — renamed ownership boundary. */'), expected: failure('J11 ownership:', 'start marker') },
  { name: 'remove clock boundary', edit: root => replace(root, phone, clock, ''), expected: failure('J11 ownership:', 'clock boundary') },
  { name: 'rename clock boundary', edit: root => replace(root, phone, clock, clock.replace('data-pho-clock-well', 'data-nx22-other-clock')), expected: failure('J11 ownership:', 'clock boundary') },
  { name: 'lose followup owned block', edit(root) {
    const target = path.join(root, map), text = fs.readFileSync(target, 'utf8');
    assert.ok(text.includes(followup)); fs.writeFileSync(target, text.slice(0, text.indexOf(followup)));
  }, expected: failure('J11 ownership:', 'F1bFUFU') },
  { name: 'empty owned inventory', edit: root => replace(root, 'css/ui3/outgame.css', 'body.touch:not(.touch-pc) #titleScreen #appearanceChoice .appearance-hint{margin:0 var(--space-1);color:var(--ink-2);font:var(--body-s-weight) var(--body-s-size)/var(--body-s-line) var(--font-ui)}', ''), expected: failure('J11 ownership:', 'empty owned block') },
  { name: 'leak J11 target after independent block', edit: root => append(root, phone, '.phoneTrayFooter{color:var(--ink)}'), expected: failure('J11 guard:', '.phoneTrayFooter') },
  { name: 'guarded J11 target after independent block', edit: root => append(root, phone, portrait + ' .phoneTrayFooter{color:var(--ink)}') },
  { name: 'mixed clock and leaking J11 target', edit: root => append(root, phone, '[data-pho-clock-well], .phoneTrayFooter{color:var(--ink)}'), expected: failure('J11 guard:', '.phoneTrayFooter') },
  { name: 'unclassified rule after independent block', edit: root => append(root, phone, '.nx22-unclassified{color:var(--ink)}'), expected: failure('J11 ownership:', '.nx22-unclassified') },
  { name: 'unknown owned at-rule is visible', edit: root => insert(root, '@nx22-unknown{.nx22-hidden{color:red}}'), expected: failure('J11 unsupported at-rule:', '@nx22-unknown') },
  { name: 'invalid owned structure is visible', edit: root => append(root, map, portrait + ' .nx22-broken{color:red'), expected: failure('J11 syntax:', 'unclosed') },
  { name: 'nested style rule is visible', edit: root => insert(root, portrait + ' .nx22-parent{.nx22-child{color:red}}'), expected: failure('J11 syntax:', 'nested style') },
  { name: 'invalid keyframe step is visible', edit: root => insert(root, '@keyframes nx22-invalid{.nx22-step{opacity:0}}'), expected: failure('J11 syntax:', 'keyframe step') },
  { name: '44px close target invariant remains active', edit: root => replace(root, touch, 'width:44px;height:44px;min-width:44px;min-height:44px', 'width:43px;height:43px;min-width:43px;min-height:43px'), expected: failure('44px', '43px', ['touch coach copy wraps within two readable lines and retains a 44px close target']) },
  { name: 'scroll padding invariant remains active', edit: root => replace(root, phone, 'scroll-padding-bottom:calc(var(--space-6) + var(--phone-safe-bottom))', 'scroll-padding-inline:calc(var(--space-6) + var(--phone-safe-bottom))'), expected: failure('scroll-padding-bottom', 'scroll-padding-inline', ['portrait scroll ends reserve footer space and half sheets show a fade cue']) },
  { name: '140px fishing invariant remains active', edit: root => replace(root, hobby, 'min-height:140px;height:clamp(140px,17dvh,170px)', 'min-height:139px;height:clamp(140px,17dvh,170px)'), expected: failure('min-height:140px', '139px', ['fishing has one outer scroll owner, compact gear spacing, and a 140px water minimum']) }
];

function copyInputs(root) {
  for (const file of ['css', 'js/map2', 'index.html', 'js/boot.js', 'js/brand.js', 'js/ui/appearance.js', 'js/coach/index.js', 'js/phone/settings4.js']) {
    const dest = path.join(root, file); fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(path.join(sourceRoot, file), dest, { recursive: true });
  }
}
function crlf(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) crlf(file);
    else if (file.endsWith('.css')) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n').replace(/\n/g, '\r\n'));
  }
}

for (const item of cases) test('NX22 J11 scope: ' + item.name, { timeout: 30_000 }, t => {
  const outcomes = [];
  for (const newline of ['LF', 'CRLF']) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nx22-j11-'));
    try {
      copyInputs(root); item.edit(root);
      if (newline === 'CRLF') crlf(path.join(root, 'css'));
      const env = { ...process.env, J11_ROOT: root };
      // A fresh node --test must not inherit its parent's worker identity.
      delete env.NODE_TEST_CONTEXT;
      const result = spawnSync(process.execPath, ['--test', '--test-concurrency=1', '--test-reporter=tap', consumer], {
        cwd: sourceRoot, env, encoding: 'utf8', timeout: 10_000, maxBuffer: 4 * 1024 * 1024
      });
      const output = result.stdout + result.stderr;
      assert.ifError(result.error); assert.equal(result.signal, null, output);
      assert.match(output, /^# tests 19$/m, output);
      for (const stat of ['cancelled', 'skipped', 'todo']) assert.match(output, new RegExp(`^# ${stat} 0$`, 'm'), output);
      const failed = [...output.matchAll(/^not ok \d+ - (.+)$/gm)].map(m => m[1]);
      assert.deepEqual(failed.sort(), [...(item.expected?.names || [])].sort(), output);
      assert.equal(result.status, item.expected ? 1 : 0, output);
      const detected = [...output.matchAll(/^not ok \d+ - (.+)\n([\s\S]*?)(?=^# Subtest:|^1\.\.|$(?![\s\S]))/gm)].map(match => {
        const error = match[2].match(/^  error: (.*)(?:\n((?:    .*\n)*))?/m);
        assert.ok(error, 'failed assertion must have an error diagnostic: ' + output);
        return { test: match[1], error: error[1] === '|-' ? error[2].replace(/^    /gm, '').trimEnd() : error[1] };
      });
      if (item.expected) {
        // Both pieces must be in the failing assertion itself. Passing-test
        // inventories and stack traces cannot serve as mutation proof.
        assert.equal(detected.length, item.expected.names.length, output);
        for (const detail of detected) {
          assert.ok(detail.error.includes(item.expected.diagnostic), output);
          assert.ok(detail.error.includes(item.expected.rule), output);
        }
      }
      outcomes.push({ newline, exit: result.status, failed, diagnostic: item.expected?.diagnostic || 'all 19 original assertions pass', rule: item.expected?.rule || '', detected });
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  }
  const classification = ({newline, detected, ...rest}) => rest;
  assert.deepEqual(classification(outcomes[0]), classification(outcomes[1]), 'LF and CRLF classification must agree');
  t.diagnostic('NX22_RESULT ' + JSON.stringify({ name: item.name, pass: true, outcomes }));
});
