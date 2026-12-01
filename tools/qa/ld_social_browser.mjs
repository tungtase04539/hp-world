import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { PW_URL } from './pw.mjs';

const { chromium } = await import(PW_URL);
const out = process.env.LD_SOCIAL_OUT || 'C:/Users/Admin/hp-world-work/phaseD/ld/evidence-social';
fs.mkdirSync(out, { recursive: true });
const port = Number(process.env.LD_SOCIAL_PORT || 9960);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const results = [];
try {
  for (const [label, viewport, scale] of [['desktop', { width: 1280, height: 720 }, 1], ['mobile-large', { width: 390, height: 844 }, 1.5]]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route('**/ld-social-empty', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="vi"><meta charset="utf-8"><link rel="icon" href="data:,"><title>LD Social QA</title></html>' }));
    await page.goto(`http://127.0.0.1:${port}/ld-social-empty`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(async textScale => {
      window.__hp = { tier: 'UI fixture only', gpu: 'software Chrome; no performance measurement' };
      const id = '11111111-1111-4111-8111-111111111111';
      const state = window.__social = { revision: 1, party: null, invites: [{ id: 'invite-1', display_name: 'Bạn A' }], blocked: [], prefs: { showOnline: true, showArea: false, teaInvites: true } };
      const data = {
        settings: { value: { keys: {}, cameraSensitivity: 1, textScale, colorVision: 'normal' } },
        announcement: [], faq: [], known_issue: [], mail: [],
        'party/chat': [], 'profile/me': { id }, ['profile/' + id]: { name: 'Lan', stamps: [] }, photos: [],
      };
      const net = {
        online: true,
        platform: async (path, method) => {
          if (path === 'whats_new') return { ok: true, data: [{ id: 'update-a', revision: state.revision, vi: 'Tin bản thử', en: 'Test update' }] };
          if (path === 'party') return state.failParty ? { ok: false, error: 'forbidden' } : { ok: true, data: state.party };
          if (path === 'party/invites') return { ok: true, data: state.invites };
          if (path === 'party/accept' && method === 'POST') { state.party = { id: 'party-a', members: [{ display_name: 'Lan' }, { display_name: 'Bạn A' }] }; state.invites = []; return { ok: true, data: {} }; }
          if (path === 'party/leave' && method === 'POST') { state.party = null; return { ok: true, data: {} }; }
          if (path === 'party/invite') return { ok: true, data: {} };
          return { ok: true, data: data[path] ?? [] };
        },
        social: { http: {
          friends: async () => state.failFriends ? { ok: false, error: 'forbidden' } : { ok: true, friends: [{ fno: 7, displayName: 'Bạn A' }], prefs: state.prefs },
          block: async fno => { state.blocked.push(fno); return { ok: true }; },
          setPrefs: async prefs => { Object.assign(state.prefs, prefs); return { ok: true }; },
        } },
      };
      state.net = net;
      window.setInterval = fn => { window.__poll = fn; return 1; };
      const { init } = await import('/js/ui/platform.js');
      init({ net, cam: {}, renderer: { domElement: document.createElement('canvas') }, releaseKeys() {} });
    }, scale);
    await page.waitForFunction(() => document.querySelector('.pc-platform-launch')?.dataset.unread === '1');
    await page.evaluate(() => { const field = document.createElement('input'); field.id = 'trade-input'; document.body.append(field); field.focus(); });
    await page.evaluate(() => window.__poll());
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'trade-input');
    assert.equal(await page.locator('.pc-platform-dialog').evaluate(el => el.open), false);
    await page.locator('.pc-platform-launch').click();
    await page.getByRole('button', { name: /Nhóm/ }).first().click();
    await page.getByRole('button', { name: 'Nhận lời' }).click();
    await page.getByText('Lan', { exact: true }).first().waitFor();
    await page.getByRole('button', { name: 'Chặn' }).click();
    assert.deepEqual(await page.evaluate(() => window.__social.blocked), [7]);
    await page.getByRole('button', { name: 'Rời nhóm' }).click();
    assert.equal(await page.evaluate(() => window.__social.party), null);
    await page.evaluate(() => { window.__social.failParty = true; window.__poll(); });
    await page.waitForFunction(() => document.querySelector('.pc-platform-party')?.hidden === true);
    await page.locator('dialog .pc-platform-actions').first().getByRole('button', { name: 'Nhóm' }).click();
    await page.getByText('forbidden', { exact: true }).waitFor();
    await page.evaluate(() => { window.__social.failParty = false; window.__social.failFriends = true; });
    await page.locator('dialog .pc-platform-actions').first().getByRole('button', { name: 'Nhóm' }).click();
    await page.getByText('Không tải được bạn bè:', { exact: false }).waitFor();
    await page.evaluate(() => { window.__social.failFriends = false; window.__social.net.online = false; window.__poll(); });
    assert.equal(await page.locator('.pc-platform-party').evaluate(el => el.hidden), true);
    await page.evaluate(() => { window.__social.net.online = true; });
    await page.locator('dialog .pc-platform-actions').first().getByRole('button', { name: /Tin mới/ }).click();
    await page.getByText('Tin bản thử').waitFor();
    assert.equal(await page.locator('.pc-platform-launch').getAttribute('data-unread'), '');
    await page.evaluate(() => { window.__social.revision = 2; window.__poll(); });
    await page.waitForFunction(() => document.querySelector('.pc-platform-launch')?.dataset.unread === '1');
    assert.equal(await page.locator('.pc-platform-dialog').evaluate(el => el.open), true);
    await page.locator('dialog .pc-platform-actions').first().getByRole('button', { name: /Tin mới/ }).click();
    await page.waitForFunction(() => document.querySelector('.pc-platform-launch')?.dataset.unread === '');
    await page.screenshot({ path: path.join(out, `${label}-vi.png`) });
    await page.evaluate(async () => (await import('/js/i18n.js')).setLang('en'));
    await page.getByText('Test update').waitFor();
    await page.screenshot({ path: path.join(out, `${label}-en.png`) });
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await page.evaluate(() => localStorage.getItem('hp3d.platform.news.update-a.1')), '1');
    assert.equal(await page.evaluate(() => localStorage.getItem('hp3d.platform.news.update-a.2')), '1');
    await page.evaluate(async () => {
      window.setInterval = () => 1;
      const net = { online: true, platform: async path => ({ ok: true, data: path === 'whats_new' ? [{ id: 'update-a', revision: 2, vi: 'Tin bản thử', en: 'Test update' }] : path === 'settings' ? { value: { textScale: 1, keys: {} } } : path === 'party' ? null : [] }) };
      (await import('/js/ui/platform.js')).init({ net, cam: {}, releaseKeys() {} });
    });
    await page.waitForFunction(() => document.querySelector('.pc-platform-launch')?.dataset.unread === '');
    assert.equal(await page.locator('.pc-platform-dialog').evaluate(el => el.open), false);
    assert.deepEqual(errors, []);
    results.push({ label, passed: true, tier: 'UI fixture only', gpu: 'software Chrome', errors });
    await context.close();
  }
  // Deferred responses reproduce the two races from REVIEW_LD-SOCIAL.
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.route('**/ld-social-empty', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="vi"><meta charset="utf-8"></html>' }));
    await page.goto(`http://127.0.0.1:${port}/ld-social-empty`);
    await page.evaluate(async () => {
      const state = window.__race = { holds: [], newsHold: false };
      const net = state.net = {
        online: true,
        platform: async path => {
          if (path === 'settings') return { ok: true, data: { value: { keys: {}, textScale: 1 } } };
          if (path === 'party' && state.holdParty) return new Promise(resolve => state.holds.push(resolve));
          if (path === 'party') return { ok: true, data: null };
          if (path === 'party/invites') return { ok: true, data: [] };
          if (path === 'whats_new' && state.newsHold) return new Promise(resolve => { state.newsResolve = resolve; });
          if (path === 'whats_new') return { ok: true, data: [{ id: 'race-news', revision: 1, vi: 'Race news', en: 'Race news' }] };
          return { ok: true, data: [] };
        },
      };
      window.setInterval = fn => { window.__poll = fn; return 1; };
      (await import('/js/ui/platform.js')).init({ net, cam: {}, releaseKeys() {} });
    });
    await page.waitForFunction(() => document.querySelector('.pc-platform-launch')?.dataset.unread === '1');
    const nav = page.locator('dialog .pc-platform-actions').first();
    await page.locator('.pc-platform-launch').click();
    await page.evaluate(() => { window.__race.newsHold = true; });
    await nav.locator('button').nth(3).click();
    await page.waitForFunction(() => !!window.__race.newsResolve);
    await nav.locator('button').nth(1).click();
    await page.evaluate(() => window.__race.newsResolve({ ok: true, data: [{ id: 'race-news', revision: 1, vi: 'Race news', en: 'Race news' }] }));
    assert.equal(await page.evaluate(() => localStorage.getItem('hp3d.platform.news.race-news.1')), null);
    assert.equal(await page.locator('.pc-platform-launch').getAttribute('data-unread'), '1');
    assert.equal(await page.getByText('Race news').count(), 0);
    await page.evaluate(() => { window.__race.newsResolve = null; });
    await nav.locator('button').nth(3).click();
    await page.waitForFunction(() => !!window.__race.newsResolve);
    await page.locator('dialog button').last().click();
    await page.evaluate(() => window.__race.newsResolve({ ok: true, data: [{ id: 'race-news', revision: 1, vi: 'Race news', en: 'Race news' }] }));
    assert.equal(await page.evaluate(() => localStorage.getItem('hp3d.platform.news.race-news.1')), null);
    assert.equal(await page.locator('.pc-platform-launch').getAttribute('data-unread'), '1');
    await page.evaluate(() => { window.__race.newsHold = false; window.__race.holdParty = true; window.__poll(); });
    await page.waitForFunction(() => window.__race.holds.length === 1);
    await page.evaluate(() => { window.__race.net.online = false; window.__poll(); });
    assert.equal(await page.locator('.pc-platform-party').evaluate(el => el.hidden), true);
    await page.evaluate(() => window.__race.holds.shift()({ ok: true, data: { members: [{ display_name: 'Stale member' }] } }));
    await page.waitForTimeout(0);
    assert.equal(await page.locator('.pc-platform-party').evaluate(el => el.hidden), true);
    assert.equal(await page.getByText('Stale member').count(), 0);
    await context.close();
    results.push({ label: 'deferred-news-and-party', passed: true });
  }
} finally { await browser.close(); }
fs.writeFileSync(path.join(out, 'browser.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results));
