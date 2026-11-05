import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import { El, makeDocument, makeStorage } from '../net/dom_stub.mjs';
import { phoneInstaller } from './fixtures/g0b_runtime.mjs';
import { resolveIconName } from '../../js/ui3/icon.js';
import * as v2 from '../../js/v2/registry.js';

// The live wallet uses these standard DOM operations in addition to El's core.
El.prototype.prepend = function (...nodes) { for (const node of nodes.reverse()) this.insertBefore(node, this.firstChild); };
El.prototype.removeAttribute = function (key) { delete this[key]; };
const doc = makeDocument(); doc.head = new El('head'); doc.querySelector = () => true;
globalThis.document = doc; globalThis.sessionStorage = makeStorage();
const { createWalletApp } = await import('../../js/phone/wallet.js');
const flush = () => new Promise(resolve => setImmediate(resolve));
const state = { balance: 9999999, titles: [], items: [], vehicles: [], wheels: [], history: [] };

test('G9 garage opens Fleet only after the resolved v2 flag; all legacy garage controls stay present without money calls', async () => {
  const open = [], posts = [], app = createWalletApp(), host = new El('div');
  const net = { economyAccountId: () => 'g9-garage', economy: async (method, body) => { if (method === 'POST') posts.push(body); return { ok: true, data: state }; } };
  try {
    for (const enabled of [false, true, false]) {
      v2.init({ v2: { search: enabled ? '?v2=1' : '' } });
      app.mount(host, { lang: 'en', net, game: { v2 }, openApp: id => open.push(id) }, { page: 'garage' });
      await flush();
      const buttons = host.descendants().filter(node => node.tagName === 'BUTTON');
      assert.equal(buttons.filter(node => node.textContent === 'Buy').length, 2);
      assert.equal(buttons.filter(node => node.textContent === 'Rent').length, 2);
      const fleet = buttons.filter(node => node.textContent === 'Fleet');
      assert.equal(fleet.length, enabled ? 1 : 0);
      fleet[0]?.click();
    }
    assert.deepEqual(open, ['fleet']); assert.deepEqual(posts, []);
    v2.init({ v2: { search: '?v2=1' } });
    app.mount(host, { lang: 'vi', net, game: { v2 }, openApp: id => open.push(id) }, { page: 'garage' });
    await flush();
    assert.equal(host.descendants().filter(node => node.tagName === 'BUTTON' && node.textContent === 'Đội xe').length, 1);
  } finally { app.unmount(); v2.init({ v2: { search: '' } }); }
});

test('G9FU fleet phone entry mounts the real localized fleet app in the phone shell frame', async () => {
  const url = new URL('../../js/phone/apps.js', import.meta.url);
  const phone = phoneInstaller(fs.readFileSync(url, 'utf8'), url, resolveIconName);
  try {
    v2.init({ v2: { search: '?v2=1' } }); await phone.install(v2);
    const app = phone.apps.get('fleet'); assert.ok(app); assert.equal(app.solo, true);
    for (const [lang, title] of [['vi', 'Đội xe'], ['en', 'Fleet']]) {
      const host = phone.host(); app.mount(host, { lang }); await flush(); await flush();
      assert.ok(host.children[0].textContent.startsWith(title)); assert.match(host.children[0].className, /u3-apps4/); app.unmount();
    }
  } finally { v2.init({ v2: { search: '' } }); }
});

test('G9 phone QA runner fails loudly without CHROME_PATH before loading Playwright', () => {
  const env = {...process.env, PW_PATH: '/missing-g9-playwright/index.mjs'};
  delete env.CHROME_PATH;
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('../../tools/qa/g9_phone.mjs', import.meta.url))], {env, encoding: 'utf8'});
  assert.equal(result.status, 1);
  assert.match(result.stderr, /requires CHROME_PATH/);
  assert.doesNotMatch(result.stdout + result.stderr, /SKIP|ERR_MODULE_NOT_FOUND/);
});

test('G9 real Chromium phone smoke: 8 VI/EN, day/night, width combinations keep contrast >= 4.5', {
  skip: process.env.CHROME_PATH ? false : 'ENV: CHROME_PATH unavailable; node tools/qa/g9_phone.mjs requires it for mandatory QA',
}, async () => {
  const {runPhoneSmoke} = await import('../../tools/qa/g9_phone.mjs');
  const result = await runPhoneSmoke();
  assert.equal(result.status, 'PASS'); assert.equal(result.records.length, 8);
  assert.ok(result.records.every(row => row.status === 'PASS' && row.contrast.every(a => a.checked > 0 && a.min >= 4.5)));
});

const chrome = process.env.CHROME_PATH ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/chromium');
if (!fs.existsSync(chrome)) console.warn('WARNING: G9FUFU phone smoke SKIPPED - no Chrome at ' + chrome + ' (set CHROME_PATH); contrast audit NOT run');
test('G9FUFU licensed Fleet phone smoke: real shell contrast, themes, detents and transaction replay', {skip: !fs.existsSync(chrome)}, async () => {
  const {runFleetPhoneSmoke} = await import('../../tools/qa/g9_phone_smoke.mjs');
  const report = await runFleetPhoneSmoke({out:process.env.G9_PHONE_OUT});
  assert.equal(report.ok, true); assert.equal(report.rows.length, 8);
});
