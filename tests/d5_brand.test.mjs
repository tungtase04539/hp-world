import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogueCases} from './v2/fixtures/nx08/catalogue_cases.mjs';
import { audit, checkPair } from '../tools/check_i18n.mjs';
import { ageBandFromYear, withdrawAnalytics, detailedConsent, CONSENT_KEY } from '../js/demo.js';
import { COPY, DEMO_REWARD, POLICY_VERSION } from '../js/demo_content.js';
import { compileRules, checkContent, releaseText } from '../tools/build_pages.mjs';

test('all shipped VI/EN keys and text are complete and intact', () => assert.deepEqual(audit(), []));
test('checker detects missing, empty, damaged text and mismatched slots', () => {
  assert.equal(checkPair({ a: 'xin' }, {}).length, 1);
  assert.equal(checkPair({ a: '' }, { a: 'Hi' }).length, 1);
  assert.equal(checkPair({ a: 'Ph? C?ng' }, { a: 'Port Town' }).length, 1);
  assert.equal(checkPair({ a: '{NAME}' }, { a: '{USER}' }).length, 1);
  assert.deepEqual(checkPair({ a: 'Bạn có muốn chơi?' }, { a: 'Play?' }), []);
});
test('scanner resolves paired local catalogues lexically and rejects mutations',()=>{catalogueCases();});
test('birth year gate is conservative when birthday is unknown; sends existing protocol bands', () => {
  const now = new Date('2026-10-24T00:00:00Z');
  assert.equal(ageBandFromYear('2011', now), null);
  assert.equal(ageBandFromYear('2010', now), null);
  assert.equal(ageBandFromYear('2009', now), '16-17');
  assert.equal(ageBandFromYear('2007', now), '18+');
  for (const bad of ['', 'abcd', '1800', '2027', '2000.5']) assert.equal(ageBandFromYear(bad, now), null);
});
test('separate analytics consent defaults off and can be withdrawn', () => {
  let value = null;
  globalThis.localStorage = { getItem: () => value, setItem: (k, v) => { assert.equal(k, CONSENT_KEY); value = v; } };
  assert.equal(detailedConsent(), false);
  value = JSON.stringify({ version: POLICY_VERSION, necessary: true, analytics: true });
  assert.equal(detailedConsent(), true); withdrawAnalytics(); assert.equal(detailedConsent(), false);
  assert.equal(JSON.parse(value).necessary, true);
  delete globalThis.localStorage;
});
test('brand and legal/demo distribution contract', () => {
  const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
  assert.equal(manifest.short_name, 'Phố Cảng');
  // OG1 owner decision: the seasonal share title starts with Tri ân; the tab title is unchanged.
  assert.match(fs.readFileSync('index.html', 'utf8'), /og:title" content="Tri ân thầy cô 20\/11 — về thăm Trường THPT Ngô Quyền \| Phố Cảng"/);
  assert.match(fs.readFileSync('index.html', 'utf8'), /name="robots" content="noindex,nofollow"/);
  assert.equal(DEMO_REWARD.permanent, true); assert.equal(DEMO_REWARD.grantPhase, 'economy');
  for (const l of ['vi', 'en']) for (const key of ['termsBody', 'privacyBody', 'aboutBody']) assert.ok(COPY[l][key].length);
  const pages = JSON.parse(fs.readFileSync('tools/pages_manifest.json', 'utf8'));
  for (const name of ['terms.html', 'privacy.html', 'download.html']) assert.ok(pages.include.some(x => x.glob === name));
});
test('new demo and legal text passes the shipped-content guard after release stripping', () => {
  const rules = compileRules(JSON.parse(fs.readFileSync('tools/pages_manifest.json', 'utf8')));
  for (const file of ['js/demo.js', 'js/demo_content.js', 'index.html', 'privacy.html', 'terms.html', 'download.html']) {
    const source = fs.readFileSync(file, 'utf8');
    assert.deepEqual(checkContent(file, releaseText(file, source).check, rules, source).errors, [], file);
  }
});
