import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import * as i18n from '../../tools/check_i18n.mjs';
import { catalogueCases } from '../v2/fixtures/nx08/catalogue_cases.mjs';

const paired = "export const TEXT={title:{vi:'Tên',en:'Name'}};export const text=(lang,key)=>TEXT[key]?.[lang];";
const consumer = "import {text} from './shared/bridge.js';function draw(){const t=key=>text(lang,key);t('title');t('nx254_missing');}const html='<b data-i18n=\"nx254_html\"></b>';";
const corpus = () => ({
  'js/shared/catalogue.js': "export const TEXT={title:{vi:'Tên',en:'Name'},broken:{vi:'Thiếu'},slot:{vi:'{N}',en:'{K}'}};export const text=(lang,key)=>TEXT[key]?.[lang];",
  'js/shared/bridge.js': "import {text as lookup} from './catalogue.js';export const text=(lang,key)=>lookup(lang,key);",
  ...Object.fromEntries(Array.from({ length: 64 }, (_, i) => [`js/consumer_${i}.js`, consumer])),
});
const consumerFindings = file => [
  `${file}: TEXT.broken: missing language`,
  `${file}: TEXT.slot: mismatched placeholders`,
  `${file}: missing local key nx254_missing`,
  `${file}: missing key nx254_html`,
];
const bounded = (session, limit) => {
  const stats = session.stats();
  assert.deepEqual(Object.keys(stats).sort(), ['cacheHits', 'evictions', 'modelBuilds', 'retainedModels']);
  for (const value of Object.values(stats)) assert.ok(Number.isSafeInteger(value) && value >= 0);
  assert.ok(stats.retainedModels <= limit, 'retained lexical models must respect maxModels');
  return stats;
};

test('NX254 audit session capability and regression controls', { timeout: 120000 }, async t => {
  assert.equal(typeof i18n.createI18nAuditSession, 'function',
    'NX254_CAPABILITY: createI18nAuditSession must provide bounded lexical model reuse');

  await t.test('positive bounded integer capacity and default session', () => {
    for (const maxModels of [0, -1, 1.5, NaN, Infinity, '8', null, true, 1025, Number.MAX_SAFE_INTEGER]) {
      assert.throws(() => i18n.createI18nAuditSession({ maxModels }), RangeError);
    }
    for (const maxModels of [1, 8, 32, 1024]) {
      const session = i18n.createI18nAuditSession({ maxModels });
      try { assert.equal(bounded(session, maxModels).retainedModels, 0); }
      finally { session.close(); }
    }
    const session = i18n.createI18nAuditSession();
    try { assert.deepEqual(session.checkSource("t('title');"), []); }
    finally { session.close(); }
  });

  await t.test('cache identity includes normalized filename and exact source', () => {
    const session = i18n.createI18nAuditSession({ maxModels: 8 });
    const first = "t('nx254_first');", second = "t('nx254_second');";
    try {
      const alias = './js/part/../probe.js', file = 'js/probe.js';
      assert.deepEqual(session.checkSource(first, { file: alias }), [`${alias}: missing key nx254_first`]);
      assert.deepEqual(session.checkSource(first, { file }), [`${file}: missing key nx254_first`]);
      assert.equal(session.stats().modelBuilds, 1);
      assert.equal(session.stats().cacheHits, 1);
      assert.deepEqual(session.checkSource(second, { file }), [`${file}: missing key nx254_second`]);
      assert.equal(session.stats().modelBuilds, 2, 'changed source at the same path must rebuild');
      assert.deepEqual(session.checkSource(first, { file: 'js/other.js' }), ['js/other.js: missing key nx254_first']);
      assert.equal(session.stats().modelBuilds, 3, 'the same source at a different path has distinct bindings');
      assert.deepEqual(session.checkSource(first, { file }), [`${file}: missing key nx254_first`]);
      assert.equal(session.stats().modelBuilds, 3, 'both retained source revisions can be reused');
      bounded(session, 8);
    } finally { session.close(); }
  });

  await t.test('imported source changes and findings are recomputed on every call', () => {
    const file = 'js/view.js';
    const source = "import {text} from './text.js';const t=key=>text(lang,key);t('title');";
    const modules = { 'js/text.js': paired };
    const session = i18n.createI18nAuditSession({ modules, maxModels: 8 });
    try {
      assert.deepEqual(session.checkSource(source, { file }), []);
      modules['js/text.js'] = paired.replace("en:'Name'", "en:'{N}'");
      const expected = [`${file}: TEXT.title: mismatched placeholders`];
      assert.deepEqual(session.checkSource(source, { file }), expected);
      assert.deepEqual(session.checkSource(source, { file }), expected, 'checked bindings and findings are per call');
      assert.equal(session.stats().modelBuilds, 3);
      modules['js/text.js'] = paired;
      assert.deepEqual(session.checkSource(source, { file }), []);
      assert.equal(session.stats().modelBuilds, 3);
    } finally { session.close(); }
  });

  await t.test('two sessions own their models, resolution state and lifecycle', () => {
    const file = 'js/view.js', source = "import {text} from './text.js';const t=key=>text(lang,key);t('title');";
    const one = i18n.createI18nAuditSession({ modules: { 'js/text.js': paired } });
    const two = i18n.createI18nAuditSession({ modules: { 'js/text.js': paired.replace(",en:'Name'", '') } });
    try {
      assert.deepEqual(one.checkSource(source, { file }), []);
      assert.deepEqual(two.checkSource(source, { file }), [`${file}: TEXT.title: missing language`, `${file}: missing local key title`]);
      assert.equal(one.stats().modelBuilds, 2);
      assert.equal(two.stats().modelBuilds, 2, 'independent sessions must build their own lexical models');
      const snapshot = one.stats();
      snapshot.modelBuilds = -1;
      assert.equal(one.stats().modelBuilds, 2, 'stats must return a detached snapshot');
      one.close();
      one.close();
      assert.equal(one.stats().retainedModels, 0);
      assert.equal(one.stats().modelBuilds, 2);
      assert.throws(() => one.checkSource(source, { file }), /closed/i);
      assert.equal(two.checkSource(source, { file }).length, 2);
      const fresh = i18n.createI18nAuditSession({ modules: { 'js/text.js': paired } });
      try {
        assert.deepEqual(fresh.checkSource(source, { file }), []);
        assert.equal(fresh.stats().modelBuilds, 2, 'closing a session cannot leave a module cache behind');
      } finally { fresh.close(); }
    } finally { one.close(); two.close(); }
    assert.equal(two.stats().retainedModels, 0);
  });

  await t.test('LRU capacity eight evicts old entries and rebuilds them', () => {
    const session = i18n.createI18nAuditSession({ maxModels: 8 });
    const source = "t('nx254_eviction');";
    const check = i => {
      const file = `js/eviction_${i}.js`;
      assert.deepEqual(session.checkSource(source, { file }), [`${file}: missing key nx254_eviction`]);
      return bounded(session, 8);
    };
    try {
      for (let i = 0; i < 8; i++) check(i);
      assert.equal(check(0).modelBuilds, 8, 'a hit refreshes LRU recency');
      assert.equal(check(8).evictions, 1);
      assert.equal(check(0).modelBuilds, 9, 'the recently used model survives eviction');
      assert.equal(check(1).modelBuilds, 10, 'the least recently used model must rebuild');
      for (let i = 9; i < 16; i++) check(i);
      assert.equal(session.stats().retainedModels, 8);
      assert.ok(session.stats().evictions >= 9);
    } finally { session.close(); }
    assert.equal(session.stats().retainedModels, 0);
  });

  await t.test('64 consumers preserve ordered diagnostics with strictly fewer model builds', t => {
    const modules = corpus(), session = i18n.createI18nAuditSession({ modules, maxModels: 8 });
    let isolatedBuilds = 0;
    const sharedFindings = [], standaloneFindings = [];
    try {
      for (let i = 0; i < 64; i++) {
        const file = `js/consumer_${i}.js`, source = modules[file];
        const findings = session.checkSource(source, { file });
        assert.deepEqual(findings, consumerFindings(file));
        sharedFindings.push(...findings);
        standaloneFindings.push(...i18n.checkSource(source, { file, modules }));
        bounded(session, 8);
        const isolated = i18n.createI18nAuditSession({ modules, maxModels: 8 });
        try {
          assert.deepEqual(isolated.checkSource(source, { file }), findings);
          isolatedBuilds += bounded(isolated, 8).modelBuilds;
        } finally { isolated.close(); }
      }
      assert.deepEqual(sharedFindings, standaloneFindings, 'findings and diagnostic order must match isolated checkSource');
      const shared = bounded(session, 8);
      assert.ok(shared.cacheHits > 0);
      assert.ok(shared.evictions > 0);
      assert.ok(shared.modelBuilds < isolatedBuilds, 'session reuse must build fewer models than independent sessions');
      t.diagnostic(JSON.stringify({ consumers: 64, findings: sharedFindings.length, shared, isolatedBuilds }));
    } finally { session.close(); }
  });

  await t.test('alias and import cycles terminate and fail closed with eviction', () => {
    const cases = [
      { 'js/a.js': "import {lookup as text} from './b.js';", 'js/b.js': "import {text as lookup} from './a.js';" },
      { 'js/a.js': "import {lookup as loop} from './b.js';export const text=(lang,key)=>loop(lang,key);", 'js/b.js': "import {text as loop} from './a.js';export const lookup=(lang,key)=>loop(lang,key);" },
    ];
    const file = 'js/view.js', source = "import {text} from './a.js';const t=key=>text(lang,key);t('title');";
    for (const modules of cases) {
      const session = i18n.createI18nAuditSession({ modules, maxModels: 1 });
      try {
        const expected = [`${file}: unresolved local binding t: title`];
        assert.deepEqual(i18n.checkSource(source, { file, modules }), expected);
        for (let i = 0; i < 3; i++) assert.deepEqual(session.checkSource(source, { file }), expected);
        assert.ok(bounded(session, 1).evictions > 0);
      } finally { session.close(); }
    }
  });

  await t.test('evicted owner bindings retain identity through imported callers and reordered modules', () => {
    const file = 'js/render.js', source = "export function render(t){t('title');t('nx254_injected');}";
    const modules = {
      'js/i18n.js': fs.readFileSync(new URL('../../js/i18n.js', import.meta.url), 'utf8'),
      [file]: source,
      'js/relay.js': "import {t as translate} from './i18n.js';",
      ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`js/caller_${i}.js`, "import {render as draw} from './render.js';import {translate as t} from './relay.js';draw(t);"])),
    };
    for (const entries of [Object.entries(modules), Object.entries(modules).reverse()]) {
      const ordered = Object.fromEntries(entries);
      const expected = [`${file}: missing key nx254_injected`];
      assert.deepEqual(i18n.checkSource(source, { file, modules: ordered }), expected);
      for (const maxModels of [1, 8]) {
        const session = i18n.createI18nAuditSession({ modules: ordered, maxModels });
        try {
          assert.deepEqual(session.checkSource(source, { file }), expected);
          assert.deepEqual(session.checkSource(source, { file }), expected);
          assert.ok(bounded(session, maxModels).evictions > 0);
          ordered['js/caller_11.js'] = ordered['js/caller_11.js'].replace('draw(t)', 'draw(unknown)');
          assert.deepEqual(session.checkSource(source, { file }), [
            `${file}: unresolved local binding t: title`, `${file}: unresolved local binding t: nx254_injected`,
          ], 'mutable caller resolution must never survive into the next check');
          ordered['js/caller_11.js'] = modules['js/caller_11.js'];
          assert.deepEqual(session.checkSource(source, { file }), expected);
        } finally { session.close(); }
      }
    }
  });

  await t.test('separate inline scripts and changed HTML sources do not borrow lexical models', () => {
    const file = 'fixture.html';
    const source = "<script>t('nx254_first');</script><script>t('nx254_second');</script>";
    const session = i18n.createI18nAuditSession({ maxModels: 1 });
    try {
      const legacy = [`${file}: missing key nx254_first`];
      assert.deepEqual(i18n.checkSource(source, { file }), legacy, 'standalone diagnostics retain existing inline-script behavior');
      assert.deepEqual(i18n.audit({ sources: { [file]: source } }), legacy, 'audit diagnostics retain existing inline-script behavior');
      assert.deepEqual(session.checkSource(source, { file }), [
        `${file}: missing key nx254_first`, `${file}: missing key nx254_second`,
      ]);
      assert.deepEqual(session.checkSource("<div data-i18n='nx254_html'>\uFFFD</div><script>t('nx254_third');</script>", { file }), [
        `${file}: damaged Unicode`, `${file}: missing key nx254_html`, `${file}: missing key nx254_third`,
      ]);
      bounded(session, 1);
    } finally { session.close(); }
  });

  await t.test('invalid source errors are not cached and a later valid call recovers', () => {
    const session = i18n.createI18nAuditSession(), file = 'js/broken.js';
    try {
      for (let i = 0; i < 2; i++) assert.throws(() => session.checkSource(null, { file }), TypeError);
      assert.equal(session.stats().retainedModels, 0);
      assert.equal(session.stats().modelBuilds, 0);
      assert.deepEqual(session.checkSource("t('nx254_recovered');", { file }), [`${file}: missing key nx254_recovered`]);
      assert.equal(session.stats().modelBuilds, 1);
    } finally { session.close(); }
  });

  await t.test('legacy catalogue mutations remain rejected and audit sessions stay independent', () => {
    const results = catalogueCases();
    assert.ok(results.length > 40);
    for (const name of ['missing EN', 'empty label', 'damaged label', 'placeholder mismatch', 'unknown local key']) {
      assert.ok(results.find(row => row.name === name)?.errors.length, name);
    }
    const sources = { 'js/view.js': "const TEXT={title:{vi:'Tên'}};const t=key=>TEXT[key]?.[lang];t('title');" };
    const expected = ['js/view.js: TEXT.title: missing language', 'js/view.js: missing local key title'];
    assert.deepEqual(i18n.audit({ sources }), expected);
    sources['js/view.js'] = "const TEXT={title:{vi:'Tên',en:'Name'}};const t=key=>TEXT[key]?.[lang];t('title');";
    assert.deepEqual(i18n.audit({ sources }), []);
    assert.deepEqual(i18n.audit({ sources }), []);
    assert.throws(() => i18n.audit({ sources: { 'js/broken.js': null } }), TypeError);
    assert.deepEqual(i18n.audit({ sources }), []);
  });
});
