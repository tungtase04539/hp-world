// 28/10 hotfix: Turnstile must render in a visible slot of the entry form (above "Chơi ngay"),
// not at the end of the tall UI v3 sheet where the interaction-only checkbox stayed below the fold.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const el = (tag) => ({ tag, children: [], className: '', append(c) { this.children.push(c); c.parent = this; }, remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this); }, scrolled: 0, scrollIntoView() { this.scrolled++; } });

test('captcha() mounts into the given slot and reveals it before an interactive challenge', async () => {
  const body = el('body'), dialog = el('dialog'), slot = el('div');
  let opts;
  globalThis.document = { body, createElement: el, querySelector: (q) => (q === 'dialog[open]' ? dialog : null), head: el('head') };
  globalThis.window = { turnstile: { render: (box, o) => { opts = o; box.rendered = true; return 7; }, remove() {} } };
  const { captcha } = await import('../../js/net/supabase.js?mount=' + Date.now());
  const p = captcha('0xKEY', slot);
  assert.equal(slot.children.length, 1, 'widget box goes into the visible slot');
  assert.equal(dialog.children.length, 0, 'not appended to the end of the sheet');
  assert.equal(typeof opts['before-interactive-callback'], 'function');
  opts['before-interactive-callback']();
  assert.equal(slot.children[0].scrolled, 1, 'slot is scrolled into view before the checkbox appears');
  opts.callback('tok');
  assert.equal(await p, 'tok');
  assert.equal(slot.children.length, 0, 'box removed after success');
});

test('entry form places the captcha slot above the Play button and passes it to captcha()', () => {
  const src = fs.readFileSync(new URL('../../js/entry.js', import.meta.url), 'utf8');
  const slot = src.indexOf('data-entry-captcha'), play = src.indexOf("type=\"submit\"><span>${say('Chơi ngay'");
  assert.ok(slot > 0 && play > slot, 'slot precedes the submit button');
  assert.match(src, /captchaWidget\(ctx\.options\.siteKey, d\.querySelector\('\[data-entry-captcha\]'\)\)/);
});

test('captchaWidget(): visible box from the start, single-use token, re-armed after use', async () => {
  const slot = el('div');
  let opts, resets = 0, removed = 0;
  globalThis.document = { body: el('body'), createElement: el, querySelector: () => null, head: el('head') };
  globalThis.window = { turnstile: { render: (box, o) => { opts = o; return 3; }, reset: () => { resets++; }, remove: () => { removed++; } } };
  const { captchaWidget } = await import('../../js/net/supabase.js?widget=' + Date.now());
  const w = captchaWidget('0xKEY', slot);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(slot.children.length, 1, 'box mounted in the visible slot immediately');
  assert.equal(opts.appearance, 'always', 'players always see the check');
  opts.callback('t1');
  assert.equal(await w.token(), 't1', 'pre-solved token is used on submit');
  assert.equal(resets, 1, 'widget re-armed after the single-use token is handed out');
  const pending = w.token(1000); opts.callback('t2');
  assert.equal(await pending, 't2', 'waits for the next token when none is ready');
  opts['error-callback'](); await assert.rejects(w.token(10), /captcha_failed/);
  w.remove(); assert.equal(removed, 1); assert.equal(slot.children.length, 0);
});

test('entry sheet starts the visible widget on open and cleans it up on close', () => {
  const src = fs.readFileSync(new URL('../../js/entry.js', import.meta.url), 'utf8');
  assert.match(src, /captchaBox \|\|= m\.captchaWidget\(ctx\.options\.siteKey, d\.querySelector\('\[data-entry-captcha\]'\)\)/);
  assert.match(src, /captchaBox\?\.remove\(\)/);
  assert.match(src, /\.token\(\) \}/);
});
