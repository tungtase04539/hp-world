import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeDocument } from './dom_stub.mjs';
import { emit } from '../../js/gamehooks.js';
import { input, consumeJump, consumeInteract, isAutoRun } from '../../js/input.js';
import { early } from '../../js/ui/touch.js';

function installTouchDom() {
  globalThis.document = makeDocument();
  document.documentElement.lang = 'vi';
  globalThis.window = { innerWidth: 390, innerHeight: 844, addEventListener() {} };
  const add = (id, parent = document.body) => {
    const el = document.createElement(id.startsWith('btn') || id === 'ctxBtn' ? 'button' : 'div');
    el.id = id; parent.appendChild(el); return el;
  };
  const controls = add('touchControls');
  const joy = add('joystick', controls); add('joyKnob', joy); add('joyRun', joy);
  const buttons = add('touchButtons', controls);
  for (const id of ['ctxBtn', 'btnJumpT', 'btnHorn']) add(id, buttons);
  const throttle = add('throttle', controls); add('throttleKnob', throttle);
  const badge = add('autoRunBadge', controls); add('badgeIcon', badge); add('autoRunText', badge);
  return { controls, buttons, throttle, byId: id => document.getElementById(id) };
}

test('preship touch: pointerdown activates while another pointer is held and suppresses only its synthetic click', () => {
  const dom = installTouchDom();
  early(); emit('worldReady'); emit('prompt', { kind: 'npc' });
  const jump = dom.byId('btnJumpT');
  const down = jump._listeners.get('pointerdown')[0];
  let prevented = false;
  down({ preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(consumeJump(), true, 'the press is delivered before a second finger is released');
  jump.click();
  assert.equal(consumeJump(), false, 'the follow-up synthetic click does not double jump');
  jump.click();
  assert.equal(consumeJump(), true, 'keyboard/programmatic click remains supported');

  const ctx = dom.byId('ctxBtn');
  ctx._listeners.get('pointerdown')[0]({ preventDefault() {} });
  assert.equal(consumeInteract(), true);
  ctx.click();
  assert.equal(consumeInteract(), false);
});

test('preship touch: all action buttons have press activation and disabled context remains inert', () => {
  const source = fs.readFileSync('js/ui/touch.js', 'utf8');
  for (const id of ['ctx', 'jump', 'horn', 'ride']) assert.match(source, new RegExp(`press\\(els\\.${id}\\s*,`));
  assert.match(source, /e\.preventDefault\(\); suppressed\.add\(el\);\s*if \(HP_DRIVE2 && mounted && el === els\.ride && e\.pointerType === 'touch'\) \{[\s\S]*?\}, 300\);\s*\} else act\(\)/);
  assert.match(source, /if \(suppressed\.has\(el\)\)[\s\S]*e\.detail !== 0/);
  assert.match(source, /press\(els\.ctx, pressInteract, \(\) => !els\.ctx\.disabled\)/);
});

test('preship hud: Escape ownership, modal input isolation, and economy poll interval are fixed', () => {
  const source = fs.readFileSync('js/ui/hud-pc.js', 'utf8');
  assert.match(source, /\.dot3q-book:not\(\[hidden\]\)/);
  assert.match(source, /\.dot3q-menu:not\(\[hidden\]\)/);
  assert.match(source, /#chatBox\.open/);
  assert.match(source, /#supportLine:not\(\.hidden\)/);
  assert.match(source, /menu\.addEventListener\('keydown',e=>\{if\(e\.key!==['"]Escape['"]&&e\.key!==['"]Tab['"]\)e\.stopPropagation\(\);\}\)/);
  assert.match(source, /if\(typeof releaseKeys==='function'\)releaseKeys\(\)/);
  assert.match(source, /registerModal\(\{blocking:true,isOpen:\(\)=>menu\.open/);
  assert.match(source, /walletAt=performance\.now\(\)\+60000/);
  assert.doesNotMatch(source, /walletAt=performance\.now\(\)\+15000/);
});

test('preship map guidance: unchanged labels do not replace the banner subtree', () => {
  const source = fs.readFileSync('js/map2/index.js', 'utf8');
  assert.match(source, /const label=`\$\{nextTurn\(p,near\)\} · \$\{Math\.ceil\(near\.remaining\/routeSpeed\(p\)\/60\)\} .*`;if\(turn\.textContent!==label\)turn\.textContent=label/);
});

