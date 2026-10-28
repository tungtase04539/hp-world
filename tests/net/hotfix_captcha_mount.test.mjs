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
  assert.match(src, /captcha\(ctx\.options\.siteKey, d\.querySelector\('\[data-entry-captcha\]'\)\)/);
});
