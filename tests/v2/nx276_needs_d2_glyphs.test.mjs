import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createServer } from 'node:http';
import { PW_URL } from '../../tools/qa/pw.mjs';
import { loadTables } from './harness.mjs';

const repo = new URL('../../', import.meta.url);
const fixture = '/tests/v2/fixtures/nx276/';
const tables = loadTables(undefined, ['needs']);
const svgNS = 'http://www.w3.org/2000/svg', htmlNS = 'http://www.w3.org/1999/xhtml';
const neutral = { moveMul: 1, canRun: true, heavyTaskMul: 1 };
const empty = { moveMul: .9, canRun: false, heavyTaskMul: .9 };

function assertGlyphs(state, origin, labels = ['Bụng no', 'Sức']) {
  assert.equal(state.uses.length, 2, 'the actual HUD must install exactly two approved D2 use nodes');
  assert.deepEqual(state.uses, ['d2-need-bung-no', 'd2-need-suc'].map(symbol => ({
    href: `#${symbol}`, namespace: svgNS,
  })));
  assert.equal(state.forbidden, 0, 'glyphs contain no copied paths, images or SVG text');
  assert.deepEqual(state.groups.map(group => group.label), labels);
  assert.deepEqual(state.groups.map(group => group.ringLabel), labels);
  for (const group of state.groups) {
    assert.equal(group.sameDocument, true, 'all nodes belong to the injected browser Document');
    assert.equal(group.labelNamespace, htmlNS); assert.equal(group.valueNamespace, htmlNS);
    assert.equal(group.value, group.now); assert.equal(group.min, String(tables.needs.min));
    assert.equal(group.max, String(tables.needs.max));
    assert.deepEqual(group.svg, { namespace: svgNS, hidden: 'true', focusable: 'false',
      viewBox: '0 0 24 24', width: '18', height: '18', tabIndex: null, children: ['use'],
      color: group.svg.groupColor, groupColor: group.svg.groupColor });
  }
}

test('NX276: approved D2 needs glyphs in the actual browser DOM preserve HUD contracts', { timeout: 120000 }, async t => {
  const requests = [], errors = [];
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    requests.push(pathname);
    if (!(pathname.startsWith('/js/') || pathname.startsWith('/css/v2/') ||
      pathname.startsWith(fixture) || pathname === '/assets/v2/d2-icons.svg') || pathname.includes('..')) {
      response.writeHead(404).end(); return;
    }
    try {
      const body = await fs.readFile(new URL('.' + pathname, repo));
      const ext = pathname.split('.').at(-1);
      response.setHeader('Content-Type', ({ html: 'text/html', mjs: 'text/javascript', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml' })[ext] ?? 'application/octet-stream');
      response.end(body);
    } catch (error) { errors.push(`${pathname}: ${error.code}`); response.writeHead(404).end(); }
  });
  let browser;
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const origin = `http://127.0.0.1:${server.address().port}`;
    const { chromium } = await import(PW_URL);
    // CPU structure/geometry only. A single Chromium is always closed in finally.
    browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined,
      args: ['--disable-gpu', '--disable-dev-shm-usage'] });
    const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
    page.setDefaultTimeout(15000);
    await page.goto(origin + fixture + 'document.html');
    await page.evaluate(async ({ fixture, tables }) => {
      globalThis.fixture = await import(fixture + 'hud.mjs');
      globalThis.rig = await globalThis.fixture.createRig(tables);
    }, { fixture, tables });
    const reset = async () => page.evaluate(async tables => {
      rig.dispose(); globalThis.rig = await globalThis.fixture.createRig(tables);
    }, tables);

    await t.test('two exact sprite references are decorative, with original labelled HTML rings and fitting geometry', async () => {
      const state = await page.evaluate(async () => {
        const { hud } = rig.mount(); await rig.ready(); return fixture.snapshot(hud);
      });
      assertGlyphs(state, origin);
      await page.waitForFunction(() => !!rig.doc.getElementById('d2-need-suc'));
      assert.equal(await page.evaluate(() => rig.doc.querySelectorAll('svg[data-d2-source]').length), 1);
      assert.equal(requests.filter(p => p === '/assets/v2/d2-icons.svg').length, 1);
      assert.deepEqual(state.groups.map(group => group.value), [String(tables.needs.max), String(tables.needs.max)]);
      for (const { geometry: g } of state.groups) {
        for (const rect of [g.ring, g.value, g.label, g.icon]) {
          assert.ok(rect.width > 0 && rect.height > 0);
          assert.ok(rect.x >= g.group.x && rect.x + rect.width <= g.group.x + g.group.width + .01);
          assert.ok(rect.y >= g.group.y && rect.y + rect.height <= g.group.y + g.group.height + .01);
        }
        const separate = (a, b) => a.y + a.height <= b.y + .01 || b.y + b.height <= a.y + .01 ||
          a.x + a.width <= b.x + .01 || b.x + b.width <= a.x + .01;
        assert.ok(separate(g.icon, g.value)); assert.ok(separate(g.icon, g.label));
      }
    });

    await t.test('English labels, low-state text and per-viewer hidden storage survive remounts', async () => {
      await reset();
      const result = await page.evaluate(async () => {
        rig.backing.set('hp.v2.needs.hidden:a', 'hidden');
        const a = rig.mount({ viewerId: 'a', language: 'en' }); a.hud.update({ bungNo: 0, suc: 10 });
        const hidden = fixture.snapshot(a.hud), effects = fixture.needsEffects();
        a.hud.element.querySelector('button').click();
        const shown = fixture.snapshot(a.hud); a.hud.dispose();
        const restored = rig.mount({ viewerId: 'a', language: 'en' });
        const other = rig.mount({ viewerId: 'b' }); await rig.ready();
        return { hidden, shown, restored: fixture.snapshot(restored.hud), other: fixture.snapshot(other.hud),
          effects, stored: rig.backing.get('hp.v2.needs.hidden:a') };
      });
      for (const state of [result.hidden, result.shown, result.restored]) assertGlyphs(state, origin, ['Fullness', 'Energy']);
      assertGlyphs(result.other, origin);
      assert.equal(result.hidden.hidden, true); assert.equal(result.hidden.toggle.pressed, 'true');
      assert.deepEqual(result.hidden.groups.map(group => group.status), ['Low', 'Low']);
      assert.deepEqual(result.hidden.groups.map(group => group.valueText), ['0 / 100, Low', '10 / 100, Low']);
      assert.deepEqual(result.effects, empty); assert.equal(result.shown.hidden, false);
      assert.equal(result.restored.hidden, false); assert.equal(result.other.hidden, false); assert.equal(result.stored, 'visible');
    });

    await t.test('disabled mount performs zero DOM, namespace, table, storage, subscription or asset work', async () => {
      await reset();
      const before = requests.length;
      const result = await page.evaluate(() => {
        let calls = 0;
        const forbidden = () => { calls++; throw Error('disabled dependency accessed'); };
        const port = new Proxy({}, { get: forbidden });
        const originalFetch = globalThis.fetch, OriginalURL = globalThis.URL;
        let hud;
        try {
          globalThis.fetch = forbidden; globalThis.URL = forbidden;
          hud = fixture.mountNeedsHud({ enabled: false, document: port, window: port, tables: port,
            storage: port, solo: port, subscribeStats: forbidden });
        } finally { globalThis.fetch = originalFetch; globalThis.URL = OriginalURL; }
        return { calls, disabled: hud === null, dom: rig.doc.body.children.length,
          links: rig.doc.head.querySelectorAll('link').length, effects: fixture.needsEffects() };
      });
      assert.deepEqual(result, { calls: 0, disabled: true, dom: 0, links: 0, effects: neutral });
      assert.equal(requests.length, before);
    });

    await t.test('masked STATS and real solo refresh retain values, effects and event deduplication', async () => {
      await reset();
      const result = await page.evaluate(async () => {
        const solo = rig.solo(), entry = rig.mount({ solo });
        const { S2C, STAT } = fixture;
        entry.receive({ op: S2C.STATS, mask: 1 << STAT.HUNGER, v: [10, 0, Number.NaN] });
        const hunger = fixture.snapshot(entry.hud);
        entry.receive({ op: S2C.STATS, mask: 1 << STAT.STAMINA, v: [Number.NaN, 0, 20] });
        const masked = fixture.snapshot(entry.hud), count = rig.events.length;
        entry.receive({ op: S2C.STATS, mask: 1 << STAT.MONEY, v: [0, 0, 0] });
        entry.hud.update({ bungNo: 11, suc: 21 });
        const deduplicated = rig.events.length === count;
        solo.advance(20000); entry.hud.refresh(); await rig.ready();
        const refreshed = fixture.snapshot(entry.hud), effects = fixture.needsEffects();
        entry.hud.dispose(); const reads = solo.reads; entry.hud.refresh();
        return { hunger, masked, deduplicated, refreshed, effects, events: rig.events, noDisposedRead: solo.reads === reads, off: entry.off };
      });
      for (const state of [result.hunger, result.masked, result.refreshed]) assertGlyphs(state, origin);
      assert.deepEqual(result.hunger.groups.map(group => group.value), ['10', '100']);
      assert.deepEqual(result.masked.groups.map(group => group.value), ['10', '20']);
      assert.deepEqual(result.refreshed.groups.map(group => group.value), ['0', '0']);
      assert.deepEqual(result.effects, empty); assert.equal(result.deduplicated, true);
      assert.ok(result.events.every(event => event.type === 'hp-v2-needs'));
      assert.equal(result.noDisposedRead, true); assert.equal(result.off, 1);
    });

    await t.test('two mounts keep separate glyphs and CSS; stale callbacks never reclaim effects; disposal removes each mount', async () => {
      await reset();
      const result = await page.evaluate(async () => {
        const solo = rig.solo(), a = rig.mount({ viewerId: 'a', solo }), b = rig.mount({ viewerId: 'b' });
        b.hud.update({ bungNo: 0, suc: 0 });
        const before = JSON.stringify(rig.events), bEffects = fixture.needsEffects();
        const aUses = [...a.hud.element.querySelectorAll('use')], bUses = [...b.hud.element.querySelectorAll('use')];
        const separate = aUses.length === 2 && bUses.length === 2 && aUses.every(node => !bUses.includes(node));
        a.hud.update({ bungNo: 80, suc: 90 });
        a.receive({ op: fixture.S2C.STATS, mask: 1 << fixture.STAT.HUNGER, v: [25, 0, Number.NaN] });
        solo.advance(60); a.hud.refresh(); a.hud.setHidden(true);
        await rig.ready();
        const aState = fixture.snapshot(a.hud), bState = fixture.snapshot(b.hud);
        const staleSilent = JSON.stringify(rig.events) === before && JSON.stringify(fixture.needsEffects()) === JSON.stringify(bEffects);
        const button = a.hud.element.querySelector('button'), writes = rig.storage.writes;
        a.hud.dispose(); a.hud.dispose(); button.click();
        const afterA = { dom: rig.doc.querySelectorAll('.v2-needs').length, uses: rig.doc.querySelectorAll('use').length,
          links: rig.doc.head.querySelectorAll('link').length, removed: !a.hud.element.isConnected && aUses.every(node => !node.isConnected),
          effects: fixture.needsEffects(), listenerRemoved: writes === rig.storage.writes, off: a.off };
        b.hud.dispose(); b.hud.dispose(); a.hud.update({ bungNo: 0, suc: 0 });
        a.receive({ op: fixture.S2C.STATS, mask: 5, v: [0, 0, 0] });
        return { separate, staleSilent, aState, bState, afterA,
          afterB: { dom: rig.doc.body.querySelectorAll(':scope > :not(svg[data-d2-source])').length, links: rig.doc.head.querySelectorAll('link').length,
            uses: rig.doc.querySelectorAll('use').length, off: b.off, effects: fixture.needsEffects() } };
      });
      assertGlyphs(result.aState, origin); assertGlyphs(result.bState, origin);
      assert.equal(result.aState.hidden, true); assert.equal(result.bState.hidden, false);
      assert.equal(result.separate, true); assert.equal(result.staleSilent, true);
      assert.deepEqual(result.afterA, { dom: 1, uses: 2, links: 1, removed: true, effects: empty, listenerRemoved: true, off: 1 });
      assert.deepEqual(result.afterB, { dom: 0, links: 0, uses: 0, off: 1, effects: neutral });
      const reverse = await page.evaluate(() => {
        const a = rig.mount(), b = rig.mount(); b.hud.dispose();
        a.hud.update({ bungNo: 0, suc: 0 }); a.hud.refresh();
        const effects = fixture.needsEffects(); a.hud.dispose(); return effects;
      });
      assert.deepEqual(reverse, neutral, 'older live mounts cannot reclaim a vacant effects slot');
    });

    await t.test('a minimal injected document without namespace creation retains HTML-only rendering', async () => {
      await reset();
      const result = await page.evaluate(() => {
        const doc = rig.doc;
        const entry = rig.mount({ document: { createElement: doc.createElement.bind(doc), head: doc.head, body: doc.body } });
        const state = fixture.snapshot(entry.hud); entry.hud.dispose(); return state;
      });
      assert.equal(result.uses.length, 0); assert.deepEqual(result.groups.map(group => group.svg), [null, null]);
      assert.deepEqual(result.groups.map(group => group.ringLabel), ['Bụng no', 'Sức']);
      assert.deepEqual(result.groups.map(group => group.value), ['100', '100']);
    });
    assert.deepEqual(errors, [], 'fixture resources resolve without missing imports or assets');
    await page.evaluate(() => rig.dispose());
  } finally {
    if (browser) await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});
