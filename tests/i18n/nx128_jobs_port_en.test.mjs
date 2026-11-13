import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';

// The production mount uses vendored three through the same loader as the net tests.
// Register before dynamically importing it so this file also runs without --import.
register(new URL('../net/loader.mjs', import.meta.url), import.meta.url);
const { mountStevedore } = await import('../../js/jobs4/port/stevedore.js');
const { stevedorePlugin } = await import('../../js/shared/v2/jobs/port/stevedore.js');
const { PORT_DESIGN } = await import('../../js/shared/v2/jobs/port/design.js');
const { renderJobOffers } = await import('../../js/jobs4/board.js');
const pairs = JSON.parse(fs.readFileSync(new URL('./fixtures/nx128_port/pairs.json', import.meta.url), 'utf8'));
const json = JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs_port.json', import.meta.url), 'utf8'));
const jobsTable = JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs.json', import.meta.url), 'utf8'));
const at = (value, pointer) => pointer.slice(1).split('/').reduce((v, k) => v?.[k.replace(/~1/g, '/').replace(/~0/g, '~')], value);
const props = new Map(pairs.filter(p => p.pointer.startsWith('/props/props/')).map(p => [p.pointer.split('/').at(-1), p]));

test('port JSON and imported PORT_DESIGN agree and enumerate exactly 72 expected pairs', () => {
  assert.deepEqual(PORT_DESIGN, json);
  assert.equal(pairs.length, 72);
  assert.equal(new Set(pairs.map(p => p.pointer)).size, 72);
});
for (const pair of pairs) {
  test(`port English pair ${pair.pointer}`, () => {
    const row = at(json, pair.pointer);
    assert.equal(row?.vi, pair.vi, `${pair.pointer}: Vietnamese source`);
    assert.equal(typeof row?.en, 'string', `${pair.pointer}: missing EN`);
    assert.equal(row.en, pair.en, `${pair.pointer}: English translation`);
    assert.ok(row.en.trim(), `${pair.pointer}: empty EN`);
    const keys = Object.keys(row);
    assert.equal(keys.indexOf('en'), keys.indexOf('vi') + 1, `${pair.pointer}: EN follows VI`);
  });
}

// Detached DOM and real frame/ports follow the g3b_mount.test.mjs pattern.
function environment(lang) {
  class Target extends EventTarget {}
  class El extends Target {
    constructor(tag, doc) {
      super(); this.ownerDocument = doc; this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.attributes = {};
      this.className = ''; this.classList = { add: (...a) => { this.className += ' ' + a.join(' '); } };
      this.style = { setProperty(k, v) { this[k] = v; } }; this.textContent = ''; this.hidden = false; this.disabled = false;
    }
    append(...els) { for (const el of els) { el.remove(); el.parentNode = this; this.children.push(el); } }
    prepend(el) { el.remove(); el.parentNode = this; this.children.unshift(el); }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(el => el !== this); this.parentNode = null; }
    replaceChildren(...els) { for (const el of this.children) el.parentNode = null; this.children = []; this.append(...els); }
    setAttribute(k, v) { this.attributes[k] = String(v); }
    getAttribute(k) { return this.attributes[k] ?? null; }
    getBoundingClientRect() { return { width: 390, height: 844, left: 0, top: 0 }; }
    matches(selector) {
      const m = selector.match(/^\[data-([^=]+)="([^"]+)"\]$/);
      if (m) return this.dataset[m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase())] === m[2];
      return selector === this.tagName.toLowerCase();
    }
    querySelectorAll(selector) { return this.children.flatMap(el => [...(el.matches(selector) ? [el] : []), ...el.querySelectorAll(selector)]); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
    closest(selector) { return this.matches(selector) ? this : this.parentNode?.closest(selector); }
    setPointerCapture() {}
  }
  const win = new Target(); win.matchMedia = () => Object.assign(new Target(), { matches: true });
  const doc = { defaultView: win, documentElement: { dataset: {} } };
  if (lang !== undefined) doc.documentElement.lang = lang;
  doc.createElement = tag => new El(tag, doc); doc.head = doc.createElement('head');
  const root = doc.createElement('main');
  const kit = { ensureCss() {}, render: {
    ShiftTimer() { return doc.createElement('span'); },
    QualityMeter() { return doc.createElement('meter'); },
    MiniGameFrame({ title, header, body }) { const el = doc.createElement('section'); el.title = title; el.append(header, body); return el; }
  }, update(el, p) { Object.assign(el, p); } };
  const input = { acquire() { return { release() {}, releaseHolds() {} }; } };
  const camera = { acquire() { return { release() {}, resize() {} }; } };
  const task = stevedorePlugin.makeTask(7, 'hoc_viec', { jobsTable });
  return { doc, root, kit, input, camera, task, enabled: true, profile: 'T0', clock: { nowMs: () => 200 } };
}
function labels(lang, design = PORT_DESIGN) {
  const env = environment(lang), mount = mountStevedore({ ...env, design });
  try {
    const rows = env.root.querySelectorAll('li').filter(el => el.dataset.piece);
    assert.equal(rows.length, env.task.pieces.length);
    return rows.map((row, i) => ({ piece: env.task.pieces[i], name: row.children[0].textContent,
      kg: row.children[1].textContent, title: row.getAttribute('title') }));
  } finally { mount.dispose(); assert.equal(env.doc.head.children.length, 0); }
}

test('real stevedore manifest renders generated EN names in text and title with index and kg', () => {
  for (const lang of ['en', 'en-US']) for (const [i, row] of labels(lang).entries()) {
    const expected = props.get(row.piece.prop);
    assert.ok(expected, `missing expected manifest prop ${row.piece.prop}`);
    const name = `${i + 1}. ${expected.en}`, kg = ` · ${row.piece.kg} kg`;
    assert.equal(row.name, name, `actual manifest label ${row.piece.prop}`);
    assert.equal(row.kg, kg);
    assert.equal(row.title, name + kg);
    assert.equal(PORT_DESIGN.props.props[row.piece.prop].en, expected.en);
    assert.doesNotMatch(row.name, /[À-ÖØ-öø-ÿ\u0100-\u1ef9]/u, 'ordinary Vietnamese must not remain in EN manifest');
  }
});

test('real stevedore manifest retains byte-identical VI for unset, vi and non-English language', () => {
  const unset = labels(undefined), vi = labels('vi'), other = labels('fr');
  assert.deepEqual(unset, vi); assert.deepEqual(other, vi);
  for (const [i, row] of vi.entries()) {
    const expected = props.get(row.piece.prop);
    assert.equal(row.name, `${i + 1}. ${expected.vi}`);
    assert.equal(row.title, `${row.name} · ${row.piece.kg} kg`);
  }
});

test('real stevedore manifest falls back to VI for an absent EN prop', () => {
  const env = environment('en'), design = structuredClone(PORT_DESIGN), piece = env.task.pieces[0];
  delete design.props.props[piece.prop].en;
  assert.equal(labels('en', design)[0].name, `1. ${design.props.props[piece.prop].vi}`);
});

test('existing board continues selecting EN names', () => {
  const env = environment('en'), previous = globalThis.document;
  try {
    globalThis.document = env.doc;
    renderJobOffers(env.root, [{ name: { vi: 'Tên việc', en: 'Job name' }, rank: 'hoc_viec', level: 1, xp: 0, available: true }], { lang: 'en' });
    assert.equal(env.root.querySelector('h3').textContent, 'Job name');
  } finally { if (previous === undefined) delete globalThis.document; else globalThis.document = previous; }
});
