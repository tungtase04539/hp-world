import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {withFixturePage} from './fixtures/nx08/page.mjs';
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
      v2.init({ v2: { search: enabled ? '?v2=1' : '?v2=0' } });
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
  } finally { app.unmount(); v2.init({ v2: { search: '?v2=0' } }); }
});

test('G9FU fleet phone entry mounts the real localized fleet app in the phone shell frame', {timeout:60000}, async () => {
  const url=new URL('../../js/phone/apps.js',import.meta.url);
  const phone=phoneInstaller(fs.readFileSync(url,'utf8'),url,resolveIconName);
  try{v2.init({v2:{search:'?v2=1'}});await phone.install(v2);assert.equal(phone.apps.get('fleet')?.solo,true);}finally{v2.init({v2:{search:'?v2=0'}});}
  await withFixturePage(async(browser,base)=>{
    for(const [lang,title] of [['vi','Đội xe'],['en','Fleet']]){
      const context=await browser.newContext({viewport:{width:390,height:540},isMobile:true,hasTouch:true,serviceWorkers:'block'});
      try{
        const page=await context.newPage(),errors=[];page.setDefaultTimeout(10000);
        page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
        page.on('requestfailed',r=>errors.push(r.url()));page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
        await page.goto(`${base}/tests/v2/fixtures/nx08/fleet.html?v2=1&shell=1&lang=${lang}`);
        const app=page.locator('[data-app=fleet]');
        await app.getByRole('heading',{name:title,exact:true}).waitFor();
        await page.waitForFunction(()=>window.g9Phone&&!!document.querySelector('[data-i1-key=refresh]')&&!document.querySelector('[data-app=fleet] [aria-busy=true]'));
        await app.getByRole('button',{name:lang==='vi'?'Tải lại':'Refresh',exact:true}).click();
        await page.waitForFunction(()=>document.querySelector('[data-app=fleet]')?.getAttribute('aria-busy')==='false');
        assert.equal(await page.evaluate(()=>g9Phone.game.v2.getV2Enabled()),true);
        assert.equal(await app.locator('[data-vehicle-id]').count(),3);
        await page.evaluate(()=>g9Phone.close());assert.equal(await app.count(),0);
        assert.deepEqual(errors,[]);
      }finally{await context.close();}
    }
  });
});

test('G9 phone QA runner fails loudly without CHROME_PATH before loading Playwright', () => {
  for (const chrome of [undefined, '', 'chrome', '/missing-g9-chrome']) {
    const env = {...process.env, PW_PATH: '/missing-g9-playwright/index.mjs'};delete env.NODE_TEST_CONTEXT;
    if (chrome === undefined) delete env.CHROME_PATH;
    else env.CHROME_PATH = chrome;
    const result = spawnSync(process.execPath, [fileURLToPath(new URL('../../tools/qa/g9_phone.mjs', import.meta.url))], {env, encoding: 'utf8',timeout:10000});
    assert.equal(result.status, 1);assert.equal(result.error,undefined,'validation child finishes before its deadline');
    if(process.env.NX08_SESSION){const session=JSON.parse(fs.readFileSync(process.env.NX08_SESSION,'utf8'));const events=fs.readFileSync(session.clientLog,'utf8').split('\n').filter(Boolean).map(line=>JSON.parse(line));assert.equal(events.filter(event=>event.pid===result.pid&&event.event==='launch-request').length,0,'invalid CHROME_PATH never loads the browser bridge');}
    assert.match(result.stderr, chrome ? /CHROME_PATH must be an absolute path/ : /requires CHROME_PATH/);
    assert.doesNotMatch(result.stdout + result.stderr, /SKIP|ERR_MODULE_NOT_FOUND/);
  }
});

const chrome = process.env.CHROME_PATH?.trim();
if (!chrome || !fs.existsSync(chrome)) console.warn('WARNING: G9 phone smoke - no Chrome at ' + (chrome || 'CHROME_PATH (unset)') + '; set CHROME_PATH; contrast audit NOT run');
test('G9 real Chromium Fleet phone: widths, contrast, populated desktop scroll, shell detents and transaction replay', {
  skip: chrome ? false : 'ENV: CHROME_PATH unavailable; node tools/qa/g9_phone.mjs requires it for mandatory QA',
}, async () => {
  const {runPhoneSmoke} = await import('../../tools/qa/g9_phone.mjs');
  const result = await runPhoneSmoke();
  assert.equal(result.status, 'PASS'); assert.equal(result.records.length, 8);
  assert.ok(result.records.every(row => row.status === 'PASS' && row.contrast.every(a => a.checked > 0 && a.min >= 4.5)));
  assert.equal(result.shell.ok, true); assert.equal(result.shell.rows.length, 8);
  assert.equal(result.shell.frames.length, 24);
  assert.equal(result.populatedDesktop.status, 'PASS');
  assert.deepEqual(result.populatedDesktop.viewport, {width: 960, height: 720});
  assert.equal(result.populatedDesktop.slots, 4);
  assert.equal(result.populatedDesktop.top.cards, 8);
  assert.ok(result.populatedDesktop.bottom.scrollTop > 0);
});
